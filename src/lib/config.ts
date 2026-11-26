// Where the CactusMart Express backend lives.
//
// 0. A server address typed into the app (Profile → Server), saved on the phone.
//    Lets one installed APK use any backend (Wi-Fi PC, public tunnel, hosted
//    server) without rebuilding, e.g. so it works over mobile data.
// 1. EXPO_PUBLIC_API_URL (from .env / eas.json at build time).
// 2. In the browser preview: the same host as the page.
// 3. On a phone running Expo Go: the address of the computer running
//    `npx expo start` (the phone already reaches it over Wi-Fi).
// In cases 2 and 3 the port is the backend's PORT: `npm run dev` reads it from
// the backend's .env and passes it in as EXPO_PUBLIC_BACKEND_PORT (default 3000).
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { storage, STORAGE_KEYS } from './storage';

const BACKEND_PORT = Number(process.env.EXPO_PUBLIC_BACKEND_PORT) || 3000;

function devMachineHost(): string | null {
  // hostUri looks like "192.168.1.5:8081" during development
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri ? hostUri.split(':')[0] || null : null;
}

function resolveDefaultApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  if (Platform.OS === 'web') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    return `http://${host || 'localhost'}:${BACKEND_PORT}`;
  }
  return `http://${devMachineHost() ?? 'localhost'}:${BACKEND_PORT}`;
}

/** The address built into this copy of the app (used when no override is set). */
export const DEFAULT_API_URL = resolveDefaultApiUrl();

let serverOverride: string | null = null;

/** The backend address the app uses right now. */
export const getApiUrl = () => serverOverride ?? DEFAULT_API_URL;
export const hasServerOverride = () => serverOverride !== null;

/** "https://abc.example.com/" → "https://abc.example.com"; null if not a valid http(s) address. */
export function normalizeServerUrl(input: string): string | null {
  const v = input.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s/?#]+(:\d+)?(\/[^\s?#]*)?$/i.test(v)) return null;
  return v;
}

/** Read the saved server address. Call once at start-up, before the first API request. */
export async function loadServerOverride(): Promise<void> {
  const saved = await storage.get(STORAGE_KEYS.serverUrl);
  serverOverride = saved ? normalizeServerUrl(saved) : null;
}

/** Use another backend from now on (null = back to the built-in address). */
export async function setServerOverride(url: string | null): Promise<void> {
  serverOverride = url ? normalizeServerUrl(url) : null;
  if (serverOverride) await storage.set(STORAGE_KEYS.serverUrl, serverOverride);
  else await storage.remove(STORAGE_KEYS.serverUrl).catch(() => {});
}

// The shop's UPI ID is NOT set here: it comes from the backend (UPI_ID in the
// website's backend/.env), via GET /api/config → config.upiId.

/** Images uploaded without Vercel Blob come back as "/images/x.jpg": make them absolute. */
export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${getApiUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}
