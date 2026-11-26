// Labels and colours for order, payment and bid statuses.
import type { Tone } from './ui';

export const orderStatusTone = (s: string): Tone =>
  s === 'confirmed' || s === 'delivered' ? 'success'
  : s === 'pending' ? 'warning'
  : s === 'payment_failed' ? 'danger'
  : s === 'cancelled' ? 'neutral'
  : s === 'out_for_delivery' || s === 'ready_for_pickup' ? 'accent'
  : s === 'processing' || s === 'shipped' || s === 'quality_check' || s === 'packed' ? 'info' : 'neutral';

export const orderStatusLabel = (s: string) =>
  ({
    pending: 'Pending', confirmed: 'Confirmed', quality_check: 'Quality check', packed: 'Packed',
    out_for_delivery: 'Out for delivery', ready_for_pickup: 'Ready for pickup', delivered: 'Delivered',
    payment_failed: 'Payment failed', cancelled: 'Cancelled',
  } as Record<string, string>)[s] ?? s.replace(/_/g, ' ');

/** Stages the admin can move a paid order to, in order */
export const ADMIN_STAGES = [
  { value: 'confirmed',        label: '1 · Confirmed' },
  { value: 'quality_check',    label: '2 · Quality check' },
  { value: 'packed',           label: '3 · Packed' },
  { value: 'out_for_delivery', label: '4 · Out for delivery' },
  { value: 'ready_for_pickup', label: '4 · Ready for pickup' },
  { value: 'delivered',        label: '5 · Delivered' },
];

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
    cancelled: 'Cancelled',
  } as Record<string, string>)[s] ?? s;

export const bidStatus: Record<string, { label: string; tone: Tone }> = {
  winning: { label: 'Winning', tone: 'success' },
  outbid:  { label: 'Outbid',  tone: 'danger' },
  won:     { label: 'Won',     tone: 'info' },
  lost:    { label: 'Lost',    tone: 'neutral' },
};
