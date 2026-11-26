// Small key/value store for the login token and settings.
// Phones: encrypted Keychain (iOS) / Keystore (Android) via expo-secure-store.
// Browser preview: localStorage (expo-secure-store has no web support).
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const isWeb = Platform.OS === 'web';

export const storage = {
  async get(key: string): Promise<string | null> {
    if (isWeb) {
      try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
    }
    try { return await SecureStore.getItemAsync(key); } catch { return null; }
  },
  async set(key: string, value: string): Promise<void> {
    if (isWeb) {
      try { globalThis.localStorage?.setItem(key, value); } catch { /* private mode */ }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key: string): Promise<void> {
    if (isWeb) {
      try { globalThis.localStorage?.removeItem(key); } catch { /* ignore */ }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

export const STORAGE_KEYS = {
  token: 'cactusmart.token',
  theme: 'cactusmart.theme',
  serverUrl: 'cactusmart.serverUrl',
} as const;
