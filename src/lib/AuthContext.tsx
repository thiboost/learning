import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  INITIAL_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  googleWorkspaceProvider,
  handleFirestoreError,
} from './firebase';
import { FIELD_LIMITS, truncateText } from './validation';
import type { UserProfile, UserRole } from '../types';

// In-memory only OAuth token cache
let cachedMeetAccessToken: string | null = null;

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  isTeacherAccount: boolean;
  effectiveRole: UserRole;
  previewAsStudent: boolean;
  setPreviewAsStudent: (value: boolean) => void;
  meetAccessToken: string | null;
  connectGoogleMeetAuth: () => Promise<string | null>;
  clearMeetAccessToken: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  saveUserLanguage: (lang: 'fr' | 'en') => Promise<void>;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isDelegatedAdmin, setIsDelegatedAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [previewAsStudent, setPreviewAsStudent] = useState(false);
  const [meetAccessToken, setMeetAccessToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const isPrimaryAdmin = Boolean(user && user.emailVerified && user.email === INITIAL_ADMIN_EMAIL);
  const isAdmin = isPrimaryAdmin || isDelegatedAdmin;

  const syncUserProfile = useCallback(async (firebaseUser: User) => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'info');
    const isAdminUser = Boolean(firebaseUser.emailVerified && firebaseUser.email === INITIAL_ADMIN_EMAIL);
    const safeName = truncateText(
      firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Utilisateur',
      FIELD_LIMITS.displayName.max
    );

    try {
      // Check delegated admin status in /admins/{uid} (read allowed for owner)
      if (!isAdminUser) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          setIsDelegatedAdmin(adminSnap.exists());
        } catch {
          setIsDelegatedAdmin(false);
        }
      } else {
        setIsDelegatedAdmin(true);
        // Ensure primary admin doc exists (no-op if already created)
        try {
          await setDoc(
            doc(db, 'admins', firebaseUser.uid),
            {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: safeName,
              promotedBy: 'system',
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch {
          // non-blocking
        }
      }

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
        setIsDelegatedAdmin(false);
        setPreviewAsStudent(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const performPopupSignIn = useCallback(async (provider: GoogleAuthProvider): Promise<string | null> => {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken && provider === googleWorkspaceProvider) {
      cachedMeetAccessToken = credential.accessToken;
      setMeetAccessToken(credential.accessToken);
      return credential.accessToken;
    }
    return null;
  }, []);

  const getReadableAuthError = (error: unknown, fallback: string): string | null => {
    const code = (error as { code?: string } | null)?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    if (code === 'auth/popup-blocked') {
      return 'La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les pop-ups puis réessayez.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Ce domaine n’est pas encore autorisé pour la connexion Google dans la console Firebase.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Problème de connexion réseau. Vérifiez votre accès Internet puis réessayez.';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return 'Un compte existe déjà avec cette adresse e-mail via une autre méthode de connexion.';
    }
    return fallback;
  };

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await performPopupSignIn(googleProvider);
    } catch (error) {
      const message = getReadableAuthError(
        error,
        'La connexion a échoué. Vérifiez que les fenêtres pop-up sont autorisées.'
      );
      if (message) setAuthError(message);
    }
  }, [performPopupSignIn]);

  const connectGoogleMeetAuth = useCallback(async (): Promise<string | null> => {
    setAuthError(null);
    try {
      return await performPopupSignIn(googleWorkspaceProvider);
    } catch (error) {
      const message = getReadableAuthError(
        error,
        'Autorisation Google Workspace annulée ou bloquée. Autorisez les fenêtres pop-up.'
      );
      if (message) setAuthError(message);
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
    setIsDelegatedAdmin(false);
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
      if (!isPrimaryAdmin) {
        const adminSnap = await getDoc(doc(db, 'admins', auth.currentUser.uid));
        setIsDelegatedAdmin(adminSnap.exists());
      }
    } catch {
      // Non-blocking refresh
    }
  }, [isPrimaryAdmin]);

  const saveUserLanguage = useCallback(async (nextLang: 'fr' | 'en') => {
    if (!auth.currentUser) return;
    try {
      await setDoc(
        doc(db, 'users', auth.currentUser.uid, 'private', 'preferences'),
        { lang: nextLang, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Non-blocking language preference sync
    }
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
        isPrimaryAdmin,
        isTeacherAccount,
        effectiveRole,
        previewAsStudent,
        setPreviewAsStudent,
        meetAccessToken,
        connectGoogleMeetAuth,
        clearMeetAccessToken,
        loginWithGoogle,
        logout,
        refreshProfile,
        saveUserLanguage,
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
