// Formatting helpers and the display-only pricing rules.
// The SERVER calculates the real totals when an order is placed.

export const SHIPPING_THRESHOLD = 75;
export const SHIPPING_COST      = 9.99;
export const TAX_RATE           = 0.08;
export const EMAIL_RE           = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const money = (n: number | string | null | undefined) => `$${(Number(n) || 0).toFixed(2)}`;

export function estimateTotals(subtotal: number) {
  const shipping = subtotal >= SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_COST;
  const tax      = Math.round(subtotal * TAX_RATE * 100) / 100;
  return { subtotal, shipping, tax, total: Math.round((subtotal + shipping + tax) * 100) / 100 };
}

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

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const PAYMENT_LABELS: Record<string, string> = {
  card: 'Credit / Debit Card', paypal: 'PayPal', applepay: 'Apple Pay', googlepay: 'Google Pay (UPI)',
};

export function initials(name: string) {
  return name.replace(/[^a-zA-Z0-9 _]/g, '').split(/[\s_]+/).filter(Boolean).slice(0, 2)
    .map(p => p[0]!.toUpperCase()).join('') || '?';
}
