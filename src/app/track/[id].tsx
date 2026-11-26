// Order tracking, only for the customer who placed the order (the server
// answers "not found" to anyone else): 6-stage timeline, the delivery date the
// nursery set, the delivery person's name and mobile, a WhatsApp help button,
// and care tips once delivered. Refreshes every few seconds while open.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { ApiError, errorMessage } from '@/api/client';
import { orderApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, EmptyState, Loading, Screen, Txt } from '@/components/ui';
import { orderStatusLabel, orderStatusTone } from '@/components/status';
import { usePolling } from '@/components/usePolling';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { careTipsFor } from '@/lib/careTips';
import { formatDateTime, formatDay, money } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { Tracking } from '@/lib/types';
import { CANCEL_RULE, NON_REFUNDABLE, cancelOrderFlow } from '@/lib/cancelOrder';

const STAGE_ICONS: Record<string, string> = {
  confirmed: '🧾', quality_check: '🔍', packed: '📦', out_for_delivery: '🚚', ready_for_pickup: '🏡', delivered: '🏠', care_tips: '🌱',
};

export default function TrackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { isLoggedIn, loading: authLoading } = useAuth();
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const last = useRef<Tracking | null>(null);

  const load = useCallback(async (live = false) => {
    try {
      const t = await orderApi.tracking(orderId);
      const prev = last.current;
      if (live && prev && (prev.status !== t.status || prev.estimatedDelivery !== t.estimatedDelivery || prev.deliveryPerson?.name !== t.deliveryPerson?.name)) {
        showToast(t.status !== prev.status ? `Order update: ${orderStatusLabel(t.status)}` : 'Your delivery details were updated', 'info');
      }
      last.current = t;
      setData(t);
      setError(null);
    } catch (err) {
      if (!live) setError(err instanceof ApiError && err.status === 404 ? 'We could not find this order in your account.' : errorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [orderId, showToast]);

  useEffect(() => { if (isLoggedIn) load(); }, [isLoggedIn, load]);
  usePolling(() => load(true), 8_000, isLoggedIn && data?.status !== 'delivered' && data?.status !== 'cancelled');

  if (authLoading) return <Loading />;
  if (!isLoggedIn) {
    return <Screen><EmptyState emoji="🔒" title="Log in to track your order" actionLabel="Log in"
      onAction={() => router.push({ pathname: '/login', params: { reason: 'Log in to track your order.' } })} /></Screen>;
  }
  if (error) return <Screen><EmptyState emoji="📦" title="Order not found" message={error} actionLabel="My orders" onAction={() => router.navigate({ pathname: '/profile', params: { tab: 'orders' } })} /></Screen>;
  if (!data) return <Loading />;

  const delivered = data.status === 'delivered';
  const cancelled = data.status === 'cancelled';
  const cancel = async () => {
    setCancelling(true);
    try {
      if (await cancelOrderFlow(data)) { showToast(`${data.orderNumber} cancelled`, 'info'); await load(); }
    } catch (err) {
      showToast(errorMessage(err, 'Could not cancel the order'), 'error');
    } finally {
      setCancelling(false);
    }
  };
  const categories = [...new Set(data.items.map(i => i.categoryName ?? 'default'))];

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      <Stack.Screen options={{ title: `Track ${data.orderNumber}` }} />

      <View style={styles.between}>
        <View style={{ flex: 1 }}>
          <Txt variant="heading" color={colors.heading}>{data.orderNumber}</Txt>
          <Txt variant="small">Placed {new Date(data.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {money(data.total)}</Txt>
        </View>
        <Badge label={orderStatusLabel(data.status)} tone={orderStatusTone(data.status)} />
      </View>

      {cancelled && (
        <Card style={{ backgroundColor: colors.cardAlt, gap: 4 }}>
          <Txt variant="label">✖ You cancelled this order{data.cancelledAt ? ` on ${new Date(data.cancelledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}. It will not be delivered.</Txt>
          <Txt variant="small">{NON_REFUNDABLE}</Txt>
        </Card>
      )}
      {!cancelled && data.paymentStatus === 'awaiting_payment' && (
        <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warningSoft, gap: space.sm }}>
          <Txt variant="label" color={colors.warning}>⏳ Not paid yet. Tracking starts once payment is done.</Txt>
          <Button title="Pay now" variant="accent" size="sm" onPress={() => router.push(`/order/${data.id}`)} />
        </Card>
      )}
      {!cancelled && data.paymentStatus === 'pending_verification' && (
        <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warningSoft }}>
          <Txt variant="label" color={colors.warning}>⏳ We're checking your Google Pay payment. The order is confirmed once it's verified.</Txt>
        </Card>
      )}
      {data.paymentStatus === 'rejected' && (
        <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft }}>
          <Txt variant="label" color={colors.danger}>We couldn't verify your payment{data.rejectionNote ? `: ${data.rejectionNote}` : '.'}</Txt>
        </Card>
      )}

      {/* Delivery date + delivery person */}
      <Card style={{ gap: space.sm }}>
        <Txt variant="small" style={styles.upper}>{delivered ? 'Delivered' : cancelled ? 'Order status' : 'Estimated delivery'}</Txt>
        {cancelled ? (
          <Txt variant="heading" color={colors.textMuted}>✖ Cancelled</Txt>
        ) : delivered ? (
          <Txt variant="heading" color={colors.primaryText}>🎉 {data.deliveredAt ? new Date(data.deliveredAt).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Delivered'}</Txt>
        ) : data.estimatedDelivery ? (
          <Txt variant="heading" color={colors.heading}>📅 {formatDay(data.estimatedDelivery)}</Txt>
        ) : (
          <Txt variant="muted">We'll confirm your delivery date soon.</Txt>
        )}
        {data.deliveryPerson && (
          <View style={[styles.person, { borderTopColor: colors.border }]}>
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}><Txt style={{ fontSize: 20 }}>🧑‍🌾</Txt></View>
            <View style={{ flex: 1 }}>
              <Txt variant="small">Your delivery partner</Txt>
              <Txt variant="label">{data.deliveryPerson.name}</Txt>
            </View>
            <Button title="📞 Call" variant="secondary" size="sm"
              onPress={() => Linking.openURL(`tel:${data.deliveryPerson!.phone.replace(/[^\d+]/g, '')}`)} />
          </View>
        )}
        {data.deliveryPerson && <Txt variant="small">{data.deliveryPerson.phone}</Txt>}
      </Card>

      {/* Timeline */}
      <Card>
        <Txt variant="title" style={{ marginBottom: space.md }}>Order status</Txt>
        {data.stages.map((s, i) => {
          const lastStage = i === data.stages.length - 1;
          return (
            <View key={s.key} style={styles.stageRow}>
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.dot, {
                  backgroundColor: s.done ? colors.primary : colors.card,
                  borderColor: s.done ? colors.primary : colors.border,
                }, s.current && { borderColor: colors.accent, borderWidth: 3 }]}>
                  <Txt style={{ fontSize: s.done && !s.current ? 15 : 17, opacity: s.done ? 1 : 0.45 }} color={colors.onPrimary}>
                    {s.done && !s.current ? '✓' : STAGE_ICONS[s.key]}
                  </Txt>
                </View>
                {!lastStage && <View style={[styles.stem, { backgroundColor: data.stages[i + 1].done ? colors.primary : colors.border }]} />}
              </View>
              <View style={{ flex: 1, paddingBottom: lastStage ? 0 : space.lg }}>
                <Txt variant="label" color={s.done ? colors.text : colors.textFaint}>
                  {s.label}{s.current ? '  · NOW' : ''}
                </Txt>
                <Txt variant="small" color={s.done ? colors.textMuted : colors.textFaint}>
                  {s.key === 'out_for_delivery' && s.done && data.deliveryPerson ? `On the way with ${data.deliveryPerson.name}.` : s.hint}
                </Txt>
                {s.at ? <Txt variant="small">{formatDateTime(s.at)}</Txt> : null}
              </View>
            </View>
          );
        })}
      </Card>

      {/* Cancel */}
      {data.cancellable && (
        <Card style={{ gap: space.sm }}>
          <Txt variant="title">Changed your mind?</Txt>
          <Txt variant="small">{CANCEL_RULE} {NON_REFUNDABLE}</Txt>
          <Button title="Cancel order" variant="secondary" loading={cancelling} onPress={cancel} />
        </Card>
      )}

      {/* WhatsApp help */}
      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Need help with this order?</Txt>
        <Txt variant="small">Chat with Pushpayan Nursery. Your order ID {data.orderNumber} is filled in for you.</Txt>
        {data.whatsappUrl ? (
          <Button title="💬 Chat on WhatsApp" variant="accent" size="lg"
            onPress={() => Linking.openURL(data.whatsappUrl!).catch(() => showToast('Could not open WhatsApp', 'error'))} />
        ) : (
          <Txt variant="small">WhatsApp support isn't set up yet.</Txt>
        )}
      </Card>

      {/* Items */}
      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Items</Txt>
        {data.items.map(item => (
          <View key={item.cactusId} style={styles.itemRow}>
            <CactusImage url={item.thumbnailUrl} category={item.categoryName ?? undefined} style={styles.thumb} emojiSize={20} />
            <View style={{ flex: 1 }}>
              <Txt variant="label" numberOfLines={1}>{item.name}</Txt>
              <Txt variant="small">Qty {item.quantity}</Txt>
            </View>
            <Txt variant="label">{money(item.unitPrice * item.quantity)}</Txt>
          </View>
        ))}
      </Card>

      {/* Stage 6: care tips */}
      <Card style={{ gap: space.md }}>
        <Txt variant="title">🌱 Plant care tips</Txt>
        {!delivered ? (
          <Txt variant="muted">Your care guide unlocks here when your order is delivered.</Txt>
        ) : categories.map(cat => (
          <View key={cat} style={[styles.tipBox, { backgroundColor: colors.productCard }]}>
            <Txt variant="small" bold color={colors.primaryText} style={styles.upper}>{cat === 'default' ? 'General care' : cat}</Txt>
            {careTipsFor(cat === 'default' ? null : cat).map(t => (
              <View key={t.title} style={{ flexDirection: 'row', gap: space.sm }}>
                <Txt style={{ fontSize: 18 }}>{t.icon}</Txt>
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{t.title}</Txt>
                  <Txt variant="small">{t.detail}</Txt>
                </View>
              </View>
            ))}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  between:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  upper:    { textTransform: 'uppercase', letterSpacing: 1 },
  person:   { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, paddingTop: space.sm, marginTop: space.xs },
  avatar:   { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stageRow: { flexDirection: 'row', gap: space.md },
  dot:      { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stem:     { width: 2, flex: 1, minHeight: 18 },
  itemRow:  { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb:    { width: 46, height: 46, borderRadius: radius.sm },
  tipBox:   { padding: space.md, borderRadius: radius.md, gap: space.sm },
});
