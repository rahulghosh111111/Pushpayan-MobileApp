// Order confirmation, loaded from the server so it also works later from My Orders.
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { orderApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, Divider, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useOnReconnect } from '@/context/ConnectionContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { usePayment } from '@/payments/PaymentContext';
import { PAYMENT_LABELS, formatDate, money } from '@/lib/format';
import { loadWithOfflineCopy, savedLabel, userKey } from '@/lib/offlineCache';
import { radius, space } from '@/lib/theme';
import type { OrderDetail } from '@/lib/types';
import { orderStatusTone, paymentStatusLabel, paymentStatusTone } from '@/components/status';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { payWithRazorpay } = usePayment();
  const [paying, setPaying]     = useState(false);
  const [order, setOrder]       = useState<OrderDetail | null>(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [savedAt, setSavedAt]   = useState<number | null>(null);
  const { user } = useAuth();
  const userId = user?.id ?? 'guest';

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const r = await loadWithOfflineCopy(userKey(userId, `order:${id}`), () => orderApi.get(Number(id)));
      setOrder(r.data);
      setSavedAt(r.fromCache ? r.savedAt : null);
    }
    catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id, userId]);

  useEffect(() => { load(); }, [load]);
  useOnReconnect(() => load(true));

  if (loading) return <Loading />;
  if (error || !order) return <Screen><ErrorState message={error ?? 'Order not found'} onRetry={() => load()} /></Screen>;

  const pending  = order.paymentStatus === 'pending_verification';
  const rejected = order.paymentStatus === 'rejected';
  const unpaid   = order.paymentStatus === 'awaiting_payment';
  const eta = new Date(new Date(order.createdAt).getTime() + 5 * 86_400_000).toISOString();

  // Re-open Razorpay for this order (the server reuses the same Razorpay order)
  const payNow = async () => {
    setPaying(true);
    try {
      const { razorpay } = await orderApi.pay(order.id);
      const outcome = await payWithRazorpay(order.id, razorpay);
      showToast(outcome === 'paid' ? 'Payment successful! Thank you 🌸' : 'Payment not completed', outcome === 'paid' ? 'success' : 'info');
    } catch (err) {
      showToast(errorMessage(err, 'Payment could not start'), 'error');
    } finally {
      setPaying(false);
      load(true);
    }
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      <Stack.Screen options={{ title: order.orderNumber }} />

      <View style={{ alignItems: 'center', gap: 6 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ fontSize: 36 }}>{rejected ? '⚠️' : unpaid ? '💳' : '🌸'}</Txt>
        </View>
        <Txt variant="display" style={{ textAlign: 'center' }}>
          {rejected ? 'Payment not verified' : unpaid ? 'Payment not completed' : pending ? 'Order received!' : 'Order confirmed!'}
        </Txt>
        <Txt variant="muted" style={{ textAlign: 'center' }}>
          {unpaid ? 'Your order is saved. Pay now to confirm it.'
            : `Thank you, ${order.address.firstName}! ${rejected ? 'Please contact us about this order.' : 'Your order will be packed with care.'}`}
        </Txt>
      </View>

      {savedAt && (
        <Txt variant="small" color={colors.warning} style={{ textAlign: 'center' }}>
          📡 Offline: {savedLabel(savedAt)}. The status may have changed since.
        </Txt>
      )}

      {unpaid && order.paymentMethod === 'razorpay' && (
        <Button title={`Pay ${money(order.total)} now`} variant="accent" size="lg" loading={paying} onPress={payNow} />
      )}

      {pending && (
        <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warningSoft }}>
          <Txt variant="label" color={colors.warning}>⏳ Payment pending verification</Txt>
          <Txt variant="muted">We'll confirm your Google Pay transfer (UTR {order.transactionId}) and ship once it's approved. Pull down to refresh.</Txt>
        </Card>
      )}
      {rejected && order.rejectionNote && (
        <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft }}>
          <Txt variant="label" color={colors.danger}>Reason</Txt>
          <Txt variant="muted">{order.rejectionNote}</Txt>
        </Card>
      )}

      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Txt variant="small">Order number</Txt>
            <Txt variant="heading" color={colors.primaryText}>{order.orderNumber}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Badge label={order.status.replace(/_/g, ' ')} tone={orderStatusTone(order.status)} />
            <Badge label={paymentStatusLabel(order.paymentStatus)} tone={paymentStatusTone(order.paymentStatus)} />
          </View>
        </View>
        <Txt variant="small">Placed {formatDate(order.createdAt)}{!pending && !rejected && !unpaid ? ` · expected by ${formatDate(eta)}` : ''}</Txt>
      </Card>

      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Items</Txt>
        {order.items.map(item => (
          <View key={item.cactusId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <CactusImage url={item.thumbnailUrl} style={{ width: 48, height: 48, borderRadius: radius.sm }} emojiSize={20} />
            <View style={{ flex: 1 }}>
              <Txt variant="label" numberOfLines={1}>{item.name}</Txt>
              <Txt variant="small">Qty {item.quantity} × {money(item.unitPrice)}</Txt>
            </View>
            <Txt variant="label">{money(item.unitPrice * item.quantity)}</Txt>
          </View>
        ))}
        <Divider />
        <Row label="Subtotal" value={money(order.subtotal)} />
        <Row label="Shipping" value={order.shipping === 0 ? 'FREE' : money(order.shipping)} />
        {order.tax > 0 && <Row label="Tax" value={money(order.tax)} />}
        <Divider />
        <Row label={pending || unpaid ? 'Total due' : 'Total'} value={money(order.total)} strong />
      </Card>

      <Card style={{ gap: 4 }}>
        <Txt variant="title">Deliver to</Txt>
        <Txt variant="muted">
          {order.address.firstName} {order.address.lastName}{'\n'}
          {order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}{'\n'}
          {order.address.city}, {order.address.state} {order.address.zip}
        </Txt>
        <Divider />
        <Txt variant="title">Payment</Txt>
        <Txt variant="muted">{PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod} · {paymentStatusLabel(order.paymentStatus)}</Txt>
      </Card>

      <Button title="Continue shopping" size="lg" onPress={() => router.dismissTo('/')} />
      <Button title="View my orders" variant="secondary" onPress={() => router.dismissTo({ pathname: '/profile', params: { tab: 'orders' } })} />
    </Screen>
  );
}
