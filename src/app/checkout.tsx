// Checkout in three steps: delivery address → payment → review.
// The server recalculates every price when the order is placed.
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { errorMessage } from '@/api/client';
import { orderApi } from '@/api/services';
import { Button, Card, Divider, EmptyState, Input, Loading, Row, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { UPI_ID } from '@/lib/config';
import { EMAIL_RE, PAYMENT_LABELS, estimateTotals, money } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { Address, PaymentMethod } from '@/lib/types';

type Step = 'address' | 'payment' | 'review';
const STEPS: { key: Step; label: string }[] = [
  { key: 'address', label: 'Delivery' }, { key: 'payment', label: 'Payment' }, { key: 'review', label: 'Review' },
];
const METHODS: { key: PaymentMethod; icon: string }[] = [
  { key: 'card', icon: '💳' }, { key: 'paypal', icon: '🅿️' }, { key: 'applepay', icon: '🍎' }, { key: 'googlepay', icon: '🔵' },
];

const fmtCard   = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
const fmtExpiry = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

export default function CheckoutScreen() {
  const { colors } = useTheme();
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const { items, subtotal, clear } = useCart();
  const { showToast } = useToast();

  const [step, setStep]       = useState<Step>('address');
  const [address, setAddress] = useState<Address>({
    firstName: '', lastName: '', email: user?.email ?? '', phone: '',
    line1: '', line2: '', city: '', state: '', zip: '', country: 'US',
  });
  const [addrErr, setAddrErr] = useState<Partial<Record<keyof Address, string>>>({});
  const [method, setMethod]   = useState<PaymentMethod>('card');
  const [card, setCard]       = useState({ number: '', name: '', expiry: '', cvv: '' });
  const [cardErr, setCardErr] = useState<Record<string, string>>({});
  const [utr, setUtr]         = useState('');
  const [utrErr, setUtrErr]   = useState('');
  const [placing, setPlacing] = useState(false);
  const [apiError, setApiError] = useState('');

  // Pre-fill the email once the account has loaded (it may not be ready on first render)
  useEffect(() => {
    if (user?.email) setAddress(a => (a.email ? a : { ...a, email: user.email }));
  }, [user?.email]);

  if (authLoading) return <Loading />;
  if (!isLoggedIn) {
    return <Screen><EmptyState emoji="🔒" title="Log in to check out" message="Your cart is saved in your account."
      actionLabel="Log in" onAction={() => router.push({ pathname: '/login', params: { reason: 'Log in to complete your purchase.' } })} /></Screen>;
  }
  if (items.length === 0) {
    return <Screen><EmptyState emoji="🛒" title="Your cart is empty" actionLabel="Browse collection" onAction={() => router.navigate('/')} /></Screen>;
  }

  const totals = estimateTotals(subtotal);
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
    if (method === 'googlepay') {
      const ok = /^[A-Za-z0-9]{6,30}$/.test(utr.trim());
      setUtrErr(ok ? '' : 'Enter the UPI transaction ID (UTR) shown in Google Pay');
      return ok;
    }
    if (method !== 'card') return true;
    const e: Record<string, string> = {};
    if (card.number.replace(/\s/g, '').length < 16) e.number = 'Enter a valid 16-digit number';
    if (!card.name.trim()) e.name = 'Required';
    if (!/^\d{2}\/\d{2}$/.test(card.expiry)) e.expiry = 'Format: MM/YY';
    if (card.cvv.length < 3) e.cvv = '3–4 digits';
    setCardErr(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (step === 'address' && validateAddress()) setStep('payment');
    if (step === 'payment' && validatePayment()) setStep('review');
  };

  const openGooglePay = () => {
    if (!UPI_ID) return;
    // The amount is NOT pre-filled: store prices are in $ but UPI payments are in ₹.
    const url = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=CactusMart&tn=${encodeURIComponent('CactusMart order')}`;
    Linking.openURL(url).catch(() => showToast('No UPI app found on this device', 'error'));
  };

  const placeOrder = async () => {
    setPlacing(true);
    setApiError('');
    try {
      const order = await orderApi.create({
        items: items.map(i => ({ cactusId: i.cactusId, quantity: i.quantity })),
        address: { ...address, email: address.email.trim() },
        paymentMethod: method,
        transactionId: method === 'googlepay' ? utr.trim() : undefined,
      });
      router.replace(`/order/${order.id}`);
      showToast('Order placed! 🌵');
      await clear();
    } catch (err) {
      const msg = errorMessage(err, 'Could not place your order');
      setApiError(msg);
      showToast(msg, 'error');
    } finally {
      setPlacing(false);
    }
  };

  const stepIndex = STEPS.findIndex(s => s.key === step);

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
              <Txt variant="small" color={i === stepIndex ? colors.primary : colors.textMuted}>{s.label}</Txt>
            </View>
          ))}
        </View>

        {step === 'address' && (
          <Card style={{ gap: space.md }}>
            <Txt variant="heading">Delivery address</Txt>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><Input label="First name" placeholder="Jane" autoComplete="given-name" {...field('firstName')} /></View>
              <View style={{ flex: 1 }}><Input label="Last name" placeholder="Smith" autoComplete="family-name" {...field('lastName')} /></View>
            </View>
            <Input label="Email" placeholder="jane@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" {...field('email')} />
            <Input label="Phone (optional)" placeholder="+91 98765 43210" keyboardType="phone-pad" autoComplete="tel" {...field('phone')}
              hint="Include the country code to get SMS updates." />
            <Input label="Address" placeholder="123 Desert Road" autoComplete="street-address" {...field('line1')} />
            <Input label="Apartment, suite… (optional)" placeholder="Apt 4B" {...field('line2')} />
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><Input label="City" placeholder="Phoenix" {...field('city')} /></View>
              <View style={{ flex: 1 }}><Input label="State" placeholder="AZ" {...field('state')} /></View>
            </View>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}><Input label="ZIP / PIN" placeholder="85001" keyboardType="number-pad" autoComplete="postal-code" {...field('zip')} /></View>
              <View style={{ flex: 1 }}><Input label="Country code" placeholder="US" autoCapitalize="characters" maxLength={2} {...field('country')} /></View>
            </View>
            <Button title="Continue to payment" size="lg" onPress={next} />
          </Card>
        )}

        {step === 'payment' && (
          <Card style={{ gap: space.md }}>
            <Txt variant="heading">Payment method</Txt>
            <View style={styles.methods}>
              {METHODS.map(m => (
                <Pressable key={m.key} onPress={() => setMethod(m.key)} accessibilityRole="radio" accessibilityState={{ checked: method === m.key }}
                  style={[styles.method, {
                    borderColor: method === m.key ? colors.primary : colors.border,
                    backgroundColor: method === m.key ? colors.primarySoft : colors.card,
                  }]}>
                  <Txt style={{ fontSize: 20 }}>{m.icon}</Txt>
                  <Txt variant="label" style={{ flex: 1 }}>{PAYMENT_LABELS[m.key]}</Txt>
                </Pressable>
              ))}
            </View>

            {method === 'card' && (
              <View style={{ gap: space.md }}>
                <Txt variant="small" color={colors.warning}>⚠️ Test mode: cards are not charged yet.</Txt>
                <Input label="Card number" placeholder="1234 5678 9012 3456" keyboardType="number-pad" maxLength={19}
                  value={card.number} onChangeText={v => setCard(c => ({ ...c, number: fmtCard(v) }))} error={cardErr.number} />
                <Input label="Name on card" placeholder="Jane Smith" value={card.name}
                  onChangeText={v => setCard(c => ({ ...c, name: v }))} error={cardErr.name} />
                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}><Input label="Expiry" placeholder="MM/YY" keyboardType="number-pad" maxLength={5}
                    value={card.expiry} onChangeText={v => setCard(c => ({ ...c, expiry: fmtExpiry(v) }))} error={cardErr.expiry} /></View>
                  <View style={{ flex: 1 }}><Input label="CVV" placeholder="123" keyboardType="number-pad" secureTextEntry maxLength={4}
                    value={card.cvv} onChangeText={v => setCard(c => ({ ...c, cvv: v.replace(/\D/g, '').slice(0, 4) }))} error={cardErr.cvv} /></View>
                </View>
              </View>
            )}

            {method === 'googlepay' && (
              <View style={{ gap: space.md }}>
                <View style={[styles.note, { backgroundColor: colors.cardAlt }]}>
                  <Txt variant="label">🔵 Pay with Google Pay (UPI)</Txt>
                  <Txt variant="muted">
                    Send {money(totals.total)} to CactusMart{UPI_ID ? ` (${UPI_ID})` : ''} in Google Pay, then enter the
                    UPI transaction ID (UTR) below. Your order ships after we verify the payment.
                  </Txt>
                </View>
                {UPI_ID && Platform.OS !== 'web' && <Button title="Open Google Pay" variant="secondary" onPress={openGooglePay} />}
                <Input label="UPI transaction ID (UTR)" placeholder="e.g. 412345678901" autoCapitalize="characters"
                  value={utr} onChangeText={v => setUtr(v.replace(/\s/g, '').slice(0, 30))} error={utrErr} />
              </View>
            )}

            {(method === 'paypal' || method === 'applepay') && (
              <Txt variant="small" color={colors.warning}>⚠️ Test mode: {PAYMENT_LABELS[method]} is not connected yet, so no money is taken.</Txt>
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
                {method === 'card' ? `Card ending in ${card.number.replace(/\s/g, '').slice(-4)}`
                  : method === 'googlepay' ? `Google Pay · UTR ${utr}` : PAYMENT_LABELS[method]}
              </Txt>
            </Card>
            <Card>
              <Txt variant="title" style={{ marginBottom: space.sm }}>🌵 Items ({items.length})</Txt>
              {items.map(i => <Row key={i.cactusId} label={`${i.name} × ${i.quantity}`} value={money(i.price * i.quantity)} />)}
              <Divider />
              <Row label="Subtotal" value={money(totals.subtotal)} />
              <Row label="Shipping" value={totals.shipping === 0 ? 'FREE' : money(totals.shipping)} />
              <Row label="Tax (8%)" value={money(totals.tax)} />
              <Divider />
              <Row label="Total" value={money(totals.total)} strong />
            </Card>
            {apiError ? <Txt variant="label" color={colors.danger}>⚠️ {apiError}</Txt> : null}
            <Button title={`Place order · ${money(totals.total)}`} size="lg" loading={placing} onPress={placeOrder} />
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
  methods:  { gap: space.sm },
  method:   { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderWidth: 2, borderRadius: radius.md },
  note:     { padding: space.md, borderRadius: radius.md, gap: 4 },
  between:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
