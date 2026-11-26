// Admin dashboard: stats, Google Pay payment verification and inventory.
// The backend checks the admin role on every request; this screen just hides
// itself from everyone else.
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { errorMessage } from '@/api/client';
import { adminApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { Badge, Button, Card, EmptyState, Input, Loading, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { confirmAsync } from '@/lib/dialogs';
import { formatDateTime, money } from '@/lib/format';
import { fonts, radius, space } from '@/lib/theme';
import type { AdminStats, AuditEntry, CactusListItem, PendingOrder } from '@/lib/types';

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

  const load = useCallback(async (refresh = false) => {
    if (!isAdmin) return;
    refresh ? setRefreshing(true) : setLoading(true);
    const [s, p, inv] = await Promise.allSettled([adminApi.stats(), adminApi.pendingPayments(), adminApi.inventory()]);
    if (s.status === 'fulfilled') setStats(s.value);
    if (p.status === 'fulfilled') setPending(p.value);
    if (inv.status === 'fulfilled') setCacti(inv.value.items);
    const failed = [s, p, inv].find(r => r.status === 'rejected');
    if (failed && failed.status === 'rejected') showToast(errorMessage(failed.reason, 'Some data failed to load'), 'error');
    setLoading(false);
    setRefreshing(false);
  }, [isAdmin, showToast]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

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
        <Txt variant="muted" style={{ flex: 1 }}>Manage inventory, verify payments, watch auctions.</Txt>
        <Button title="Add product" size="sm" icon={<Ionicons name="add" size={16} color={colors.onPrimary} />}
          onPress={() => router.push('/admin/cactus-form')} />
      </View>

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
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label" numberOfLines={1}>{c.name}</Txt>
            <Txt variant="small">{c.categoryName} · {money(c.basePrice)}{c.hasAuction ? ' · 🔨 auction' : ''}</Txt>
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
