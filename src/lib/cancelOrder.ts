// Cancelling an order: a clear warning (products are non-refundable), then
// POST /api/orders/:id/cancel. Allowed until the order leaves the nursery.
import { orderApi } from '@/api/services';
import { confirmAsync } from '@/lib/dialogs';

export const NON_REFUNDABLE = 'All Pushpayan products are non-refundable.';
export const CANCEL_RULE = 'You can cancel an order until it leaves the nursery.';

/** Asks first; returns true when the order was cancelled. Throws on a server error. */
export async function cancelOrderFlow(order: { id: number; orderNumber: string; paymentStatus: string }) {
  const paid = order.paymentStatus === 'paid' || order.paymentStatus === 'pending_verification';
  const ok = await confirmAsync(`Cancel ${order.orderNumber}?`,
    `${NON_REFUNDABLE}${paid ? ' The amount you have paid will not be refunded.' : ''}`, 'Cancel order', true);
  if (!ok) return false;
  await orderApi.cancel(order.id);
  return true;
}
