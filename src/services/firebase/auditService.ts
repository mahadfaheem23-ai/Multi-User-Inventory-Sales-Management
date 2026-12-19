import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
import { AuditLog, UserRole } from '@/types';
import { mockStore } from '../mock/mockStore';

export const auditService = {
  async log(
    businessId: string,
    actorId: string,
    actorName: string,
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
    actorRole?: UserRole
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.addAuditLog(businessId, {
        actorId,
        actorName,
        actorRole,
        action,
        entityType,
        entityId,
        summary,
      });
      return;
    }
    try {
      const uid = actorId || auth.currentUser?.uid || 'system';
      let resolvedRole = actorRole;
      let resolvedName = actorName || auth.currentUser?.displayName || auth.currentUser?.email || 'Team Member';

      if ((!resolvedRole || !actorName) && uid !== 'system') {
        try {
          const memSnap = await getDoc(doc(db, 'businesses', businessId, 'members', uid));
          if (memSnap.exists()) {
            const memData = memSnap.data();
            resolvedRole = resolvedRole || (memData.role as UserRole);
            resolvedName = actorName || memData.fullName || memData.email || resolvedName;
          }
        } catch {
          // Ignore lookup failure; proceed with available actor info
        }
      }

      const ref = doc(collection(db, 'businesses', businessId, 'auditLogs'));
      const logData: Omit<AuditLog, 'id'> = {
        actorId: uid,
        actorName: resolvedName,
        ...(resolvedRole ? { actorRole: resolvedRole } : {}),
        action,
        entityType,
        entityId,
        summary,
        createdAt: serverTimestamp() as Timestamp,
      };
      await setDoc(ref, logData);
    } catch (e) {
      console.warn('Could not record audit log:', e);
    }
  },

  async getLogs(businessId: string, limitCount: number = 100): Promise<AuditLog[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getAuditLogs(businessId).slice(0, limitCount);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'auditLogs'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog));
  },
};
