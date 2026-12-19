import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  collectionGroup,
} from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, updateProfile, signOut } from 'firebase/auth';
import { auth, db, isFirebaseConfigured, firebaseConfig } from './config';
import { Business, BusinessMember, UserRole, AuditLog } from '@/types';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const businessService = {
  /**
   * Get single business by ID
   */
  async getBusiness(businessId: string): Promise<Business | null> {
    if (!isFirebaseConfigured) {
      return mockStore.getBusinessById(businessId);
    }
    const snap = await getDoc(doc(db, 'businesses', businessId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Business;
  },

  /**
   * Update business details (name, currency, timezone, lowStockThreshold, etc.)
   */
  async updateBusiness(businessId: string, data: Partial<Business>): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateBusinessDetails(businessId, data);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  /**
   * Get all businesses where user is an authorized member
   */
  async getUserBusinesses(userId: string): Promise<Business[]> {
    if (!isFirebaseConfigured) {
      const accounts = mockStore.getAccounts();
      const userAccounts = accounts.filter(
        (a) => a.user.id === userId || a.member.userId === userId
      );
      return userAccounts.map((a) => a.business);
    }
    try {
      const q = query(
        collectionGroup(db, 'members'),
        where('userId', '==', userId),
        where('status', '==', 'active')
      );
      const snap = await getDocs(q);
      const businesses: Business[] = [];

      for (const memberDoc of snap.docs) {
        const businessRef = memberDoc.ref.parent.parent;
        if (businessRef) {
          const bSnap = await getDoc(businessRef);
          if (bSnap.exists()) {
            businesses.push({ id: bSnap.id, ...bSnap.data() } as Business);
          }
        }
      }

      return businesses;
    } catch (e) {
      console.warn('Fallback getUserBusinesses query:', e);
      return [];
    }
  },

  /**
   * Get member permissions for current user in a business
   */
  async getMember(businessId: string, userId: string): Promise<BusinessMember | null> {
    if (!isFirebaseConfigured) {
      const members = mockStore.getMembers(businessId);
      const m = members.find((mem) => mem.userId === userId || mem.id === userId);
      if (m) return m;
      const accounts = mockStore.getAccounts();
      const acc = accounts.find(
        (a) =>
          a.business.id === businessId &&
          (a.user.id === userId || a.member.userId === userId)
      );
      return acc?.member || null;
    }
    const snap = await getDoc(doc(db, 'businesses', businessId, 'members', userId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as BusinessMember;
  },

  /**
   * List all members of a business
   */
  async getMembers(businessId: string): Promise<BusinessMember[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getMembers(businessId);
    }
    const snap = await getDocs(collection(db, 'businesses', businessId, 'members'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as BusinessMember));
  },

  /**
   * Add or invite a member to the business
   */
  async addMember(
    businessId: string,
    member: Omit<BusinessMember, 'joinedAt'> & { password?: string }
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.addTeamMember(businessId, {
        fullName: member.fullName || member.userId,
        email: member.email || `${member.userId}@stockwise.local`,
        password: member.password,
        role: member.role,
        permissions: member.permissions,
      });
      return;
    }

    let targetUid = member.userId?.trim();
    if (!targetUid && member.email && member.password) {
      // Create auth user on a secondary app instance so current admin stays signed in
      const secondaryApp = initializeApp(firebaseConfig, `MemberAuth_${Date.now()}`);
      const secondaryAuth = getAuth(secondaryApp);
      try {
        const cred = await createUserWithEmailAndPassword(
          secondaryAuth,
          member.email.trim(),
          member.password
        );
        targetUid = cred.user.uid;
        if (member.fullName) {
          await updateProfile(cred.user, { displayName: member.fullName.trim() });
        }
        await signOut(secondaryAuth);
      } finally {
        await deleteApp(secondaryApp).catch(() => {});
      }

      await setDoc(doc(db, 'users', targetUid), {
        fullName: member.fullName?.trim() || member.email,
        email: member.email.trim().toLowerCase(),
        activeBusinessId: businessId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!targetUid) {
      throw new Error('Member User ID or email/password is required.');
    }

    const { password: _omitPassword, ...memberData } = member;
    await setDoc(doc(db, 'businesses', businessId, 'members', targetUid), {
      ...memberData,
      userId: targetUid,
      joinedAt: serverTimestamp(),
    });

    await auditService.log(
      businessId,
      auth.currentUser?.uid || 'system',
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'team_member_added',
      'business',
      businessId,
      `Added team member "${member.fullName || targetUid}" (${member.email || ''}) with role ${member.role.toUpperCase()}.`
    );
  },

  /**
   * Update member role
   */
  async updateMemberRole(businessId: string, memberId: string, role: UserRole): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateMemberRole(businessId, memberId, role);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId, 'members', memberId), {
      role,
      updatedAt: serverTimestamp(),
    });

    await auditService.log(
      businessId,
      auth.currentUser?.uid || 'system',
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'team_role_updated',
      'business',
      businessId,
      `Changed role for member ${memberId} to ${role.toUpperCase()}.`
    );
  },

  /**
   * Remove member from business
   */
  async removeMember(businessId: string, memberId: string): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.removeMember(businessId, memberId);
      return;
    }
    await deleteDoc(doc(db, 'businesses', businessId, 'members', memberId));

    await auditService.log(
      businessId,
      auth.currentUser?.uid || 'system',
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'team_member_removed',
      'business',
      businessId,
      `Revoked portal access for team member ${memberId}.`
    );
  },

  /**
   * List business activity / audit logs
   */
  async getAuditLogs(businessId: string): Promise<AuditLog[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getAuditLogs(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'auditLogs'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog));
  },
};
