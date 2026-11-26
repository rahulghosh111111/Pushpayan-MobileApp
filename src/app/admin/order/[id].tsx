// Admin: one order. Change its stage, the estimated delivery date and the
// delivery person. The customer's tracking screen shows changes straight away.
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { adminApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, Chip, EmptyState, Input, Loading, Screen, Txt } from '@/components/ui';
import { ADMIN_STAGES, orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from '@/components/status';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { confirmAsync } from '@/lib/dialogs';
import { formatDateTime, formatDay, isoDay, money } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { AdminOrder, DeliveryPerson } from '@/lib/types';

const QUICK_DATES = [{ label: 'Today', add: 0 }, { label: 'Tomorrow', add: 1 }, { label: '+2 days', add: 2 }, { label: '+3 days', add: 3 }];

export default function AdminOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { isAdmin } = useAuth();
  const [order, setOrder] = useState<AdminOrder | null | undefined>(undefined);
  const [people, setPeople] = useState<DeliveryPerson[]>([]);
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, p] = await Promise.all([adminApi.order(orderId), adminApi.people()]);
      setOrder(o);
      setPeople(p);
      setDate(o?.estimatedDelivery ?? '');
    } catch (err) {
      showToast(errorMessage(err, 'Could not load the order'), 'error');
      setOrder(null);
    }
  }, [orderId, showToast]);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const save = async (changes: Parameters<typeof adminApi.updateOrder>[1], what: string) => {
    setSaving(what);
    try {
      const updated = await adminApi.updateOrder(orderId, changes);
      setOrder(updated);
      setDate(updated.estimatedDelivery ?? '');
      showToast(`${updated.orderNumber}: ${what} saved`);
    } catch (err) {
      showToast(errorMessage(err, 'Could not save'), 'error');
    } finally {
      setSaving(null);
    }
  };

  if (!isAdmin) return <Screen><EmptyState emoji="🔒" title="Admins only" /></Screen>;
  if (order === undefined) return <Loading />;
  if (!order) return <Screen><EmptyState emoji="📦" title="Order not found" actionLabel="Back" onAction={() => router.back()} /></Screen>;

  const paid = order.paymentStatus === 'paid';
  if (order.status === 'cancelled') {
    return (
      <Screen>
        <Stack.Screen options={{ title: order.orderNumber }} />
        <Card style={{ gap: space.sm }}>
          <Txt variant="heading">{order.firstName} {order.lastName}</Txt>
          <Badge label="Cancelled" tone="neutral" />
          <Txt variant="muted">✖ The customer cancelled this order. Do not pack or deliver it.{paid ? ' It was paid; products are non-refundable.' : ''}</Txt>
          {order.items.map(i => <Txt key={i.cactusId} variant="small">• {i.name} × {i.quantity}</Txt>)}
          <Txt variant="label" color={colors.accentText}>{money(order.total)}</Txt>
        </Card>
      </Screen>
    );
  }
  const setStage = async (value: string) => {
    if (value === order.status) return;
    if (value === 'delivered' && !(await confirmAsync('Mark as delivered?', `${order.orderNumber} for ${order.firstName} ${order.lastName}`, 'Delivered'))) return;
    save({ status: value }, 'stage');
  };
  const dateOk = date === '' || /^\d{4}-\d{2}-\d{2}$/.test(date);

  return (
    <Screen>
      <Stack.Screen options={{ title: order.orderNumber }} />

      <Card style={{ gap: space.sm }}>
        <View style={styles.between}>
          <View style={{ flex: 1 }}>
            <Txt variant="heading">{order.firstName} {order.lastName}</Txt>
            <Txt variant="small">{formatDateTime(order.createdAt)} · {order.username}</Txt>
          </View>
          <Txt variant="heading" color={colors.accentText}>{money(order.total)}</Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Badge label={orderStatusLabel(order.status)} tone={orderStatusTone(order.status)} />
          <Badge label={paymentStatusLabel(order.paymentStatus)} tone={paymentStatusTone(order.paymentStatus)} />
          {order.distanceKm != null && <Badge label={`${order.distanceKm} km away`} tone="neutral" />}
        </View>
        <Txt variant="muted">{order.line1}{order.line2 ? `, ${order.line2}` : ''}{'\n'}{order.city}, {order.state} {order.zip}</Txt>
        <Txt variant="small">{order.email}{order.phone ? ` · ${order.phone}` : ''}</Txt>
        {order.phone && <Button title="📞 Call customer" variant="secondary" size="sm" onPress={() => Linking.openURL(`tel:${order.phone!.replace(/[^\d+]/g, '')}`)} />}
        <Txt variant="small">{order.paymentMethod === 'googlepay' ? `Google Pay / UPI${order.transactionId ? ` · UTR ${order.transactionId}` : ''}` : 'Razorpay'}</Txt>
      </Card>

      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Items</Txt>
        {order.items.map(i => (
          <View key={i.cactusId} style={styles.itemRow}>
            <CactusImage url={i.thumbnailUrl} category={i.categoryName ?? undefined} style={styles.thumb} emojiSize={18} />
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>{i.name} × {i.quantity}</Txt>
            <Txt variant="label">{money(i.unitPrice * i.quantity)}</Txt>
          </View>
        ))}
      </Card>

      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Stage</Txt>
        {!paid && <Txt variant="small" color={colors.warning}>Waiting for payment: the stage can change once it's paid.</Txt>}
        <View style={styles.chips}>
          {ADMIN_STAGES.map(s => (
            <Chip key={s.value} label={s.label} selected={order.status === s.value} onPress={paid && !saving ? () => setStage(s.value) : undefined} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Estimated delivery date</Txt>
        <Txt variant="small">{order.estimatedDelivery ? `Now: ${formatDay(order.estimatedDelivery)}` : 'Not set yet'}</Txt>
        <View style={styles.chips}>
          {QUICK_DATES.map(q => <Chip key={q.label} label={q.label} selected={date === isoDay(q.add)} onPress={() => setDate(isoDay(q.add))} />)}
        </View>
        <Input label="Date (YYYY-MM-DD)" value={date} onChangeText={v => setDate(v.trim())} placeholder="2026-12-07"
          error={dateOk ? undefined : 'Use the form 2026-12-07'} autoCapitalize="none" />
        <View style={styles.row}>
          <Button title="Save date" style={{ flex: 2 }} loading={saving === 'delivery date'} disabled={!dateOk || date === (order.estimatedDelivery ?? '') || !!saving}
            onPress={() => save({ estimatedDelivery: date || null }, 'delivery date')} />
          {order.estimatedDelivery && <Button title="Clear" variant="secondary" style={{ flex: 1 }} disabled={!!saving}
            onPress={() => save({ estimatedDelivery: null }, 'delivery date')} />}
        </View>
        <Txt variant="small">The customer sees the change straight away.</Txt>
      </Card>

      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Delivery person</Txt>
        {people.length === 0 ? (
          <Txt variant="small">No delivery staff yet.</Txt>
        ) : (
          <View style={styles.chips}>
            <Chip label="Not assigned" selected={!order.deliveryPerson} onPress={saving ? undefined : () => order.deliveryPerson && save({ deliveryPersonId: null }, 'removal')} />
            {people.map(p => (
              <Chip key={p.id} label={`${p.name} · ${p.phone}`} selected={order.deliveryPerson?.id === p.id}
                onPress={saving || order.deliveryPerson?.id === p.id ? undefined : () => save({ deliveryPersonId: p.id }, 'delivery person')} />
            ))}
          </View>
        )}
        <Button title="Manage delivery staff" variant="ghost" size="sm" onPress={() => router.push('/admin/delivery-staff')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb:   { width: 40, height: 40, borderRadius: radius.sm },
  chips:   { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row:     { flexDirection: 'row', gap: space.sm },
});
