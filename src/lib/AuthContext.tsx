import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, OperationType, auth, db, googleProvider, handleFirestoreError } from './firebase';
import { FIELD_LIMITS, truncateText } from './validation';
import type { UserProfile, UserRole } from '../types';

// In-memory only OAuth token cache (never stored in localStorage or sessionStorage)
let cachedMeetAccessToken: string | null = null;

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isTeacherAccount: boolean;
  effectiveRole: UserRole;
  previewAsStudent: boolean;
  setPreviewAsStudent: (value: boolean) => void;
  meetAccessToken: string | null;
  connectGoogleMeetAuth: () => Promise<string | null>;
  clearMeetAccessToken: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [previewAsStudent, setPreviewAsStudent] = useState(false);
  const [meetAccessToken, setMeetAccessToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const isAdmin = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const syncUserProfile = useCallback(async (firebaseUser: User) => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
    const isAdminUser = Boolean(firebaseUser.emailVerified && firebaseUser.email === ADMIN_EMAIL);
    const safeName = truncateText(
      firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Utilisateur',
      FIELD_LIMITS.displayName.max
    );

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      } else {
        let assignedRole: UserRole = isAdminUser ? 'teacher' : 'student';
        if (!isAdminUser) {
          try {
            const teacherSnap = await getDoc(doc(db, 'teachers', firebaseUser.uid));
            if (teacherSnap.exists()) assignedRole = 'teacher';
          } catch {
            // Standard student user
          }
        }

        const newProfile = {
          uid: firebaseUser.uid,
          displayName: safeName,
          role: assignedRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newProfile);
        setProfile({
          uid: firebaseUser.uid,
          displayName: safeName,
          role: assignedRole,
        });
      }

      if (firebaseUser.email) {
        const safeEmail = truncateText(firebaseUser.email, 254);
        await setDoc(
          privateRef,
          { email: safeEmail, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (firebaseUser) {
        if (cachedMeetAccessToken) {
          setMeetAccessToken(cachedMeetAccessToken);
        }
        try {
          await syncUserProfile(firebaseUser);
        } catch (err) {
          setAuthError('Impossible de charger votre profil. Veuillez réessayer.');
          console.error(err);
        }
      } else {
        cachedMeetAccessToken = null;
        setMeetAccessToken(null);
        setProfile(null);
        setPreviewAsStudent(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const performPopupSignIn = useCallback(async (): Promise<string | null> => {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedMeetAccessToken = credential.accessToken;
      setMeetAccessToken(credential.accessToken);
      return credential.accessToken;
    }
    return null;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await performPopupSignIn();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Connexion annulée.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('La connexion a échoué. Vérifiez que les fenêtres pop-up sont autorisées.');
      }
    }
  }, [performPopupSignIn]);

  const connectGoogleMeetAuth = useCallback(async (): Promise<string | null> => {
    setAuthError(null);
    try {
      return await performPopupSignIn();
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Autorisation annulée ou bloquée. Autorisez les fenêtres pop-up.');
      }
      return null;
    }
  }, [performPopupSignIn]);

  const clearMeetAccessToken = useCallback(() => {
    cachedMeetAccessToken = null;
    setMeetAccessToken(null);
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    cachedMeetAccessToken = null;
    setMeetAccessToken(null);
    await signOut(auth);
  }, []);

  const isTeacherAccount = isAdmin || profile?.role === 'teacher';
  const effectiveRole: UserRole = isTeacherAccount && !previewAsStudent ? 'teacher' : 'student';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        isTeacherAccount,
        effectiveRole,
        previewAsStudent,
        setPreviewAsStudent,
        meetAccessToken,
        connectGoogleMeetAuth,
        clearMeetAccessToken,
        loginWithGoogle,
        logout,
        authError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider.');
  return ctx;
}
