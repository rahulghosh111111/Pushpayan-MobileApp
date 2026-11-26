// Offline copies of what the app last loaded, kept on the phone
// (AsyncStorage; localStorage in the browser preview).
//
// Only things worth *looking at* offline are saved: the catalogue, product
// pages, auctions, your bids/orders and your cart. Buying, bidding and admin
// actions always need the server, because prices and stock must be live.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isNetworkError } from '@/api/client';

const PREFIX = 'cactusmart.offline.v1:';
const USER_PREFIX = 'user:';           // keys under this are personal and wiped on logout

export interface Cached<T> { data: T; savedAt: number }

export async function saveOffline<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ data, savedAt: Date.now() }));
  } catch { /* storage full or unavailable: the app still works online */ }
}

export async function readOffline<T>(key: string): Promise<Cached<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Cached<T>) : null;
  } catch {
    return null;
  }
}

/** Key for data that belongs to one account (removed when that account logs out). */
export const userKey = (userId: string, name: string) => `${USER_PREFIX}${userId}:${name}`;

/** Forget all personal saved data (called on logout). */
export async function clearUserOffline(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter(k => k.startsWith(PREFIX + USER_PREFIX));
    if (mine.length) await AsyncStorage.multiRemove(mine);
  } catch { /* ignore */ }
}

export interface Loaded<T> { data: T; fromCache: boolean; savedAt: number | null }

/**
 * Load from the server and save a copy. If the server can't be reached, return
 * the saved copy instead (fromCache: true). Other errors (e.g. 404) are thrown
 * as usual, so stale data is never shown for something that really changed.
 */
export async function loadWithOfflineCopy<T>(key: string, fetcher: () => Promise<T>): Promise<Loaded<T>> {
  try {
    const data = await fetcher();
    saveOffline(key, data);
    return { data, fromCache: false, savedAt: null };
  } catch (err) {
    if (!isNetworkError(err)) throw err;
    const saved = await readOffline<T>(key);
    if (!saved) throw err;
    return { data: saved.data, fromCache: true, savedAt: saved.savedAt };
  }
}

/** "Saved 26 Nov, 10:42" for the offline hints on screens. */
export function savedLabel(savedAt: number | null): string {
  if (!savedAt) return '';
  return `Saved ${new Date(savedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;
}
