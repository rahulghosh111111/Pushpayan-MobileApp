// Who is logged in. The token from /api/auth/login is kept in secure storage
// and restored on app start with /api/auth/me. When the server can't be
// reached, the last known account is used (offline), so you stay logged in.
// Signing up is two steps (register → code from the email → verifyCode).
// Google sign-in opens Google in a secure browser tab; the server sends back a
// one-time code that only this app can redeem (PKCE).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { ApiError, isNetworkError, setAuthToken } from '@/api/client';
import { authApi } from '@/api/services';
import { clearUserOffline, readOffline, saveOffline } from '@/lib/offlineCache';
import { storage, STORAGE_KEYS } from '@/lib/storage';
import type { AuthUser, CodeSent } from '@/lib/types';
import { useOnReconnect } from './ConnectionContext';

const SAVED_USER_KEY = 'user:session';   // under "user:" so logout wipes it

interface AuthValue {
  user: AuthUser | null;
  loading: boolean;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isDelivery: boolean;
  login: (email: string, password: string) => Promise<void>;
  /** Emails a 6-digit code; the account is created by verifyCode() */
  register: (username: string, email: string, password: string) => Promise<CodeSent>;
  verifyCode: (email: string, code: string) => Promise<void>;
  resendCode: (email: string) => Promise<CodeSent>;
  /** Returns false when the person closed the Google window */
  googleSignIn: (startUrl: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthValue>({
  user: null, loading: true, isLoggedIn: false, isAdmin: false, isDelivery: false,
  login: async () => {}, register: async () => ({ email: '', resendInSeconds: 60 }),
  verifyCode: async () => {}, resendCode: async () => ({ email: '', resendInSeconds: 60 }),
  googleSignIn: async () => false, logout: async () => {}, refreshUser: async () => {},
});

const toBase64Url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]       = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await storage.remove(STORAGE_KEYS.token).catch(() => {});
    await clearUserOffline();
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
      saveOffline(SAVED_USER_KEY, me);
    } catch (err) {
      // Only forget the token when the server says it is invalid, not when offline
      if (err instanceof ApiError && (err.status === 401 || err.status === 404)) await clearSession();
      else if (isNetworkError(err)) {
        // Offline: carry on as the last known account
        const saved = await readOffline<AuthUser>(SAVED_USER_KEY);
        if (saved) setUser(prev => prev ?? saved.data);
      }
    }
  }, [clearSession]);

  // Back online: check the account again (role changes, deleted account…)
  useOnReconnect(() => { if (user) refreshUser(); });

  // Restore the session on app start
  useEffect(() => {
    (async () => {
      const token = await storage.get(STORAGE_KEYS.token);
      if (token) {
        setAuthToken(token);
        await refreshUser();
      }
      setLoading(false);
    })();
  }, [refreshUser]);

  const startSession = useCallback(async (data: { user: AuthUser; token: string }) => {
    await clearUserOffline();                 // don't show a previous account's saved data
    setAuthToken(data.token);
    await storage.set(STORAGE_KEYS.token, data.token);
    setUser(data.user);
    saveOffline(SAVED_USER_KEY, data.user);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await startSession(await authApi.login(email, password));
  }, [startSession]);

  const register = useCallback(async (username: string, email: string, password: string) => {
    const r = await authApi.register(username, email, password);
    return { email: r.email, resendInSeconds: r.resendInSeconds ?? 60 };
  }, []);

  const verifyCode = useCallback(async (email: string, code: string) => {
    await startSession(await authApi.verifyCode(email, code));
  }, [startSession]);

  const resendCode = useCallback(async (email: string) => {
    const r = await authApi.resendCode(email);
    return { email, resendInSeconds: r.resendInSeconds ?? 60 };
  }, []);

  const googleSignIn = useCallback(async (startUrl: string) => {
    // PKCE: a secret only this app knows, and its SHA-256 sent to the server
    const verifier = Array.from(Crypto.getRandomBytes(32), b => b.toString(16).padStart(2, '0')).join('');
    const challenge = toBase64Url(await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
    const redirect = Linking.createURL('auth/google');
    const url = `${startUrl}?platform=app&redirect=${encodeURIComponent(redirect)}&challenge=${challenge}`;

    const result = await WebBrowser.openAuthSessionAsync(url, redirect);
    if (result.type !== 'success') return false;
    const { queryParams } = Linking.parse(result.url);
    if (queryParams?.error) throw new Error(String(queryParams.error));
    if (!queryParams?.code) throw new Error('Google sign-in did not finish. Please try again.');
    await startSession(await authApi.googleExchange(String(queryParams.code), verifier));
    return true;
  }, [startSession]);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {});
    await clearSession();
  }, [clearSession]);

  const value = useMemo<AuthValue>(() => ({
    user, loading, isLoggedIn: !!user, isAdmin: user?.role === 'admin', isDelivery: !!user?.isDelivery,
    login, register, verifyCode, resendCode, googleSignIn, logout, refreshUser,
  }), [user, loading, login, register, verifyCode, resendCode, googleSignIn, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
