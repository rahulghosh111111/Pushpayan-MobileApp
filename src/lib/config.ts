// Where the CactusMart Express backend lives.
//
// 1. EXPO_PUBLIC_API_URL (from .env) always wins, e.g. a deployed https:// API.
// 2. In the browser preview: the same host as the page.
// 3. On a phone running Expo Go: the address of the computer running
//    `npx expo start` (the phone already reaches it over Wi-Fi).
// In cases 2 and 3 the port is the backend's PORT: `npm run dev` reads it from
// the backend's .env and passes it in as EXPO_PUBLIC_BACKEND_PORT (default 3000).
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const BACKEND_PORT = Number(process.env.EXPO_PUBLIC_BACKEND_PORT) || 3000;

function devMachineHost(): string | null {
  // hostUri looks like "192.168.1.5:8081" during development
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri ? hostUri.split(':')[0] || null : null;
}

function resolveApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  if (Platform.OS === 'web') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    return `http://${host || 'localhost'}:${BACKEND_PORT}`;
  }
  return `http://${devMachineHost() ?? 'localhost'}:${BACKEND_PORT}`;
}

export const API_URL = resolveApiUrl();

// The shop's UPI ID is NOT set here: it comes from the backend (UPI_ID in the
// website's backend/.env), via GET /api/config → config.upiId.

/** Images uploaded without Vercel Blob come back as "/images/x.jpg": make them absolute. */
export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}
