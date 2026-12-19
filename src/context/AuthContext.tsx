import React, { createContext, useContext, useEffect, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '@/services/firebase/config';
import { authService } from '@/services/firebase/authService';
import { businessService } from '@/services/firebase/businessService';
import { UserProfile, Business, UserRole, BusinessMember } from '@/types';
import { DEMO_BUSINESS, DEMO_PROFILE, DEMO_MEMBER } from '@/services/mock/demoData';
import { mockStore, StoreAccount } from '@/services/mock/mockStore';

export interface AuthContextType {
  currentUser: FirebaseUser | null;
  user: FirebaseUser | null;
  userProfile: UserProfile | null;
  activeBusiness: Business | null;
  currentBusiness: Business | null;
  userRole: UserRole | null;
  currentMember: BusinessMember | null;
  loading: boolean;
  isFirebaseConfigured: boolean;
  switchBusiness: (businessId: string) => Promise<void>;
  reloadUserAndBusiness: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  registerStore: (
    fullName: string,
    storeName: string,
    email: string,
    password?: string,
    currency?: string,
    timezone?: string
  ) => StoreAccount;
  loginUser: (email: string, password?: string) => void;
  loginDemoUser: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [currentMember, setCurrentMember] = useState<BusinessMember | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const registerStore = (
    fullName: string,
    storeName: string,
    email: string,
    password?: string,
    currency: string = 'PKR',
    timezone: string = 'Asia/Karachi'
  ): StoreAccount => {
    const account = mockStore.registerAccount(
      fullName,
      storeName,
      email,
      password,
      currency,
      timezone
    );

    const mockUser = {
      uid: account.user.id,
      email: account.user.email,
      displayName: account.user.fullName,
    } as unknown as FirebaseUser;

    setCurrentUser(mockUser);
    setUserProfile(account.user);
    setActiveBusiness(account.business);
    setUserRole('owner');
    setCurrentMember(account.member);
    setLoading(false);

    return account;
  };

  const loginUser = (email: string, password?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const accounts = mockStore.getAccounts();
    const found = accounts.find(
      (a) => a.user.email.toLowerCase() === cleanEmail
    );

    if (!found) {
      throw new Error(`No account found with email "${email}". Please verify your credentials or register.`);
    }

    if (password && found.password && found.password !== password) {
      throw new Error('Incorrect password. Please verify your credentials.');
    }

    // Refresh member record in case role was updated
    const members = mockStore.getMembers(found.business.id);
    const latestMember = members.find(
      (m) => m.userId === found.user.id || (m.email && m.email.toLowerCase() === cleanEmail)
    ) || found.member;

    localStorage.setItem('stockwise_active_business_id', found.business.id);
    localStorage.setItem('stockwise_active_user_id', found.user.id);
    localStorage.setItem('stockwise_session_type', latestMember.role === 'owner' ? 'user' : 'member');

    const mockUser = {
      uid: found.user.id,
      email: found.user.email,
      displayName: found.user.fullName,
    } as unknown as FirebaseUser;

    setCurrentUser(mockUser);
    setUserProfile(found.user);
    setActiveBusiness(found.business);
    setUserRole(latestMember.role);
    setCurrentMember(latestMember);
    setLoading(false);
  };

  const loginDemoUser = () => {
    localStorage.setItem('stockwise_active_business_id', DEMO_BUSINESS.id);
    localStorage.setItem('stockwise_active_user_id', DEMO_PROFILE.id);
    localStorage.setItem('stockwise_session_type', 'demo');

    const mockUser = {
      uid: DEMO_PROFILE.id,
      email: DEMO_PROFILE.email,
      displayName: DEMO_PROFILE.fullName,
    } as unknown as FirebaseUser;

    setCurrentUser(mockUser);
    setUserProfile(DEMO_PROFILE);
    setActiveBusiness(DEMO_BUSINESS);
    setUserRole('owner');
    setCurrentMember(DEMO_MEMBER);
    setLoading(false);
  };

  const fetchUserData = async (fbUser: FirebaseUser) => {
    try {
      const profile = await authService.getUserProfile(fbUser.uid);
      setUserProfile(profile);

      if (profile?.activeBusinessId) {
        const b = await businessService.getBusiness(profile.activeBusinessId);
        setActiveBusiness(b);

        const member = await businessService.getMember(profile.activeBusinessId, fbUser.uid);
        setUserRole(member?.role || 'staff');
        setCurrentMember(member);
      } else {
        const businesses = await businessService.getUserBusinesses(fbUser.uid);
        if (businesses.length > 0) {
          const firstB = businesses[0];
          setActiveBusiness(firstB);
          await authService.setActiveBusiness(fbUser.uid, firstB.id);
          const member = await businessService.getMember(firstB.id, fbUser.uid);
          setUserRole(member?.role || 'staff');
          setCurrentMember(member);
        } else {
          setActiveBusiness(null);
          setUserRole(null);
          setCurrentMember(null);
        }
      }
    } catch (e) {
      console.error('Error fetching user profile:', e);
    }
  };

  useEffect(() => {
    if (!isFirebaseConfigured) {
      const activeBizId = localStorage.getItem('stockwise_active_business_id');
      const activeUserId = localStorage.getItem('stockwise_active_user_id');

      if (activeBizId && activeUserId) {
        const accounts = mockStore.getAccounts();
        const found = accounts.find(
          (a) => a.business.id === activeBizId && a.user.id === activeUserId
        );
        if (found) {
          const members = mockStore.getMembers(found.business.id);
          const latestMember = members.find(
            (m) =>
              m.userId === found.user.id ||
              (m.email && m.email.toLowerCase() === found.user.email.toLowerCase())
          ) || found.member;

          setCurrentUser({
            uid: found.user.id,
            email: found.user.email,
            displayName: found.user.fullName,
          } as unknown as FirebaseUser);
          setUserProfile(found.user);
          setActiveBusiness(found.business);
          setUserRole(latestMember.role);
          setCurrentMember(latestMember);
          setLoading(false);
          return;
        }
      }

      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setLoading(true);
      setCurrentUser(fbUser);
      if (fbUser) {
        await fetchUserData(fbUser);
      } else {
        setUserProfile(null);
        setActiveBusiness(null);
        setUserRole(null);
        setCurrentMember(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const switchBusiness = async (businessId: string) => {
    if (!currentUser) return;
    try {
      setLoading(true);
      const b = await businessService.getBusiness(businessId);
      if (b) {
        setActiveBusiness(b);
        localStorage.setItem('stockwise_active_business_id', b.id);
        if (isFirebaseConfigured) {
          await authService.setActiveBusiness(currentUser.uid, b.id);
        }
        const member = await businessService.getMember(b.id, currentUser.uid);
        setUserRole(member?.role || 'staff');
        setCurrentMember(member);
      }
    } catch (e) {
      console.error('Error switching business:', e);
    } finally {
      setLoading(false);
    }
  };

  const reloadUserAndBusiness = async () => {
    if (currentUser) {
      if (isFirebaseConfigured) {
        await fetchUserData(currentUser);
      }
    }
  };

  const logout = async () => {
    localStorage.removeItem('stockwise_active_business_id');
    localStorage.removeItem('stockwise_active_user_id');
    localStorage.removeItem('stockwise_session_type');
    if (isFirebaseConfigured) {
      try {
        await authService.logout();
      } catch (e) {
        console.warn('Firebase logout:', e);
      }
    }
    setCurrentUser(null);
    setUserProfile(null);
    setActiveBusiness(null);
    setUserRole(null);
    setCurrentMember(null);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        user: currentUser,
        userProfile,
        activeBusiness,
        currentBusiness: activeBusiness,
        userRole,
        currentMember,
        loading,
        isFirebaseConfigured,
        switchBusiness,
        reloadUserAndBusiness,
        refreshProfile: reloadUserAndBusiness,
        registerStore,
        loginUser,
        loginDemoUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
