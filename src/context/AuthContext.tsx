// Who is logged in. The token from /api/auth/login is kept in secure storage
// and restored on app start with /api/auth/me. When the server can't be
// reached, the last known account is used (offline), so you stay logged in.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, isNetworkError, setAuthToken } from '@/api/client';
import { authApi } from '@/api/services';
import { clearUserOffline, readOffline, saveOffline } from '@/lib/offlineCache';
import { storage, STORAGE_KEYS } from '@/lib/storage';
import type { AuthUser } from '@/lib/types';
import { useOnReconnect } from './ConnectionContext';

const SAVED_USER_KEY = 'user:session';   // under "user:" so logout wipes it

interface AuthValue {
  user: AuthUser | null;
  loading: boolean;
  isLoggedIn: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthValue>({
  user: null, loading: true, isLoggedIn: false, isAdmin: false,
  login: async () => {}, register: async () => {}, logout: async () => {}, refreshUser: async () => {},
});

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
    await startSession(await authApi.register(username, email, password));
  }, [startSession]);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {});
    await clearSession();
  }, [clearSession]);

  const value = useMemo<AuthValue>(() => ({
    user, loading, isLoggedIn: !!user, isAdmin: user?.role === 'admin',
    login, register, logout, refreshUser,
  }), [user, loading, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
