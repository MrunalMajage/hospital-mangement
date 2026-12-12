import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, extractReadableError, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { UserAccount } from '../types/hospital';

const BOOTSTRAPPED_ADMIN_EMAIL = 'majagemrunal1@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserAccount | null;
  authReady: boolean;
  authError: string | null;
  isActualAdmin: boolean;
  isActualStaff: boolean;
  isActiveClinicalUser: boolean;
  previewRole: 'admin' | 'staff';
  setPreviewRole: (role: 'admin' | 'staff') => void;
  effectiveRole: 'admin' | 'staff' | 'pending';
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [previewRole, setPreviewRole] = useState<'admin' | 'staff'>('admin');

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = undefined;
      }

      setFirebaseUser(user);

      if (!user) {
        setUserProfile(null);
        setPreviewRole('admin');
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setAuthError('Your Google account email must be verified to access clinical records.');
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      const isBootstrap = user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      try {
        const existingSnap = await getDoc(userRef);
        if (!existingSnap.exists()) {
          const safeDisplayName = (user.displayName || user.email?.split('@')[0] || 'Hospital Member').slice(0, 100);
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: safeDisplayName.length >= 2 ? safeDisplayName : 'Hospital Member',
            role: isBootstrap ? 'admin' : 'pending',
            status: isBootstrap ? 'active' : 'pending',
            assignedDepartmentId: isBootstrap ? 'all' : 'none',
            jobTitle: isBootstrap ? 'Hospital Administrator' : 'Clinical Applicant',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        setAuthError(extractReadableError(err));
      }

      unsubscribeProfile = onSnapshot(
        userRef,
        (snapshot) => {
          if (snapshot.exists()) {
            setUserProfile(snapshot.data() as UserAccount);
          } else {
            setUserProfile(null);
          }
          setAuthReady(true);
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const isActualAdmin = useMemo(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return false;
    if (firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      return userProfile ? userProfile.status !== 'suspended' : true;
    }
    return userProfile?.role === 'admin' && userProfile?.status === 'active';
  }, [firebaseUser, userProfile]);

  const isActualStaff = useMemo(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return false;
    return userProfile?.role === 'staff' && userProfile?.status === 'active';
  }, [firebaseUser, userProfile]);

  const isActiveClinicalUser = isActualAdmin || isActualStaff;

  const effectiveRole: 'admin' | 'staff' | 'pending' = useMemo(() => {
    if (isActualAdmin) return previewRole;
    if (isActualStaff) return 'staff';
    return 'pending';
  }, [isActualAdmin, isActualStaff, previewRole]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(extractReadableError(err));
    }
  };

  const logout = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const clearAuthError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        authReady,
        authError,
        isActualAdmin,
        isActualStaff,
        isActiveClinicalUser,
        previewRole,
        setPreviewRole,
        effectiveRole,
        signInWithGoogle,
        logout,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
