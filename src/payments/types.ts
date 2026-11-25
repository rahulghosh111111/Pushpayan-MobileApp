import type { RazorpayParams, RazorpaySuccess } from '@/lib/types';

/** Props shared by the phone (WebView) and browser versions of the Razorpay sheet. */
export interface RazorpaySheetProps {
  params: RazorpayParams;
  verifying: boolean;                       // true while our server checks the signature
  onSuccess: (r: RazorpaySuccess) => void;  // Razorpay says the payment went through
  onDismiss: () => void;                    // customer closed the window without paying
  onError: (message: string) => void;       // window could not open (offline, script blocked…)
}

/** Razorpay Checkout options built from what the backend returned. */
export function checkoutOptions(params: RazorpayParams, color: string) {
  return {
    key:         params.keyId,
    amount:      params.amount,
    currency:    params.currency,
    order_id:    params.razorpayOrderId,
    name:        params.name,
    description: params.description,
    prefill:     params.prefill,
    theme:       { color },
  };
}

export const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
