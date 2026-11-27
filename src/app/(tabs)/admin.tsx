// Admin dashboard: orders (with counts, refreshed every few seconds and a
// toast for new orders), stats, Google Pay payment verification, inventory
// with In Stock / Out of Stock, and a link to the delivery staff list.
// The backend checks the admin role on every request; this screen just hides
// itself from everyone else.
import { useCallback, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { errorMessage } from '@/api/client';
import { adminApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, Chip, EmptyState, Input, Loading, Screen, Txt } from '@/components/ui';
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from '@/components/status';
import { usePolling } from '@/components/usePolling';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { confirmAsync } from '@/lib/dialogs';
import { formatDateTime, formatDay, money } from '@/lib/format';
import { fonts, radius, space } from '@/lib/theme';
import type { AdminOrdersPage, AdminStats, AuditEntry, CactusListItem, OrderView, PendingOrder } from '@/lib/types';

const VIEWS: { key: OrderView; label: string }[] = [
  { key: 'today', label: 'Today' }, { key: 'verify', label: 'Check payment' }, { key: 'to_ship', label: 'To deliver' },
  { key: 'delivered', label: 'Delivered' }, { key: 'unpaid', label: 'Not paid' }, { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
];

export default function AdminScreen() {
  const { colors } = useTheme();
  const { isAdmin, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [stats, setStats]       = useState<AdminStats | null>(null);
  const [pending, setPending]   = useState<PendingOrder[]>([]);
  const [cacti, setCacti]       = useState<CactusListItem[]>([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]     = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);
  const [audit, setAudit]       = useState<Record<number, AuditEntry[]>>({});
  const [notes, setNotes]       = useState<Record<number, string>>({});
  const [acting, setActing]     = useState<number | null>(null);
  // Orders
  const [view, setView]         = useState<OrderView>('today');
  const [orders, setOrders]     = useState<AdminOrdersPage | null>(null);
  const newest                  = useRef<number | null>(null);
  const viewRef                 = useRef<OrderView>('today');
  // Stock alerts ("Notify me" counts per product)
  const [alerts, setAlerts]     = useState<Record<string, number>>({});
  const [stockBusy, setStockBusy] = useState<number | null>(null);

  const loadOrders = useCallback(async (announce = false, which: OrderView = viewRef.current) => {
    try {
      const page = await adminApi.orders(which);
      setOrders(page);
      const all = await adminApi.orders('all');
      const top = all.orders[0];
      if (announce && top && newest.current != null && top.id > newest.current) showToast(`🛎️ New order ${top.orderNumber}: ${money(top.total)}`, 'info');
      newest.current = Math.max(newest.current ?? 0, top?.id ?? 0);
    } catch { /* the toast for load() covers errors */ }
  }, [showToast]);

  const load = useCallback(async (refresh = false) => {
    if (!isAdmin) return;
    refresh ? setRefreshing(true) : setLoading(true);
    const [s, p, inv, al] = await Promise.allSettled([adminApi.stats(), adminApi.pendingPayments(), adminApi.inventory(), adminApi.stockAlerts()]);
    if (s.status === 'fulfilled') setStats(s.value);
    if (p.status === 'fulfilled') setPending(p.value);
    if (inv.status === 'fulfilled') setCacti(inv.value.items);
    if (al.status === 'fulfilled') setAlerts(al.value);
    loadOrders();
    const failed = [s, p, inv].find(r => r.status === 'rejected');
    if (failed && failed.status === 'rejected') showToast(errorMessage(failed.reason, 'Some data failed to load'), 'error');
    setLoading(false);
    setRefreshing(false);
  }, [isAdmin, showToast, loadOrders]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  // New orders and status changes show up every 15 seconds while this tab is open
  usePolling(() => { loadOrders(true); adminApi.pendingPayments().then(setPending).catch(() => {}); }, 15_000, isAdmin);

  if (authLoading) return <Loading />;
  if (!isAdmin) {
    return <Screen><EmptyState emoji="🔒" title="Admins only" message="Log in with an admin account to manage the store." actionLabel="Back to home" onAction={() => router.navigate('/')} /></Screen>;
  }
  if (loading && !stats) return <Loading label="Loading dashboard…" />;

  const toggleOrder = async (orderId: number) => {
    if (expanded === orderId) { setExpanded(null); return; }
    setExpanded(orderId);
    adminApi.audit(orderId).then(a => setAudit(prev => ({ ...prev, [orderId]: a }))).catch(() => {});
  };

  const verify = async (order: PendingOrder, action: 'approved' | 'rejected') => {
    const note = notes[order.id]?.trim();
    if (action === 'rejected' && !note) {
      setExpanded(order.id);
      showToast('Enter a reason before rejecting', 'error');
      return;
    }
    const ok = await confirmAsync(
      action === 'approved' ? 'Approve payment?' : 'Reject payment?',
      `Order #${order.id} · ${money(order.total)} · UTR ${order.transactionId ?? 'none'}`,
      action === 'approved' ? 'Approve' : 'Reject', action === 'rejected');
    if (!ok) return;
    setActing(order.id);
    try {
      await adminApi.verify(order.id, action, note);
      showToast(action === 'approved' ? `✅ Order #${order.id} approved` : `Order #${order.id} rejected`, action === 'approved' ? 'success' : 'info');
      setPending(prev => prev.filter(o => o.id !== order.id));
      adminApi.stats().then(setStats).catch(() => {});
    } catch (err) {
      showToast(errorMessage(err, 'Action failed'), 'error');
    } finally {
      setActing(null);
    }
  };

  const remove = async (c: CactusListItem) => {
    if (!(await confirmAsync(`Delete "${c.name}"?`, 'This also removes its photos, auction and bids. It cannot be undone.', 'Delete', true))) return;
    try {
      await adminApi.deleteCactus(c.id);
      setCacti(prev => prev.filter(x => x.id !== c.id));
      showToast(`"${c.name}" deleted`, 'info');
      adminApi.stats().then(setStats).catch(() => {});
    } catch (err) {
      showToast(errorMessage(err, 'Delete failed'), 'error');
    }
  };

  const toggleStock = async (c: CactusListItem) => {
    const next = c.inStock === false;
    setStockBusy(c.id);
    try {
      const r = await adminApi.setStock(c.id, next);
      setCacti(prev => prev.map(x => (x.id === c.id ? { ...x, inStock: next } : x)));
      const waiting = alerts[c.id] ?? 0;
      if (!next) showToast(`${c.name} marked Out of Stock`, 'info');
      else if (r.notified) showToast(`${c.name} is back. Emailed ${r.notified} waiting customer${r.notified === 1 ? '' : 's'} 🔔`);
      else if (waiting && !r.emailReady) showToast(`${c.name} is in stock, but email isn't set up, so ${waiting} waiting customer(s) were not emailed.`, 'error');
      else showToast(`${c.name} is In Stock`);
      adminApi.stockAlerts().then(setAlerts).catch(() => {});
    } catch (err) {
      showToast(errorMessage(err, 'Could not change the stock'), 'error');
    } finally {
      setStockBusy(null);
    }
  };

  const notifyWaiting = async (c: CactusListItem) => {
    setStockBusy(c.id);
    try {
      const r = await adminApi.notifyWaiting(c.id);
      showToast(`Emailed ${r.notified} customer${r.notified === 1 ? '' : 's'} about ${c.name} 🔔`);
      adminApi.stockAlerts().then(setAlerts).catch(() => {});
    } catch (err) {
      showToast(errorMessage(err, 'Could not send the emails'), 'error');
    } finally {
      setStockBusy(null);
    }
  };

  const filtered = cacti.filter(c => `${c.name} ${c.categoryName}`.toLowerCase().includes(search.trim().toLowerCase()));
  const chart = stats?.weeklyChart ?? [];
  const maxRevenue = Math.max(1, ...chart.map(d => d.revenue));
  const STAT_CARDS = stats ? [
    { label: 'Products',        value: String(stats.totalSpecies),  sub: `${cacti.filter(c => !c.hasAuction).length} buy-now`, icon: '🪴' },
    { label: 'Live auctions',  value: String(stats.liveAuctions),   sub: 'active now',                         icon: '🔨' },
    { label: 'Bids today',     value: String(stats.bidsToday),     sub: `${money(stats.bidsTodayValue)} total`, icon: '💰' },
    { label: 'Bidders',        value: String(stats.uniqueBidders), sub: 'all time',                           icon: '👤' },
  ] : [];

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      <View style={styles.between}>
        <Txt variant="muted" style={{ flex: 1 }}>Orders, deliveries, inventory and payments.</Txt>
        <Button title="Add product" size="sm" icon={<Ionicons name="add" size={16} color={colors.onPrimary} />}
          onPress={() => router.push('/admin/cactus-form')} />
      </View>

      {/* ── Orders ── */}
      <View style={styles.between}>
        <Txt variant="heading">Orders</Txt>
        <Button title="🚚 Delivery staff" variant="secondary" size="sm" onPress={() => router.push('/admin/delivery-staff')} />
      </View>
      <View style={styles.statGrid}>
        {VIEWS.map(v => {
          const selected = view === v.key;
          return (
            <Card key={v.key} onPress={() => { setView(v.key); viewRef.current = v.key; loadOrders(false, v.key); }}
              style={[styles.countCard, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Txt variant="small" color={selected ? colors.onPrimary : colors.textMuted} style={styles.upper}>{v.label}</Txt>
              <Txt variant="heading" color={selected ? colors.onPrimary : v.key === 'verify' && (orders?.counts.verify ?? 0) > 0 ? colors.warning : colors.text}>
                {orders ? orders.counts[v.key] : '–'}
              </Txt>
            </Card>
          );
        })}
      </View>
      {orders && orders.orders.length === 0 && <Card><Txt variant="muted">📭 No orders here yet.</Txt></Card>}
      {orders?.orders.slice(0, 10).map(o => (
        <Card key={o.id} onPress={() => router.push(`/admin/order/${o.id}`)} style={{ gap: 4 }}>
          <View style={styles.between}>
            <Txt variant="title">{o.orderNumber}</Txt>
            <Txt variant="title" color={colors.accentText}>{money(o.total)}</Txt>
          </View>
          <Txt variant="small" numberOfLines={1}>{o.firstName} {o.lastName} · {o.city}{o.distanceKm != null ? ` · ${o.distanceKm} km` : ''} · {formatDateTime(o.createdAt)}</Txt>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <Badge label={orderStatusLabel(o.status)} tone={orderStatusTone(o.status)} />
            {!(o.status === 'cancelled' && o.paymentStatus !== 'paid') && <Badge label={paymentStatusLabel(o.paymentStatus)} tone={paymentStatusTone(o.paymentStatus)} />}
            <Txt variant="small">{o.estimatedDelivery ? `📅 ${formatDay(o.estimatedDelivery, false)}` : 'No date'} · {o.deliveryPerson ? `🚚 ${o.deliveryPerson.name}` : 'Unassigned'}</Txt>
          </View>
        </Card>
      ))}
      {orders && orders.totalCount > 10 && <Txt variant="small" style={{ textAlign: 'center' }}>Showing the latest 10 of {orders.totalCount}. Open the website admin page for the full list.</Txt>}

      {/* ── Stats ── */}
      <View style={styles.statGrid}>
        {STAT_CARDS.map(s => (
          <Card key={s.label} style={styles.statCard}>
            <View style={styles.between}>
              <Txt variant="small" style={styles.upper}>{s.label}</Txt>
              <Txt>{s.icon}</Txt>
            </View>
            <Txt variant="display">{s.value}</Txt>
            <Txt variant="small">{s.sub}</Txt>
          </Card>
        ))}
      </View>

      {chart.length > 0 && (
        <Card style={{ gap: space.sm }}>
          <View style={styles.between}>
            <Txt variant="title">Bids this week</Txt>
            <Txt variant="small">Revenue {money(stats?.totalRevenue ?? 0)}</Txt>
          </View>
          <View style={styles.chart}>
            {chart.map(d => (
              <View key={d.day} style={styles.barCol}>
                <View style={[styles.bar, { height: 4 + (d.revenue / maxRevenue) * 96, backgroundColor: d.revenue > 0 ? colors.primary : colors.border }]} />
                <Txt variant="small">{d.day}</Txt>
              </View>
            ))}
          </View>
        </Card>
      )}

      {/* ── Payment verification ── */}
      <View style={styles.between}>
        <Txt variant="heading">Payment verification</Txt>
        <Badge label={`${pending.length} pending`} tone={pending.length ? 'warning' : 'neutral'} />
      </View>
      {pending.length === 0 ? (
        <Card><Txt variant="muted">✅ No Google Pay payments are waiting for verification.</Txt></Card>
      ) : pending.map(order => (
        <Card key={order.id} style={{ gap: space.sm }}>
          <View style={styles.between}>
            <View style={{ flex: 1 }}>
              <Txt variant="title">PN-{String(order.id).padStart(6, '0')}</Txt>
              <Txt variant="small" numberOfLines={1}>{order.firstName} {order.lastName} · {order.email}</Txt>
              <Txt variant="small">{formatDateTime(order.createdAt)}</Txt>
            </View>
            <Txt variant="heading" color={colors.primaryText}>{money(order.total)}</Txt>
          </View>
          <View style={[styles.utr, { backgroundColor: colors.cardAlt }]}>
            <Txt variant="small">UTR</Txt>
            <Txt variant="label" style={{ fontFamily: fonts.semibold }} color={order.transactionId ? colors.text : colors.danger}>
              {order.transactionId ?? 'not provided'}
            </Txt>
          </View>

          {expanded === order.id && (
            <View style={{ gap: space.sm }}>
              {(order.items ?? []).map((it, i) => (
                <Txt key={i} variant="small">• {it.name} × {it.quantity} — {money(it.unitPrice * it.quantity)}</Txt>
              ))}
              <Txt variant="small">Customer: {order.username}{order.phone ? ` · ${order.phone}` : ''} · {order.city}, {order.country}</Txt>
              <Input label="Rejection reason (required to reject)" placeholder="e.g. UTR not found in bank statement"
                value={notes[order.id] ?? ''} onChangeText={v => setNotes(prev => ({ ...prev, [order.id]: v }))} />
              {(audit[order.id] ?? []).map(a => (
                <Txt key={a.id} variant="small">{a.action === 'approved' ? '✓' : '✕'} {a.action} by {a.adminUsername} · {formatDateTime(a.createdAt)}{a.note ? ` · ${a.note}` : ''}</Txt>
              ))}
            </View>
          )}

          <View style={styles.actions}>
            <Button title={expanded === order.id ? 'Less' : 'Details'} variant="ghost" size="sm" onPress={() => toggleOrder(order.id)} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Reject" variant="secondary" size="sm" disabled={acting !== null} onPress={() => verify(order, 'rejected')} />
              <Button title="Approve" size="sm" loading={acting === order.id} disabled={acting !== null} onPress={() => verify(order, 'approved')} />
            </View>
          </View>
        </Card>
      ))}

      {/* ── Inventory ── */}
      <Txt variant="heading">Inventory ({cacti.length})</Txt>
      <TextInput value={search} onChangeText={setSearch} placeholder="Search inventory…" placeholderTextColor={colors.textFaint}
        style={[styles.search, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]} />
      {filtered.map(c => (
        <Card key={c.id} style={styles.invRow}>
          <CactusImage url={c.thumbnailUrl} category={c.categoryName} style={styles.thumb} emojiSize={20} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="label" numberOfLines={1}>{c.name}</Txt>
            <Txt variant="small">{c.categoryName} · {money(c.basePrice)}{c.hasAuction ? ' · 🔨 auction' : ''}</Txt>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <Chip label={stockBusy === c.id ? '…' : c.inStock === false ? 'Out of Stock' : 'In Stock'} selected={c.inStock !== false}
                onPress={stockBusy === null ? () => toggleStock(c) : undefined} />
              {(alerts[c.id] ?? 0) > 0 && (
                <Chip label={`🔔 ${alerts[c.id]} waiting${c.inStock !== false ? ' · Notify' : ''}`}
                  onPress={c.inStock !== false && stockBusy === null ? () => notifyWaiting(c) : undefined} />
              )}
            </View>
          </View>
          <Ionicons name="eye-outline" size={20} color={colors.textMuted} onPress={() => router.push(`/cactus/${c.id}`)} accessibilityLabel={`View ${c.name}`} />
          <Ionicons name="create-outline" size={20} color={colors.primary} onPress={() => router.push({ pathname: '/admin/cactus-form', params: { id: String(c.id) } })} accessibilityLabel={`Edit ${c.name}`} />
          <Ionicons name="trash-outline" size={20} color={colors.danger} onPress={() => remove(c)} accessibilityLabel={`Delete ${c.name}`} />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  statCard: { flexBasis: '47%', flexGrow: 1, gap: 2 },
  countCard: { flexBasis: '30%', flexGrow: 1, gap: 2, padding: space.md },
  upper:    { textTransform: 'uppercase', letterSpacing: 1 },
  chart:    { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 124 },
  barCol:   { alignItems: 'center', gap: 4, flex: 1 },
  bar:      { width: 18, borderRadius: 4 },
  utr:      { flexDirection: 'row', justifyContent: 'space-between', padding: space.sm, borderRadius: radius.sm },
  actions:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  search:   { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15 },
  invRow:   { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb:    { width: 48, height: 48, borderRadius: radius.sm },
});
