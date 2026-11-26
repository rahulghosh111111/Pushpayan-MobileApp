// Shop settings from the server (GET /api/config): currency, shipping and tax
// rules, and whether online payments (Razorpay) are switched on.
// Loaded once at start-up; screens use it for display only.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { configApi } from '@/api/services';
import { loadWithOfflineCopy } from '@/lib/offlineCache';
import { useOnReconnect } from './ConnectionContext';
import type { StoreConfig } from '@/lib/types';

// Used until the server answers (matches the backend's defaults)
const DEFAULTS: StoreConfig = {
  currency: 'INR', shippingFreeFrom: 999, shippingFee: 99, taxRate: 0,
  onlinePayments: false, razorpayKeyId: null, upiId: null,
  googleSignIn: false, googleStartUrl: null, deliveryCheck: false, deliveryRadiusKm: 40, whatsappNumber: null,
};

interface StoreConfigValue { config: StoreConfig; loaded: boolean; reload: () => Promise<void> }

const StoreConfigContext = createContext<StoreConfigValue>({ config: DEFAULTS, loaded: false, reload: async () => {} });

export function StoreConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<StoreConfig>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    try {
      const { data } = await loadWithOfflineCopy('config', () => configApi.get());
      setConfig({ ...DEFAULTS, ...data });
      setLoaded(true);
    } catch { /* keep defaults; checkout re-checks before paying */ }
  }, []);

  useEffect(() => { reload(); }, [reload]);
  useOnReconnect(reload);

  const value = useMemo(() => ({ config, loaded, reload }), [config, loaded, reload]);
  return <StoreConfigContext.Provider value={value}>{children}</StoreConfigContext.Provider>;
}

export const useStoreConfig = () => useContext(StoreConfigContext);
