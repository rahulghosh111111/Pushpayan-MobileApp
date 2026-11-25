// Labels and colours for order, payment and bid statuses.
import type { Tone } from './ui';

export const orderStatusTone = (s: string): Tone =>
  s === 'confirmed' || s === 'delivered' ? 'success'
  : s === 'pending' ? 'warning'
  : s === 'payment_failed' || s === 'cancelled' ? 'danger'
  : s === 'processing' || s === 'shipped' ? 'info' : 'neutral';

export const paymentStatusTone = (s: string): Tone =>
  s === 'paid' ? 'success'
  : s === 'pending_verification' || s === 'awaiting_payment' ? 'warning'
  : s === 'rejected' ? 'danger' : 'neutral';

export const paymentStatusLabel = (s: string) =>
  ({
    paid: 'Paid',
    awaiting_payment: 'Not paid yet',
    pending_verification: 'Pending verification',
    rejected: 'Payment rejected',
  } as Record<string, string>)[s] ?? s;

export const bidStatus: Record<string, { label: string; tone: Tone }> = {
  winning: { label: 'Winning', tone: 'success' },
  outbid:  { label: 'Outbid',  tone: 'danger' },
  won:     { label: 'Won',     tone: 'info' },
  lost:    { label: 'Lost',    tone: 'neutral' },
};
