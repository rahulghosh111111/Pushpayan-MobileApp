// Order confirmation, loaded from the server so it also works later from My Orders.
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { orderApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, Divider, ErrorState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/context/ThemeContext';
import { PAYMENT_LABELS, formatDate, money } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { OrderDetail } from '@/lib/types';
import { orderStatusTone, paymentStatusLabel, paymentStatusTone } from '@/components/status';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [order, setOrder]       = useState<OrderDetail | null>(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]       = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try { setOrder(await orderApi.get(Number(id))); }
    catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Loading />;
  if (error || !order) return <Screen><ErrorState message={error ?? 'Order not found'} onRetry={() => load()} /></Screen>;

  const pending  = order.paymentStatus === 'pending_verification';
  const rejected = order.paymentStatus === 'rejected';
  const eta = new Date(new Date(order.createdAt).getTime() + 5 * 86_400_000).toISOString();

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} colors={[colors.primary]} />}>
      <Stack.Screen options={{ title: order.orderNumber }} />

      <View style={{ alignItems: 'center', gap: 6 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ fontSize: 36 }}>{rejected ? '⚠️' : '🌵'}</Txt>
        </View>
        <Txt variant="display" style={{ textAlign: 'center' }}>{rejected ? 'Payment not verified' : pending ? 'Order received!' : 'Order confirmed!'}</Txt>
        <Txt variant="muted" style={{ textAlign: 'center' }}>
          Thank you, {order.address.firstName}! {rejected ? 'Please contact us about this order.' : 'Your cacti will be packed with care.'}
        </Txt>
      </View>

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
            <Txt variant="heading" color={colors.primary}>{order.orderNumber}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Badge label={order.status.replace(/_/g, ' ')} tone={orderStatusTone(order.status)} />
            <Badge label={paymentStatusLabel(order.paymentStatus)} tone={paymentStatusTone(order.paymentStatus)} />
          </View>
        </View>
        <Txt variant="small">Placed {formatDate(order.createdAt)}{!pending && !rejected ? ` · expected by ${formatDate(eta)}` : ''}</Txt>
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
        <Row label="Tax" value={money(order.tax)} />
        <Divider />
        <Row label={pending ? 'Total due' : 'Total'} value={money(order.total)} strong />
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
        <Txt variant="muted">{PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</Txt>
      </Card>

      <Button title="Continue shopping" size="lg" onPress={() => router.dismissTo('/')} />
      <Button title="View my orders" variant="secondary" onPress={() => router.dismissTo({ pathname: '/profile', params: { tab: 'orders' } })} />
    </Screen>
  );
}
