import { create } from 'zustand';
import type { User } from 'firebase/auth';
import type { PendingSignup, UserProfile } from '@/types/banking';

const SESSION_TOKEN_KEY = 'hct_client_session_token';
const ADMIN_TOKEN_KEY = 'hct_admin_session_token';

function readStoredToken(key: string): string | null {
  try {
    return window.localStorage.getItem(key) || window.sessionStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

export function writeClientSessionToken(token: string | null, persist = true): void {
  try {
    window.localStorage.removeItem(SESSION_TOKEN_KEY);
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    if (token) {
      if (persist) {
        window.localStorage.setItem(SESSION_TOKEN_KEY, token);
      } else {
        window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
      }
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function writeAdminSessionToken(token: string | null): void {
  try {
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    }
  } catch {
    // Ignore storage restrictions
  }
}

interface AuthState {
  firebaseUser: User | null;
  sessionToken: string | null;
  authMode: 'firebase' | 'session' | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  pendingSignup: PendingSignup | null;
  profileLoading: boolean;
  isAdmin: boolean;
  isSupport: boolean;
  adminSessionToken: string | null;
  idleWarningOpen: boolean;
  setFirebaseUser: (user: User | null) => void;
  setSessionAuth: (token: string | null, persist?: boolean) => void;
  setAuthMode: (mode: 'firebase' | 'session' | null) => void;
  setAuthReady: (ready: boolean) => void;
  setUserProfile: (profile: UserProfile | null) => void;
  setPendingSignup: (signup: PendingSignup | null) => void;
  setProfileLoading: (loading: boolean) => void;
  setRoles: (isAdmin: boolean, isSupport: boolean) => void;
  setAdminSessionToken: (token: string | null) => void;
  setIdleWarningOpen: (open: boolean) => void;
  resetAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  firebaseUser: null,
  sessionToken: typeof window !== 'undefined' ? readStoredToken(SESSION_TOKEN_KEY) : null,
  authMode: null,
  authReady: false,
  userProfile: null,
  pendingSignup: null,
  profileLoading: true,
  isAdmin: false,
  isSupport: false,
  adminSessionToken: typeof window !== 'undefined' ? readStoredToken(ADMIN_TOKEN_KEY) : null,
  idleWarningOpen: false,
  setFirebaseUser: (firebaseUser) =>
    set((state) => ({
      firebaseUser,
      authMode: firebaseUser ? 'firebase' : state.sessionToken ? 'session' : null,
    })),
  setSessionAuth: (sessionToken, persist = true) => {
    writeClientSessionToken(sessionToken, persist);
    set((state) => ({
      sessionToken,
      authMode: sessionToken ? 'session' : state.firebaseUser ? 'firebase' : null,
    }));
  },
  setAuthMode: (authMode) => set({ authMode }),
  setAuthReady: (authReady) => set({ authReady }),
  setUserProfile: (userProfile) => set({ userProfile }),
  setPendingSignup: (pendingSignup) => set({ pendingSignup }),
  setProfileLoading: (profileLoading) => set({ profileLoading }),
  setRoles: (isAdmin, isSupport) => set({ isAdmin, isSupport }),
  setAdminSessionToken: (adminSessionToken) => {
    writeAdminSessionToken(adminSessionToken);
    set({ adminSessionToken });
  },
  setIdleWarningOpen: (idleWarningOpen) => set({ idleWarningOpen }),
  resetAuth: () => {
    writeClientSessionToken(null);
    writeAdminSessionToken(null);
    set({
      firebaseUser: null,
      sessionToken: null,
      authMode: null,
      userProfile: null,
      pendingSignup: null,
      profileLoading: false,
      isAdmin: false,
      isSupport: false,
      adminSessionToken: null,
      idleWarningOpen: false,
    });
  },
}));
