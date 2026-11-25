// Razorpay Checkout in the BROWSER preview: load checkout.js into the page and
// open Razorpay's own popup, the same way the CactusMart website does.
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import type { RazorpaySuccess } from '@/lib/types';
import { CHECKOUT_SCRIPT, checkoutOptions, type RazorpaySheetProps } from './types';

interface RazorpayInstance { open(): void; on(event: string, cb: (r: unknown) => void): void }
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;

let scriptPromise: Promise<void> | null = null;
function loadCheckoutScript(): Promise<void> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CHECKOUT_SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { scriptPromise = null; reject(new Error('Could not load the payment window. Check your internet connection and try again.')); };
    document.body.appendChild(s);
  });
  return scriptPromise;
}

export function RazorpaySheet({ params, verifying, onSuccess, onDismiss, onError }: RazorpaySheetProps) {
  const { colors } = useTheme();
  // Keep the latest callbacks without re-opening the popup on every render
  const cb = useRef({ onSuccess, onDismiss, onError });
  cb.current = { onSuccess, onDismiss, onError };

  useEffect(() => {
    let cancelled = false;
    loadCheckoutScript().then(() => {
      if (cancelled) return;
      const Razorpay = (window as unknown as { Razorpay: RazorpayCtor }).Razorpay;
      let paid = false;
      const rzp = new Razorpay({
        ...checkoutOptions(params, colors.primary),
        handler: (r: RazorpaySuccess) => { paid = true; cb.current.onSuccess(r); },
        modal:   { ondismiss: () => { if (!paid) cb.current.onDismiss(); } },
      });
      rzp.on('payment.failed', () => { /* Razorpay shows the reason and lets the customer retry */ });
      rzp.open();
    }).catch(err => !cancelled && cb.current.onError(err instanceof Error ? err.message : String(err)));
    return () => { cancelled = true; };
  }, [params, colors.primary]);

  if (!verifying) return null;
  return (
    <View style={styles.overlay}>
      <ActivityIndicator size="large" color="#fff" />
      <Text style={styles.text}>Confirming your payment…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'fixed' as 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', gap: 12, zIndex: 1000 },
  text:    { color: '#fff', fontSize: 15 },
});
