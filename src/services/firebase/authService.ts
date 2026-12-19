import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from './config';
import { UserProfile, Business, BusinessMember } from '@/types';

function formatAuthError(err: any): Error {
  const code = err?.code || '';
  if (code === 'auth/configuration-not-found') {
    return new Error(
      'Firebase Authentication is not enabled yet for this project. Open Firebase Console -> Build -> Authentication -> Get started -> Enable Email/Password.'
    );
  }
  if (code === 'auth/operation-not-allowed') {
    return new Error(
      'Email/Password sign-in is disabled. Enable it in Firebase Console -> Authentication -> Sign-in method.'
    );
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return new Error('Invalid email or password. If this is a new Firebase project, please click "Create New Store" first.');
  }
  if (code === 'auth/email-already-in-use') {
    return new Error('An account with this email already exists. Please sign in instead.');
  }
  return err instanceof Error ? err : new Error(err?.message || 'Authentication failed.');
}

export const authService = {
  /**
   * Login with email and password
   */
  async login(email: string, pass: string): Promise<FirebaseUser> {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      return cred.user;
    } catch (err: any) {
      throw formatAuthError(err);
    }
  },

  /**
   * Complete Registration Workflow per Section 5:
   * 1. Create Firebase Auth user
   * 2. Create User Profile in users/{userId}
   * 3. Create initial Business in businesses/{businessId}
   * 4. Add Member in businesses/{businessId}/members/{userId} with role 'owner'
   * 5. Set activeBusinessId on user profile
   */
  async register(
    email: string,
    pass: string,
    fullName: string,
    storeName: string,
    currency: string = 'PKR',
    timezone: string = 'Asia/Karachi'
  ): Promise<{ user: FirebaseUser; businessId: string }> {
    // 1. Create Auth user
    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    } catch (err: any) {
      throw formatAuthError(err);
    }
    const user = cred.user;

    // Update display name
    await updateProfile(user, { displayName: fullName });

    // 2. Generate business ID
    const businessRef = doc(collection(db, 'businesses'));
    const businessId = businessRef.id;

    // 3. Create Business document
    const businessData: Omit<Business, 'id'> = {
      name: storeName.trim(),
      ownerId: user.uid,
      currency: currency || 'PKR',
      timezone: timezone || 'Asia/Karachi',
      lowStockThreshold: 10,
      preventNegativeStock: true,
      createdAt: serverTimestamp() as Timestamp,
      updatedAt: serverTimestamp() as Timestamp,
    };
    await setDoc(businessRef, businessData);

    // 4. Add user as Owner in businesses/{businessId}/members/{userId}
    const memberRef = doc(db, 'businesses', businessId, 'members', user.uid);
    const memberData: BusinessMember = {
      userId: user.uid,
      role: 'owner',
      status: 'active',
      email: user.email || email,
      fullName: fullName.trim(),
      joinedAt: serverTimestamp() as Timestamp,
    };
    await setDoc(memberRef, memberData);

    // 5. Create User Profile in users/{userId} with activeBusinessId
    const userRef = doc(db, 'users', user.uid);
    const userProfileData: Omit<UserProfile, 'id'> = {
      fullName: fullName.trim(),
      email: user.email || email,
      activeBusinessId: businessId,
      createdAt: serverTimestamp() as Timestamp,
      updatedAt: serverTimestamp() as Timestamp,
    };
    await setDoc(userRef, userProfileData);

    // Create default initial categories for convenience
    const defaultCategories = ['General', 'Beverages', 'Food & Bakery', 'Electronics', 'Supplies'];
    for (const catName of defaultCategories) {
      const catRef = doc(collection(db, 'businesses', businessId, 'categories'));
      await setDoc(catRef, {
        name: catName,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return { user, businessId };
  },

  /**
   * Send password reset email
   */
  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  },

  /**
   * Log out currently signed-in user
   */
  async logout(): Promise<void> {
    await signOut(auth);
  },

  /**
   * Get user profile document
   */
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as UserProfile;
  },

  /**
   * Update active business on user profile
   */
  async setActiveBusiness(userId: string, businessId: string): Promise<void> {
    await updateDoc(doc(db, 'users', userId), {
      activeBusinessId: businessId,
      updatedAt: serverTimestamp(),
    });
  },

  /**
   * Update profile details
   */
  async updateProfileDetails(userId: string, data: Partial<UserProfile>): Promise<void> {
    await updateDoc(doc(db, 'users', userId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async updateUserProfile(userId: string, data: Partial<UserProfile>): Promise<void> {
    return this.updateProfileDetails(userId, data);
  },
};
