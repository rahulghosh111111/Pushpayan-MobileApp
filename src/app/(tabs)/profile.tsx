// Profile: account, My Bids, My Orders, appearance and logout.
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { authApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { useNow } from '@/components/hooks';
import { bidStatus, orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from '@/components/status';
import { ServerSettings } from '@/components/ServerSettings';
import { Badge, Button, Card, EmptyState, Loading, Screen, Segmented, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useOnReconnect } from '@/context/ConnectionContext';
import { useTheme, type ThemePreference } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { confirmAsync } from '@/lib/dialogs';
import { PAYMENT_LABELS, formatDate, formatDay, initials, money, timeLeft } from '@/lib/format';
import { cancelOrderFlow } from '@/lib/cancelOrder';
import { loadWithOfflineCopy, savedLabel, userKey } from '@/lib/offlineCache';
import { radius, space } from '@/lib/theme';
import type { MyBid, MyOrder } from '@/lib/types';

type Tab = 'bids' | 'orders';

export default function ProfileScreen() {
  const params = useLocalSearchParams<{ tab?: string; section?: string }>();
  const serverFirst = params.section === 'server';   // opened from the offline banner
  const { colors, preference, setPreference } = useTheme();
  const { user, isLoggedIn, isAdmin, loading: authLoading, logout } = useAuth();
  const { showToast } = useToast();
  const now = useNow(30_000);

  const [tab, setTab]         = useState<Tab>(params.tab === 'orders' ? 'orders' : 'bids');
  const [bids, setBids]       = useState<MyBid[]>([]);
  const [orders, setOrders]   = useState<MyOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);   // showing the offline copy
  const [cancelling, setCancelling] = useState<number | null>(null);

  const cancelOrder = async (order: MyOrder) => {
    setCancelling(order.id);
    try {
      if (await cancelOrderFlow(order)) {
        showToast(`${order.orderNumber} cancelled`, 'info');
        setOrders(prev => prev.map(o => (o.id === order.id
          ? { ...o, status: 'cancelled', orderStatus: 'cancelled', cancellable: false, paymentStatus: o.paymentStatus === 'awaiting_payment' ? 'cancelled' : o.paymentStatus }
          : o)));
      }
    } catch (err) {
      showToast(errorMessage(err, 'Could not cancel the order'), 'error');
    } finally {
      setCancelling(null);
    }
  };

  useEffect(() => { if (params.tab === 'orders' || params.tab === 'bids') setTab(params.tab); }, [params.tab]);

  const userId = user?.id ?? null;
  const load = useCallback(async (refresh = false) => {
    if (!userId) return;
    refresh ? setRefreshing(true) : setLoading(true);
    try {
      const [b, o] = await Promise.all([
        loadWithOfflineCopy(userKey(userId, 'bids'), () => authApi.myBids()),
        loadWithOfflineCopy(userKey(userId, 'orders'), () => authApi.myOrders()),
      ]);
      setBids(b.data);
      setOrders(o.data);
      setSavedAt(b.fromCache || o.fromCache ? (o.savedAt ?? b.savedAt) : null);
    } catch (err) {
      showToast(errorMessage(err, 'Could not load your activity'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, showToast]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useOnReconnect(() => load());

  const appearance = (
    <Card style={{ gap: space.sm }}>
      <Txt variant="title">Appearance</Txt>
      <Segmented<ThemePreference>
        // Same icons as the website's switch: day = flower, night = fruit
        options={[{ value: 'system', label: 'System' }, { value: 'light', label: '🌸 Light' }, { value: 'dark', label: '🥭 Dark' }]}
        value={preference} onChange={setPreference} />
    </Card>
  );

  if (authLoading) return <Loading />;
  if (!isLoggedIn || !user) {
    return (
      <Screen>
        {serverFirst && <ServerSettings />}
        <EmptyState emoji="👤" title="Welcome to Pushpayan" message="Log in to track your bids and orders."
          actionLabel="Log in" onAction={() => router.push('/login')}
          secondaryLabel="Create an account" onSecondary={() => router.push({ pathname: '/login', params: { mode: 'register' } })} />
        {appearance}
        {!serverFirst && <ServerSettings />}
      </Screen>
    );
  }

  const doLogout = async () => {
    if (!(await confirmAsync('Log out?', 'You can log back in any time.', 'Log out'))) return;
    await logout();
    showToast('Logged out', 'info');
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      {serverFirst && <ServerSettings />}
      {savedAt && <Txt variant="small" color={colors.warning}>📡 Offline: {savedLabel(savedAt)}. Statuses may have changed since.</Txt>}
      <Card style={styles.userCard}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Txt variant="title" color={colors.onPrimary}>{initials(user.username)}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="title">{user.username}</Txt>
          <Txt variant="muted" numberOfLines={1}>{user.email}</Txt>
        </View>
        {isAdmin && <Badge label="Admin" tone="gold" />}
      </Card>

      <Segmented<Tab>
        options={[{ value: 'bids', label: `My Bids (${bids.length})` }, { value: 'orders', label: `My Orders (${orders.length})` }]}
        value={tab} onChange={setTab} />

      {loading && bids.length === 0 && orders.length === 0 ? <Loading /> : tab === 'bids' ? (
        bids.length === 0
          ? <EmptyState emoji="🔨" title="No bids yet" message="Find a live auction and place your first bid." actionLabel="Browse auctions" onAction={() => router.navigate('/auctions')} />
          : bids.map(bid => {
              const s = bidStatus[bid.status] ?? { label: bid.status, tone: 'neutral' as const };
              const t = timeLeft(bid.endsAt, now);
              return (
                <Card key={bid.id} onPress={() => router.push(`/cactus/${bid.cactusId}`)} style={styles.rowCard}>
                  <CactusImage url={bid.thumbnailUrl} style={styles.thumb} emojiSize={22} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="label" numberOfLines={1}>{bid.cactusName}</Txt>
                    <Txt variant="small">Your bid {money(bid.myAmount)} · current {money(bid.currentPrice)}</Txt>
                    <Txt variant="small">{bid.isActive && !t.expired ? `Ends in ${t.label}` : `Ended ${formatDate(bid.endsAt)}`}</Txt>
                  </View>
                  <Badge label={s.label} tone={s.tone} />
                </Card>
              );
            })
      ) : (
        orders.length === 0
          ? <EmptyState emoji="📦" title="No orders yet" message="Your purchases will show up here." actionLabel="Start shopping" onAction={() => router.navigate('/')} />
          : orders.map(order => (
              <Card key={order.id} onPress={() => router.push(`/order/${order.id}`)} style={{ gap: space.sm }}>
                <View style={styles.between}>
                  <View>
                    <Txt variant="title">{order.orderNumber}</Txt>
                    <Txt variant="small">{formatDate(order.createdAt)} · {PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</Txt>
                  </View>
                  <Txt variant="title" bold>{money(order.total)}</Txt>
                </View>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Badge label={orderStatusLabel(order.orderStatus)} tone={orderStatusTone(order.orderStatus)} />
                  {order.orderStatus !== 'cancelled' && <Badge label={paymentStatusLabel(order.paymentStatus)} tone={paymentStatusTone(order.paymentStatus)} />}
                </View>
                {order.paymentStatus === 'awaiting_payment' && order.orderStatus !== 'cancelled' && (
                  <Txt variant="small" color={colors.warning}>💳 Not paid yet · tap to pay now</Txt>
                )}
                {order.paymentStatus === 'pending_verification' && order.orderStatus !== 'cancelled' && (
                  <Txt variant="small" color={colors.warning}>⏳ Verifying your payment · UTR {order.transactionId}</Txt>
                )}
                {order.paymentStatus === 'rejected' && order.rejectionNote && (
                  <Txt variant="small" color={colors.danger}>Payment rejected: {order.rejectionNote}</Txt>
                )}
                <Txt variant="small" numberOfLines={2}>
                  {order.items.map(i => `${i.name} × ${i.quantity}`).join(', ')}
                </Txt>
                {order.estimatedDelivery && order.orderStatus !== 'delivered' && (
                  <Txt variant="small" color={colors.primaryText}>📅 Arrives {formatDay(order.estimatedDelivery, false)}</Txt>
                )}
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button title="📍 Track order" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => router.push(`/track/${order.id}`)} />
                  {order.cancellable && (
                    <Button title="✖ Cancel" variant="ghost" size="sm" loading={cancelling === order.id} onPress={() => cancelOrder(order)} />
                  )}
                </View>
                {order.cancellable && <Txt variant="small">Products are non-refundable.</Txt>}
              </Card>
            ))
      )}

      {appearance}
      {!serverFirst && <ServerSettings />}
      <Button title="Log out" variant="secondary" onPress={doLogout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  userCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar:   { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  rowCard:  { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb:    { width: 56, height: 56, borderRadius: radius.sm },
  between:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
});
