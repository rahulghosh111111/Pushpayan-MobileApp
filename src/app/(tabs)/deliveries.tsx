// Delivery staff: orders assigned to me, with the customer's address and
// mobile, the products, and "Mark as Delivered". The customer's tracking page
// and the admin dashboard update straight away. Refreshes every few seconds.
import { useCallback, useState } from 'react';
import { Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { errorMessage } from '@/api/client';
import { deliveryApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, EmptyState, Loading, Screen, Txt } from '@/components/ui';
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from '@/components/status';
import { usePolling } from '@/components/usePolling';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { confirmAsync } from '@/lib/dialogs';
import { formatDay, isoDay, money } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { DeliveryList, DeliveryOrder } from '@/lib/types';

export default function DeliveriesScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { isLoggedIn, isDelivery, loading: authLoading, refreshUser } = useAuth();
  const [data, setData] = useState<DeliveryList | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async (quiet = false) => {
    if (!isDelivery) return;
    try { setData(await deliveryApi.myOrders()); }
    catch (err) { if (!quiet) showToast(errorMessage(err, 'Could not load your deliveries'), 'error'); }
    finally { setRefreshing(false); }
  }, [isDelivery, showToast]);

  useFocusEffect(useCallback(() => { if (isDelivery) load(); else if (isLoggedIn) refreshUser(); }, [isDelivery, isLoggedIn, load, refreshUser]));
  usePolling(() => load(true), 10_000, isDelivery);

  const markDelivered = async (o: DeliveryOrder) => {
    if (!(await confirmAsync('Mark as delivered?', `${o.orderNumber} for ${o.customerName}`, 'Delivered'))) return;
    setBusy(o.id);
    try {
      await deliveryApi.delivered(o.id);
      showToast(`✅ ${o.orderNumber} marked as delivered`);
      await load();
    } catch (err) {
      showToast(errorMessage(err, 'Could not update the order'), 'error');
    } finally {
      setBusy(null);
    }
  };

  if (authLoading) return <Loading />;
  if (!isLoggedIn || !isDelivery) {
    return (
      <Screen>
        <EmptyState emoji="🚚" title="Delivery staff only"
          message={isLoggedIn ? 'This account is not on the delivery staff list. Ask the nursery to add your email.' : 'Log in with the email the nursery added for you.'}
          actionLabel={isLoggedIn ? 'Check again' : 'Log in'}
          onAction={() => (isLoggedIn ? refreshUser() : router.push('/login'))} />
      </Screen>
    );
  }
  if (!data) return <Loading label="Loading your deliveries…" />;

  const today = isoDay();
  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      <Txt variant="muted">Hi {data.person.name} 👋 · {data.active.length} to deliver</Txt>

      {data.active.length === 0 && (
        <Card><Txt variant="muted">🌿 No deliveries right now. New orders appear here as soon as the nursery assigns them to you.</Txt></Card>
      )}

      {data.active.map(o => {
        const due = o.estimatedDelivery;
        const late = !!due && due < today;
        const isToday = due === today;
        return (
          <Card key={o.id} style={{ gap: space.sm }}>
            <View style={styles.between}>
              <Txt variant="title">{o.orderNumber}</Txt>
              <Badge label={orderStatusLabel(o.status)} tone={orderStatusTone(o.status)} />
            </View>
            <Txt variant="label" color={late ? colors.danger : isToday ? colors.accentText : colors.textMuted}>
              📅 {due ? `${isToday ? 'Today · ' : late ? 'Overdue · ' : ''}${formatDay(due)}` : 'No date set'}
            </Txt>

            <View style={[styles.box, { backgroundColor: colors.cardAlt }]}>
              <Txt variant="label">{o.customerName}</Txt>
              <Txt variant="muted">{o.line1}{o.line2 ? `, ${o.line2}` : ''}{'\n'}{o.city}, {o.state} {o.zip}</Txt>
              {o.distanceKm != null && <Txt variant="small">~{o.distanceKm} km from the nursery</Txt>}
              <View style={styles.row}>
                {o.customerPhone && (
                  <Button title="📞 Call" variant="secondary" size="sm" style={{ flex: 1 }}
                    onPress={() => Linking.openURL(`tel:${o.customerPhone!.replace(/[^\d+]/g, '')}`)} />
                )}
                <Button title="🗺️ Maps" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => Linking.openURL(o.mapsUrl)} />
              </View>
            </View>

            {o.items.map(i => (
              <View key={i.cactusId} style={styles.itemRow}>
                <CactusImage url={i.thumbnailUrl} category={i.categoryName ?? undefined} style={styles.thumb} emojiSize={18} />
                <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>{i.name}</Txt>
                <Txt variant="label">× {i.quantity}</Txt>
              </View>
            ))}
            <View style={styles.between}>
              <Txt variant="small">Order total {money(o.total)}</Txt>
              <Badge label={paymentStatusLabel(o.paymentStatus)} tone={paymentStatusTone(o.paymentStatus)} />
            </View>

            <Button title="✅ Mark as Delivered" size="lg" loading={busy === o.id} disabled={busy !== null || o.paymentStatus !== 'paid'}
              onPress={() => markDelivered(o)} />
            {o.paymentStatus !== 'paid' && <Txt variant="small" color={colors.warning}>Not paid yet. Please call the nursery before delivering.</Txt>}
          </Card>
        );
      })}

      {data.delivered.length > 0 && (
        <>
          <Txt variant="heading">Recently delivered</Txt>
          <Card style={{ gap: space.sm }}>
            {data.delivered.map(o => (
              <View key={o.id} style={styles.between}>
                <Txt variant="label">{o.orderNumber}</Txt>
                <Txt variant="small" style={{ flex: 1 }} numberOfLines={1}>  {o.customerName} · {o.city}</Txt>
                <Txt variant="small" color={colors.primaryText}>✓ {o.deliveredAt ? new Date(o.deliveredAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}</Txt>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  box:     { padding: space.md, borderRadius: radius.md, gap: 4 },
  row:     { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb:   { width: 40, height: 40, borderRadius: radius.sm },
});
