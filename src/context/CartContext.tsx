// The shopping cart. It lives on the server (/api/cart), so it is the same
// cart the user sees on the website. Adding to the cart requires login,
// exactly like the website.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cartApi } from '@/api/services';
import { loadWithOfflineCopy, userKey } from '@/lib/offlineCache';
import type { CartItem } from '@/lib/types';
import { useAuth } from './AuthContext';
import { useOnReconnect } from './ConnectionContext';

interface CartValue {
  items: CartItem[];
  loading: boolean;
  totalItems: number;
  subtotal: number;
  isInCart: (cactusId: number) => boolean;
  reload: () => Promise<void>;
  add: (cactusId: number, quantity?: number) => Promise<void>;
  setQuantity: (cactusId: number, quantity: number) => Promise<void>;
  remove: (cactusId: number) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartValue>({
  items: [], loading: false, totalItems: 0, subtotal: 0, isInCart: () => false,
  reload: async () => {}, add: async () => {}, setQuantity: async () => {}, remove: async () => {}, clear: async () => {},
});

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [items, setItems]     = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!userId) { setItems([]); return; }
    setLoading(true);
    try {
      // Offline: show the cart as it was last loaded (changing it needs a connection)
      const { data } = await loadWithOfflineCopy(userKey(userId, 'cart'), () => cartApi.get());
      setItems(data);
    } catch { /* keep what we have */ } finally { setLoading(false); }
  }, [userId]);

  useEffect(() => { reload(); }, [reload]);
  useOnReconnect(reload);

  const add = useCallback(async (cactusId: number, quantity = 1) => {
    await cartApi.add(cactusId, quantity);
    await reload();
  }, [reload]);

  const setQuantity = useCallback(async (cactusId: number, quantity: number) => {
    const previous = items;
    // Update the screen immediately, undo if the server refuses
    setItems(cur => quantity < 1 ? cur.filter(i => i.cactusId !== cactusId)
                                 : cur.map(i => i.cactusId === cactusId ? { ...i, quantity } : i));
    try {
      if (quantity < 1) await cartApi.remove(cactusId);
      else await cartApi.update(cactusId, quantity);
    } catch (err) {
      setItems(previous);
      throw err;
    }
  }, [items]);

  const remove = useCallback((cactusId: number) => setQuantity(cactusId, 0), [setQuantity]);

  const clear = useCallback(async () => {
    setItems([]);
    await cartApi.clear().catch(() => {});
  }, []);

  const value = useMemo<CartValue>(() => ({
    items, loading,
    totalItems: items.reduce((s, i) => s + i.quantity, 0),
    subtotal:   Math.round(items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100,
    isInCart:   (id: number) => items.some(i => i.cactusId === id),
    reload, add, setQuantity, remove, clear,
  }), [items, loading, reload, add, setQuantity, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
