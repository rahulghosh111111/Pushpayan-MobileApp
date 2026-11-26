// Checkout in three steps: delivery address → payment → review.
// The server recalculates every price when the order is placed.
// Payment options (same backend as the website):
//   • Razorpay: UPI / Google Pay, cards, netbanking, wallets in Razorpay's secure window
//   • Google Pay / UPI (manual): customer pays the shop's UPI ID, enters the UTR,
//     and an admin verifies it
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { errorMessage } from '@/api/client';
import { orderApi } from '@/api/services';
import { Button, Card, Divider, EmptyState, Input, Loading, Row, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { usePayment } from '@/payments/PaymentContext';
import { EMAIL_RE, estimateTotals, money, taxLabel } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { Address, CartItem } from '@/lib/types';

type Step = 'address' | 'payment' | 'review';
type Method = 'razorpay' | 'googlepay';
const STEPS: { key: Step; label: string }[] = [
  { key: 'address', label: 'Delivery' }, { key: 'payment', label: 'Payment' }, { key: 'review', label: 'Review' },
];

export default function CheckoutScreen() {
  const { colors } = useTheme();
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const { items, subtotal, clear } = useCart();
  const { config, reload: reloadConfig } = useStoreConfig();
  const { payWithRazorpay } = usePayment();
  const { showToast } = useToast();

  const [step, setStep]       = useState<Step>('address');
  const [address, setAddress] = useState<Address>({
    firstName: '', lastName: '', email: user?.email ?? '', phone: '',
    line1: '', line2: '', city: '', state: '', zip: '', country: 'IN',
  });
  const [addrErr, setAddrErr] = useState<Partial<Record<keyof Address, string>>>({});
  const [chosen, setChosen]   = useState<Method | null>(null);
  const [utr, setUtr]         = useState('');
  const [utrErr, setUtrErr]   = useState('');
  const [placing, setPlacing] = useState(false);
  const [apiError, setApiError] = useState('');
  // Items shown while paying (the cart is emptied as soon as the order exists)
  const [snapshot, setSnapshot] = useState<{ items: CartItem[]; subtotal: number } | null>(null);

  // Re-check whether online payments are on, in case the server was just configured
  useEffect(() => { reloadConfig(); }, [reloadConfig]);

  // Pre-fill the email once the account has loaded (it may not be ready on first render)
  useEffect(() => {
    if (user?.email) setAddress(a => (a.email ? a : { ...a, email: user.email }));
  }, [user?.email]);

  const method: Method = chosen ?? (config.onlinePayments ? 'razorpay' : 'googlepay');
  const shownItems    = snapshot?.items ?? items;
  const shownSubtotal = snapshot?.subtotal ?? subtotal;

  if (authLoading) return <Loading />;
  if (!isLoggedIn) {
    return <Screen><EmptyState emoji="🔒" title="Log in to check out" message="Your cart is saved in your account."
      actionLabel="Log in" onAction={() => router.push({ pathname: '/login', params: { reason: 'Log in to complete your purchase.' } })} /></Screen>;
  }
  if (shownItems.length === 0) {
    return <Screen><EmptyState emoji="🛒" title="Your cart is empty" actionLabel="Browse collection" onAction={() => router.navigate('/')} /></Screen>;
  }

  const totals = estimateTotals(shownSubtotal, config);
  const field = (key: keyof Address) => ({
    value: address[key],
    onChangeText: (v: string) => setAddress(a => ({ ...a, [key]: v })),
    error: addrErr[key],
  });

  const validateAddress = () => {
    const e: Partial<Record<keyof Address, string>> = {};
    (['firstName', 'lastName', 'line1', 'city', 'state', 'zip'] as const).forEach(k => { if (!address[k].trim()) e[k] = 'Required'; });
    if (!EMAIL_RE.test(address.email.trim())) e.email = 'Valid email required';
    setAddrErr(e);
    return Object.keys(e).length === 0;
  };

  const validatePayment = () => {
    if (method === 'razorpay') return config.onlinePayments;
    const ok = /^[A-Za-z0-9]{6,30}$/.test(utr.trim());
    setUtrErr(ok ? '' : 'Enter the UPI transaction ID (UTR) shown in your UPI app');
    return ok;
  };

  const next = () => {
    if (step === 'address' && validateAddress()) setStep('payment');
    if (step === 'payment' && validatePayment()) setStep('review');
  };

  // The shop's UPI ID comes from the backend (UPI_ID in backend/.env)
  const upiId = config.upiId;

  const openUpiApp = () => {
    if (!upiId) return;
    const url = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('Pushpayan Nursery')}&am=${totals.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Pushpayan order')}`;
    Linking.openURL(url).catch(() => showToast('No UPI app found on this phone', 'error'));
  };

  const placeOrder = async () => {
    setPlacing(true);
    setApiError('');
    let orderId: number | null = null;
    try {
      const order = await orderApi.create({
        items: items.map(i => ({ cactusId: i.cactusId, quantity: i.quantity })),
        address: { ...address, email: address.email.trim() },
        paymentMethod: method,
        transactionId: method === 'googlepay' ? utr.trim() : undefined,
      });
      orderId = order.id;
      // The order now holds the items, so the cart can be emptied
      setSnapshot({ items: [...items], subtotal });
      await clear();

      if (method === 'razorpay') {
        if (!order.razorpay) throw new Error('Online payment could not start. You can pay from your order page.');
        const outcome = await payWithRazorpay(order.id, order.razorpay);
        if (outcome === 'paid') showToast('Payment successful! Thank you 🌸');
        else showToast('Payment not completed. You can pay any time from your order page.', 'error');
      } else {
        showToast('Order placed! 🌸');
      }
      router.replace(`/order/${order.id}`);
    } catch (err) {
      const msg = errorMessage(err, 'Could not place your order');
      showToast(msg, 'error');
      if (orderId) router.replace(`/order/${orderId}`);   // the order exists: show it with "Pay now"
      else setApiError(msg);
    } finally {
      setPlacing(false);
    }
  };

  const stepIndex = STEPS.findIndex(s => s.key === step);
  const option = (key: Method, icon: string, title: string, subtitle: string, disabled = false) => (
    <Pressable key={key} onPress={() => !disabled && setChosen(key)} disabled={disabled}
      accessibilityRole="radio" accessibilityState={{ checked: method === key, disabled }}
      style={[styles.method, {
        borderColor: method === key ? colors.primaryText : colors.border,
        backgroundColor: method === key ? colors.primarySoft : colors.card,
        opacity: disabled ? 0.5 : 1,
      }]}>
      <Txt style={{ fontSize: 22 }}>{icon}</Txt>
      <View style={{ flex: 1 }}>
        <Txt variant="label">{title}</Txt>
        <Txt variant="small">{subtitle}</Txt>
      </View>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        {/* Step indicator */}
        <View style={styles.steps}>
          {STEPS.map((s, i) => (
            <View key={s.key} style={styles.stepItem}>
              <View style={[styles.stepDot, {
                backgroundColor: i <= stepIndex ? colors.primary : colors.card,
                borderColor: i <= stepIndex ? colors.primary : colors.border,
              }]}>
                <Txt variant="label" color={i <= stepIndex ? colors.onPrimary : colors.textMuted}>{i < stepIndex ? '✓' : i + 1}</Txt>
              </View>
              <Txt variant="small" color={i === stepIndex ? colors.primaryText : colors.textMuted}>{s.label}</Txt>
            </View>
          ))}
        </View>

        {step === 'address' && (
          <Card style={{ gap: space.md }}>
            <Txt variant="heading">Delivery address</Txt>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><Input label="First name" placeholder="Asha" autoComplete="given-name" {...field('firstName')} /></View>
              <View style={{ flex: 1 }}><Input label="Last name" placeholder="Sharma" autoComplete="family-name" {...field('lastName')} /></View>
            </View>
            <Input label="Email" placeholder="asha@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" {...field('email')} />
            <Input label="Phone (optional)" placeholder="+91 98765 43210" keyboardType="phone-pad" autoComplete="tel" {...field('phone')}
              hint="Include +91 to get SMS updates about your payment." />
            <Input label="Address" placeholder="12 MG Road" autoComplete="street-address" {...field('line1')} />
            <Input label="Apartment, area… (optional)" placeholder="Flat 4B, Koregaon Park" {...field('line2')} />
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><Input label="City" placeholder="Pune" {...field('city')} /></View>
              <View style={{ flex: 1 }}><Input label="State" placeholder="Maharashtra" {...field('state')} /></View>
            </View>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><Input label="PIN code" placeholder="411001" keyboardType="number-pad" autoComplete="postal-code" {...field('zip')} /></View>
              <View style={{ flex: 1 }}><Input label="Country code" placeholder="IN" autoCapitalize="characters" maxLength={2} {...field('country')} /></View>
            </View>
            <Button title="Continue to payment" size="lg" onPress={next} />
          </Card>
        )}

        {step === 'payment' && (
          <Card style={{ gap: space.md }}>
            <Txt variant="heading">Payment method</Txt>
            {option('razorpay', '💳', 'Pay online (Razorpay)',
              config.onlinePayments ? 'UPI / Google Pay, cards, netbanking, wallets' : 'Not available yet: the shop has not set up online payments',
              !config.onlinePayments)}
            {option('googlepay', '🔵', 'Google Pay / UPI (manual)', 'Pay our UPI ID, then enter the transaction ID')}

            {method === 'razorpay' && config.onlinePayments && (
              <Txt variant="small">🔒 You'll pay in Razorpay's secure window. Pushpayan never sees your card or UPI PIN.</Txt>
            )}

            {method === 'googlepay' && (
              <View style={{ gap: space.md }}>
                <View style={[styles.note, { backgroundColor: colors.cardAlt }]}>
                  <Txt variant="muted">
                    Send {money(totals.total)} to Pushpayan Nursery{upiId ? ` (${upiId})` : ''} from any UPI app, then enter the
                    UPI transaction ID (UTR). Your order ships after we verify the payment.
                  </Txt>
                </View>
                {upiId && Platform.OS !== 'web' && <Button title={`Pay ${money(totals.total)} in a UPI app`} variant="secondary" onPress={openUpiApp} />}
                <Input label="UPI transaction ID (UTR)" placeholder="e.g. 412345678901" autoCapitalize="characters"
                  value={utr} onChangeText={v => setUtr(v.replace(/\s/g, '').slice(0, 30))} error={utrErr} />
              </View>
            )}

            <View style={styles.twoCol}>
              <Button title="Back" variant="secondary" style={{ flex: 1 }} onPress={() => setStep('address')} />
              <Button title="Review order" style={{ flex: 2 }} onPress={next} />
            </View>
          </Card>
        )}

        {step === 'review' && (
          <>
            <Card style={{ gap: 4 }}>
              <View style={styles.between}>
                <Txt variant="title">📍 Delivery</Txt>
                <Button title="Edit" variant="ghost" size="sm" onPress={() => setStep('address')} />
              </View>
              <Txt variant="muted">
                {address.firstName} {address.lastName}{'\n'}
                {address.line1}{address.line2 ? `, ${address.line2}` : ''}{'\n'}
                {address.city}, {address.state} {address.zip} · {address.country}{'\n'}
                {address.email}{address.phone ? ` · ${address.phone}` : ''}
              </Txt>
            </Card>
            <Card style={{ gap: 4 }}>
              <View style={styles.between}>
                <Txt variant="title">💳 Payment</Txt>
                <Button title="Edit" variant="ghost" size="sm" onPress={() => setStep('payment')} />
              </View>
              <Txt variant="muted">
                {method === 'razorpay' ? 'Pay online with Razorpay after placing the order' : `Google Pay / UPI · UTR ${utr}`}
              </Txt>
            </Card>
            <Card>
              <Txt variant="title" style={{ marginBottom: space.sm }}>🪴 Items ({shownItems.length})</Txt>
              {shownItems.map(i => <Row key={i.cactusId} label={`${i.name} × ${i.quantity}`} value={money(i.price * i.quantity)} />)}
              <Divider />
              <Row label="Subtotal" value={money(totals.subtotal)} />
              <Row label="Shipping" value={totals.shipping === 0 ? 'FREE' : money(totals.shipping)} />
              {config.taxRate > 0 && <Row label={taxLabel(config)} value={money(totals.tax)} />}
              <Divider />
              <Row label="Total" value={money(totals.total)} strong />
            </Card>
            {apiError ? <Txt variant="label" color={colors.danger}>⚠️ {apiError}</Txt> : null}
            <Button title={method === 'razorpay' ? `Pay ${money(totals.total)}` : `Place order · ${money(totals.total)}`}
              variant="accent" size="lg" loading={placing} onPress={placeOrder} />
            <Txt variant="small" style={{ textAlign: 'center' }}>Ordering as {user?.username}</Txt>
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  steps:    { flexDirection: 'row', justifyContent: 'space-around' },
  stepItem: { alignItems: 'center', gap: 4 },
  stepDot:  { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  twoCol:   { flexDirection: 'row', gap: space.md },
  method:   { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderWidth: 2, borderRadius: radius.md },
  note:     { padding: space.md, borderRadius: radius.md, gap: 4 },
  between:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
