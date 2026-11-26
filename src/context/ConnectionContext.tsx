// Is the CactusMart server reachable right now?
//
// "Offline" means the phone can't reach the backend: no internet / Wi-Fi, a
// different network, or the server is switched off. We learn it from:
//   • every API request (answered or not), and
//   • the phone's own network status (NetInfo), for an instant reaction.
// While offline we quietly ping the server every 10 s and go back online by
// ourselves, then tell screens to reload (useOnReconnect).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { api, onReachabilityChange } from '@/api/client';

interface ConnectionValue {
  online: boolean;
  checking: boolean;
  retry: () => Promise<void>;
  /** Ask every screen to reload (e.g. after switching to another server). */
  refreshAll: () => void;
  /** Run `fn` each time the connection comes back. Returns an unsubscribe function. */
  subscribeReconnect: (fn: () => void) => () => void;
}

const ConnectionContext = createContext<ConnectionValue>({
  online: true, checking: false, retry: async () => {}, refreshAll: () => {}, subscribeReconnect: () => () => {},
});

const RETRY_EVERY_MS = 10_000;

export function ConnectionProvider({ children }: { children: ReactNode }) {
  const [online, setOnline]     = useState(true);
  const [checking, setChecking] = useState(false);
  const onlineRef   = useRef(true);
  const reconnectFns = useRef(new Set<() => void>());

  const setReachable = useCallback((reachable: boolean) => {
    if (reachable === onlineRef.current) return;
    onlineRef.current = reachable;
    setOnline(reachable);
    if (reachable) reconnectFns.current.forEach(fn => { try { fn(); } catch { /* ignore */ } });
  }, []);

  // Every API call tells us whether the server answered
  useEffect(() => onReachabilityChange(setReachable), [setReachable]);

  const retry = useCallback(async () => {
    setChecking(true);
    try { await api('/api/ping', { timeoutMs: 5000 }); } catch { /* still offline */ }
    finally { setChecking(false); }
  }, []);

  // The phone's own network status: react at once when Wi-Fi / data changes
  useEffect(() => NetInfo.addEventListener(state => {
    if (state.isConnected === false) setReachable(false);
    else if (!onlineRef.current) retry();
  }), [setReachable, retry]);

  // While offline and the app is open, keep checking in the background
  useEffect(() => {
    if (online) return;
    const id = setInterval(() => { if (AppState.currentState === 'active') retry(); }, RETRY_EVERY_MS);
    return () => clearInterval(id);
  }, [online, retry]);

  const subscribeReconnect = useCallback((fn: () => void) => {
    reconnectFns.current.add(fn);
    return () => { reconnectFns.current.delete(fn); };
  }, []);

  const refreshAll = useCallback(() => {
    reconnectFns.current.forEach(fn => { try { fn(); } catch { /* ignore */ } });
  }, []);

  return (
    <ConnectionContext.Provider value={{ online, checking, retry, refreshAll, subscribeReconnect }}>
      {children}
    </ConnectionContext.Provider>
  );
}

export const useConnection = () => useContext(ConnectionContext);

/** Reload a screen's data automatically when the connection comes back. */
export function useOnReconnect(fn: () => void) {
  const { subscribeReconnect } = useConnection();
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => subscribeReconnect(() => latest.current()), [subscribeReconnect]);
}
