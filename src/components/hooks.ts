import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

/** Re-renders every second while mounted, for auction countdowns. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Run an action if logged in, otherwise open the login screen with a reason. */
export function useRequireLogin() {
  const { isLoggedIn } = useAuth();
  return useCallback((action: () => void, reason = 'Please log in to continue.') => {
    if (isLoggedIn) action();
    else router.push({ pathname: '/login', params: { reason } });
  }, [isLoggedIn]);
}
