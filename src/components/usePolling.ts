// Re-run `fn` every `ms` while the screen is focused and the app is open.
// The app uses this for "live" screens (order tracking, deliveries, admin
// orders) so changes made elsewhere show up within a few seconds.
import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

export function usePolling(fn: () => void, ms: number, enabled = true) {
  const latest = useRef(fn);
  latest.current = fn;
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    // Skip only when the app is in the background ('inactive' = visible but not focused, e.g. a browser window)
    const id = setInterval(() => { if (AppState.currentState !== 'background') latest.current(); }, ms);
    return () => clearInterval(id);
  }, [ms, enabled]));
}
