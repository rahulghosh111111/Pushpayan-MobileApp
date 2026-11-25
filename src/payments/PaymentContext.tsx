// Runs one Razorpay payment from start to finish:
//   open Razorpay Checkout → customer pays → our server verifies the signature.
// Usage: const { payWithRazorpay } = usePayment();
//        const outcome = await payWithRazorpay(order.id, order.razorpay);  // 'paid' | 'dismissed'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { paymentApi } from '@/api/services';
import type { RazorpayParams, RazorpaySuccess } from '@/lib/types';
import { RazorpaySheet } from './RazorpaySheet';

export type PaymentOutcome = 'paid' | 'dismissed';

interface Pending {
  orderId: number;
  params: RazorpayParams;
  resolve: (o: PaymentOutcome) => void;
  reject: (e: Error) => void;
}

const PaymentContext = createContext<{ payWithRazorpay: (orderId: number, params: RazorpayParams) => Promise<PaymentOutcome> }>({
  payWithRazorpay: () => Promise.reject(new Error('PaymentProvider is missing')),
});

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [pending, setPending]     = useState<Pending | null>(null);
  const [verifying, setVerifying] = useState(false);
  const pendingRef = useRef<Pending | null>(null);

  const finish = () => { pendingRef.current = null; setPending(null); setVerifying(false); };

  const payWithRazorpay = useCallback((orderId: number, params: RazorpayParams) =>
    new Promise<PaymentOutcome>((resolve, reject) => {
      const p = { orderId, params, resolve, reject };
      pendingRef.current = p;
      setPending(p);
    }), []);

  const onSuccess = async (r: RazorpaySuccess) => {
    const p = pendingRef.current;
    if (!p) return;
    setVerifying(true);
    try {
      await paymentApi.verify(p.orderId, r);
      p.resolve('paid');
    } catch {
      // Money was taken but our confirmation call failed (e.g. network).
      // Razorpay's webhook will still mark the order paid on the server.
      p.reject(new Error('Payment received, but we could not confirm it yet. Your order will update within a few minutes.'));
    } finally {
      finish();
    }
  };

  const onDismiss = () => { pendingRef.current?.resolve('dismissed'); finish(); };
  const onError   = (message: string) => { pendingRef.current?.reject(new Error(message)); finish(); };

  return (
    <PaymentContext.Provider value={{ payWithRazorpay }}>
      {children}
      {pending && (
        <RazorpaySheet params={pending.params} verifying={verifying}
          onSuccess={onSuccess} onDismiss={onDismiss} onError={onError} />
      )}
    </PaymentContext.Provider>
  );
}

export const usePayment = () => useContext(PaymentContext);
