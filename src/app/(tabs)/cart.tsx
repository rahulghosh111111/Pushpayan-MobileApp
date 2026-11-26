// Cart: change quantities, see the estimated total, go to checkout.
import { useCallback } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { errorMessage } from '@/api/client';
import { CactusImage } from '@/components/CactusImage';
import { Button, Card, Divider, EmptyState, Loading, Row, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { estimateTotals, money, taxLabel } from '@/lib/format';
import { radius, space } from '@/lib/theme';

export default function CartScreen() {
  const { colors } = useTheme();
  const { isLoggedIn, loading: authLoading } = useAuth();
  const { items, loading, subtotal, totalItems, setQuantity, remove, reload } = useCart();
  const { showToast } = useToast();
  const { config } = useStoreConfig();

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (authLoading) return <Loading />;
  if (!isLoggedIn) {
    return (
      <Screen>
        <EmptyState emoji="🛒" title="Your cart lives in your account"
          message="Log in to add plants to your cart. It's the same cart as on the Pushpayan website."
          actionLabel="Log in or register"
          onAction={() => router.push({ pathname: '/login', params: { reason: 'Log in to see your cart.' } })} />
      </Screen>
    );
  }
  if (loading && items.length === 0) return <Loading />;
  if (items.length === 0) {
    return (
      <Screen>
        <EmptyState emoji="🛒" title="Your cart is empty" message="Find a plant you love and add it here."
          actionLabel="Browse collection" onAction={() => router.navigate('/')}
          secondaryLabel="View auctions" onSecondary={() => router.navigate('/auctions')} />
      </Screen>
    );
  }

  const totals = estimateTotals(subtotal, config);
  const change = async (cactusId: number, qty: number) => {
    try { await setQuantity(cactusId, qty); }
    catch (err) { showToast(errorMessage(err, 'Could not update cart'), 'error'); }
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      <Txt variant="muted">{totalItems} {totalItems === 1 ? 'item' : 'items'}</Txt>

      {items.map(item => (
        <Card key={item.cactusId} style={styles.item}>
          <Pressable onPress={() => router.push(`/cactus/${item.cactusId}`)}>
            <CactusImage url={item.thumbnailUrl} category={item.categoryName} style={styles.thumb} emojiSize={26} />
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="title" numberOfLines={1}>{item.name}</Txt>
            <Txt variant="small">{item.categoryName} · {money(item.price)} each</Txt>
            {item.inStock === false && <Txt variant="small" color={colors.danger}>Out of stock: remove it to check out</Txt>}
            <View style={styles.qtyRow}>
              <View style={[styles.stepper, { borderColor: colors.border }]}>
                <Pressable onPress={() => change(item.cactusId, item.quantity - 1)} style={styles.stepBtn} accessibilityLabel={`Decrease ${item.name}`}>
                  <Ionicons name="remove" size={18} color={colors.text} />
                </Pressable>
                <Txt variant="label" style={{ minWidth: 22, textAlign: 'center' }}>{item.quantity}</Txt>
                <Pressable onPress={() => change(item.cactusId, item.quantity + 1)} style={styles.stepBtn} accessibilityLabel={`Increase ${item.name}`}>
                  <Ionicons name="add" size={18} color={colors.text} />
                </Pressable>
              </View>
              <Txt variant="title" bold>{money(item.price * item.quantity)}</Txt>
            </View>
          </View>
          <Pressable onPress={() => remove(item.cactusId).catch(err => showToast(errorMessage(err), 'error'))}
            hitSlop={10} accessibilityLabel={`Remove ${item.name}`}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        </Card>
      ))}

      <Card>
        <Txt variant="title" style={{ marginBottom: space.sm }}>Order summary</Txt>
        <Row label="Subtotal" value={money(totals.subtotal)} />
        <Row label="Shipping" value={totals.shipping === 0 ? 'FREE' : money(totals.shipping)} />
        {config.taxRate > 0 && <Row label={taxLabel(config)} value={money(totals.tax)} />}
        <Divider />
        <Row label="Total" value={money(totals.total)} strong />
        {totals.shipping > 0 && (
          <Txt variant="small" style={{ marginTop: 6 }}>
            Add {money(config.shippingFreeFrom - subtotal)} more for free shipping.
          </Txt>
        )}
        <Button title="Proceed to checkout" size="lg" style={{ marginTop: space.lg }} disabled={items.some(i => i.inStock === false)} onPress={() => router.push('/checkout')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item:    { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb:   { width: 72, height: 72, borderRadius: radius.md },
  qtyRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.sm },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 6 },
});
