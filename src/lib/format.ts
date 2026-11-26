// Formatting helpers. Every price in Pushpayan is in Indian rupees (INR),
// formatted like the website: ₹499, ₹1,799, ₹26.18.
// Shipping and tax rules come from the server (GET /api/config) and the
// SERVER calculates the real totals when an order is placed.
import type { StoreConfig } from './types';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Indian digit grouping: 1234567 → "12,34,567" (done by hand so it is identical on every phone). */
function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest  = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

export function money(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return '₹0';
  const paiseTotal = Math.round(Math.abs(n) * 100);
  const rupees = Math.floor(paiseTotal / 100);
  const paise  = paiseTotal % 100;
  const sign   = n < 0 ? '-' : '';
  return `${sign}₹${groupIndian(String(rupees))}${paise ? `.${String(paise).padStart(2, '0')}` : ''}`;
}

/** Display-only estimate; the server's numbers on the order are the real ones. */
export function estimateTotals(subtotal: number, cfg: StoreConfig) {
  const shipping = subtotal === 0 || subtotal >= cfg.shippingFreeFrom ? 0 : cfg.shippingFee;
  const tax      = Math.round(subtotal * cfg.taxRate * 100) / 100;
  return { subtotal, shipping, tax, total: Math.round((subtotal + shipping + tax) * 100) / 100 };
}

export const taxLabel = (cfg: StoreConfig) => `Tax (${Math.round(cfg.taxRate * 1000) / 10}%)`;

export interface TimeLeft { expired: boolean; urgent: boolean; label: string }

export function timeLeft(endsAt: string, now = Date.now()): TimeLeft {
  const ms = new Date(endsAt).getTime() - now;
  if (!(ms > 0)) return { expired: true, urgent: false, label: 'Ended' };
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    expired: false,
    urgent:  ms < 3_600_000,
    label:   h > 0 ? `${h}h ${pad(m)}m ${pad(s)}s` : `${m}m ${pad(s)}s`,
  };
}

/** 'YYYY-MM-DD' (a date without a time) → "Mon, 7 Dec 2026", no time-zone shift */
export const formatDay = (ymd: string | null | undefined, withYear = true) =>
  !ymd ? '' : new Date(`${ymd.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC',
  });

/** Today as 'YYYY-MM-DD' in the phone's time zone, plus n days */
export function isoDay(addDays = 0) {
  const d = new Date(Date.now() + addDays * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// Includes the old methods so orders placed before the switch to Razorpay still display
export const PAYMENT_LABELS: Record<string, string> = {
  razorpay:  'Online (Razorpay)',
  googlepay: 'Google Pay / UPI (manual)',
  card: 'Card', paypal: 'PayPal', applepay: 'Apple Pay',
};

export function initials(name: string) {
  return name.replace(/[^a-zA-Z0-9 _]/g, '').split(/[\s_]+/).filter(Boolean).slice(0, 2)
    .map(p => p[0]!.toUpperCase()).join('') || '?';
}
