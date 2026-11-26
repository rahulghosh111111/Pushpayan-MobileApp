// One place that talks HTTP to the Pushpayan Express backend.
// The login token is sent as "Authorization: Bearer <token>", which the
// backend's authenticate middleware already accepts (no cookies needed).
import { getApiUrl } from '@/lib/config';

let authToken: string | null = null;
export const setAuthToken = (token: string | null) => { authToken = token; };

// ── Can we reach the server? ──────────────────────────────────
// Every request reports whether the server answered. ConnectionContext
// listens and shows the offline banner. Any HTTP answer, even an error like
// 401 or 500, counts as "reachable": only "no answer at all" counts as offline.
type ReachabilityListener = (reachable: boolean) => void;
const reachabilityListeners = new Set<ReachabilityListener>();
export function onReachabilityChange(listener: ReachabilityListener) {
  reachabilityListeners.add(listener);
  return () => { reachabilityListeners.delete(listener); };
}
const report = (reachable: boolean) => reachabilityListeners.forEach(l => l(reachable));

/** True when the error means "couldn't reach the server" (not a normal API error). */
export const isNetworkError = (err: unknown) => err instanceof ApiError && err.status === 0;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;                // sent as JSON
  form?: FormData;               // sent as multipart/form-data (image uploads)
  query?: Record<string, string | number | undefined | null>;
  timeoutMs?: number;
}

function buildQuery(query?: RequestOptions['query']) {
  if (!query) return '';
  const parts = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form;                       // fetch sets the multipart boundary itself
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? (opts.form ? 60_000 : 15_000));

  let res: Response;
  try {
    res = await fetch(`${getApiUrl()}${path}${buildQuery(opts.query)}`, {
      method: opts.method ?? 'GET',
      headers,
      body,
      signal: controller.signal,
      credentials: 'omit',                  // the token header is the only credential
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    report(false);
    throw new ApiError(0, aborted
      ? 'The server took too long to respond. Please try again.'
      : `Can't reach the Pushpayan server (${getApiUrl()}). Check your internet connection, or change the server address in Profile.`);
  } finally {
    clearTimeout(timer);
  }

  report(true);
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const message = (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string')
      ? data.error
      : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export const errorMessage = (err: unknown, fallback = 'Something went wrong') =>
  err instanceof Error && err.message ? err.message : fallback;
