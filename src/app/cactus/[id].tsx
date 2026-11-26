// One product: photos, details, buy or bid, and its care guide.
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { auctionApi, catalogApi } from '@/api/services';
import { CactusImage } from '@/components/CactusImage';
import { useNow, useRequireLogin } from '@/components/hooks';
import { Badge, Button, Card, Chip, ErrorState, Loading, Screen, Txt } from '@/components/ui';
import { useCart } from '@/context/CartContext';
import { useOnReconnect } from '@/context/ConnectionContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { careTipsFor } from '@/lib/careTips';
import { ProductExtras } from '@/components/ProductExtras';
import { useAuth } from '@/context/AuthContext';
import { loadWithOfflineCopy, savedLabel } from '@/lib/offlineCache';
import { formatDateTime, money, timeLeft } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { AuctionInfo, BidHistoryEntry, CactusDetail } from '@/lib/types';

/** YouTube embed links (".../embed/ID") open better as normal watch links on a phone. */
const toWatchUrl = (url: string) => url.replace(/youtube\.com\/embed\/([\w-]+).*/, 'youtube.com/watch?v=$1');

export default function CactusDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cactusId = Number(id);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { isInCart, add } = useCart();
  const requireLogin = useRequireLogin();
  const { isLoggedIn } = useAuth();
  const now = useNow();
  // "Notify me" for sold-out products (null = unknown / logged out)
  const [notifyOn, setNotifyOn]   = useState<boolean | null>(null);
  const [notifying, setNotifying] = useState(false);
  const [tipsOpen, setTipsOpen]   = useState(false);   // care guide starts closed

  const [cactus, setCactus]     = useState<CactusDetail | null>(null);
  const [auction, setAuction]   = useState<AuctionInfo | null>(null);
  const [history, setHistory]   = useState<BidHistoryEntry[]>([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [photo, setPhoto]       = useState(0);
  const [selectedBid, setSelectedBid] = useState(0);
  const [placing, setPlacing]   = useState(false);
  const [adding, setAdding]     = useState(false);
  const [savedAt, setSavedAt]   = useState<number | null>(null);   // showing the offline copy

  const load = useCallback(async (refresh = false) => {
    if (!Number.isInteger(cactusId)) { setError('Invalid product'); setLoading(false); return; }
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const loaded = await loadWithOfflineCopy(`cactus:${cactusId}`, () => catalogApi.detail(cactusId));
      const data = loaded.data;
      setCactus(data);
      setAuction(data.auction);
      setSavedAt(loaded.fromCache ? loaded.savedAt : null);
      if (data.auction) {
        setSelectedBid(Math.round((data.auction.currentPrice + data.auction.bidIncrement) * 100) / 100);
        loadWithOfflineCopy(`auction-history:${cactusId}`, () => auctionApi.history(cactusId))
          .then(r => setHistory(r.data)).catch(() => {});
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [cactusId]);

  useEffect(() => { load(); }, [load]);
  useOnReconnect(() => load(true));

  const soldOut = cactus?.inStock === false;
  useEffect(() => {
    if (!soldOut || !isLoggedIn) { setNotifyOn(null); return; }
    catalogApi.notifyState(cactusId).then(r => setNotifyOn(r.subscribed)).catch(() => setNotifyOn(null));
  }, [soldOut, isLoggedIn, cactusId]);

  const toggleNotify = () => requireLogin(async () => {
    setNotifying(true);
    try {
      const r = await catalogApi.notifyMe(cactusId, !notifyOn);
      setNotifyOn(r.subscribed);
      showToast(r.subscribed ? "Done! We'll email you as soon as it's back 🔔" : 'Alert cancelled', r.subscribed ? 'success' : 'info');
    } catch (err) {
      showToast(errorMessage(err, 'Something went wrong'), 'error');
    } finally {
      setNotifying(false);
    }
  }, 'Log in so we can email you when this is back in stock.');

  if (loading) return <Loading />;
  if (error || !cactus) return <Screen><ErrorState message={error ?? 'Product not found'} onRetry={() => load()} /></Screen>;

  const images = cactus.media.filter(m => m.type === 'Image');
  const video  = cactus.media.find(m => m.type === 'Video');
  const tips   = careTipsFor(cactus.categoryName);
  const inCart = isInCart(cactus.id);
  const t      = auction ? timeLeft(auction.endsAt, now) : null;
  const bidOptions = auction
    ? Array.from({ length: 8 }, (_, i) => Math.round((auction.currentPrice + auction.bidIncrement * (i + 1)) * 100) / 100)
    : [];

  const placeBid = () => requireLogin(async () => {
    if (!auction || placing) return;
    setPlacing(true);
    try {
      const res = await auctionApi.bid(cactus.id, selectedBid);
      setAuction(a => a ? { ...a, currentPrice: selectedBid, totalBids: a.totalBids + 1 } : a);
      setHistory(h => [{ id: res.id, username: res.username, amount: selectedBid, placedAt: res.placedAt }, ...h]);
      setSelectedBid(Math.round((selectedBid + auction.bidIncrement) * 100) / 100);
      showToast(`Bid of ${money(selectedBid)} placed! 🎉`);
    } catch (err) {
      showToast(errorMessage(err, 'Could not place bid'), 'error');
      load(true);                               // someone may have outbid you: refresh prices
    } finally {
      setPlacing(false);
    }
  }, 'Log in to place a bid.');

  const addToCart = (thenCheckout: boolean) => requireLogin(async () => {
    if (inCart && !thenCheckout) { router.navigate('/cart'); return; }
    setAdding(true);
    try {
      if (!inCart) await add(cactus.id);
      if (thenCheckout) router.push('/checkout');
      else showToast(`${cactus.name} added to cart 🛒`);
    } catch (err) {
      showToast(errorMessage(err, 'Could not add to cart'), 'error');
    } finally {
      setAdding(false);
    }
  }, thenCheckout ? 'Log in to buy this product.' : 'Log in to add items to your cart.');

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primaryText} colors={[colors.primaryText]} />}>
      <Stack.Screen options={{ title: cactus.name }} />

      {/* ── Photos ── */}
      <View style={{ gap: space.sm }}>
        <CactusImage url={images[photo]?.url} category={cactus.categoryName} style={styles.mainImage} emojiSize={72} />
        {images.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {images.map((img, i) => (
              <Pressable key={img.id} onPress={() => setPhoto(i)} accessibilityLabel={`Photo ${i + 1}`}
                style={[styles.thumbWrap, { borderColor: i === photo ? colors.primaryText : 'transparent' }]}>
                <CactusImage url={img.url} category={cactus.categoryName} style={styles.thumb} emojiSize={18} />
              </Pressable>
            ))}
          </ScrollView>
        )}
        {video && (
          <Button title="Watch video" variant="secondary" icon={<Ionicons name="play-circle-outline" size={18} color={colors.text} />}
            onPress={() => Linking.openURL(toWatchUrl(video.url)).catch(() => showToast('Could not open the video', 'error'))} />
        )}
      </View>

      {/* ── Details ── */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Badge label={cactus.categoryName} tone="success" />
          {auction && <Badge label="Live auction" tone="danger" />}
        </View>
        <Txt variant="display" color={colors.heading}>{cactus.name}</Txt>
        {cactus.ratingCount > 0 && (
          <Txt variant="label" color={colors.gold}>★ {cactus.rating.toFixed(1)} <Txt variant="small">· {cactus.ratingCount} ratings</Txt></Txt>
        )}
        {cactus.description && <Txt variant="body" color={colors.textMuted}>{cactus.description}</Txt>}
        {savedAt && (
          <Txt variant="small" color={colors.warning}>
            📡 Offline: {savedLabel(savedAt)}. Prices and bids may have changed; buying and bidding need a connection.
          </Txt>
        )}
      </View>

      {/* ── Buy or bid ── */}
      {auction && t ? (
        <Card style={{ gap: space.md }}>
          <View style={styles.between}>
            <View>
              <Txt variant="small">Current bid</Txt>
              <Txt variant="display" color={colors.accentText}>{money(auction.currentPrice)}</Txt>
              <Txt variant="small">Started at {money(auction.startPrice)} · {auction.totalBids} bids</Txt>
            </View>
            <View style={[styles.timer, { backgroundColor: t.urgent ? colors.dangerSoft : colors.cardAlt }]}>
              <Txt variant="small">{t.expired ? 'Auction' : 'Ends in'}</Txt>
              <Txt variant="title" color={t.urgent ? colors.danger : colors.text}>{t.label}</Txt>
            </View>
          </View>

          {!t.expired && (
            <>
              <Txt variant="label">Choose your bid</Txt>
              <View style={styles.bidGrid}>
                {bidOptions.map(b => (
                  <Chip key={b} label={money(b)} selected={b === selectedBid} onPress={() => setSelectedBid(b)} />
                ))}
              </View>
              <Button title={`Place bid of ${money(selectedBid)}`} size="lg" loading={placing} onPress={placeBid}
                icon={<Ionicons name="hammer-outline" size={18} color={colors.onPrimary} />} />
            </>
          )}

          <View style={{ gap: 6 }}>
            <Txt variant="label">Bid history</Txt>
            {history.length === 0 ? <Txt variant="small">No bids yet — be the first!</Txt> :
              history.slice(0, 10).map((b, i) => (
                <View key={b.id} style={styles.between}>
                  <Txt variant="muted">{i === 0 ? '🏆 ' : ''}{b.username} · {formatDateTime(b.placedAt)}</Txt>
                  <Txt variant="label" color={i === 0 ? colors.primaryText : colors.text}>{money(b.amount)}</Txt>
                </View>
              ))}
          </View>
        </Card>
      ) : soldOut ? (
        <Card style={{ gap: space.md }}>
          <View style={styles.between}>
            <Badge label="OUT OF STOCK" tone="neutral" />
            <Txt variant="display" color={colors.textMuted}>{money(cactus.basePrice)}</Txt>
          </View>
          <Txt variant="muted">This one is sold out for now.</Txt>
          {notifyOn ? (
            <>
              <View style={[styles.notified, { backgroundColor: colors.primarySoft }]}>
                <Txt variant="label" color={colors.primarySoftText}>🔔 We'll email you when it's back</Txt>
              </View>
              <Button title="Cancel the alert" variant="ghost" size="sm" disabled={notifying} onPress={toggleNotify} />
            </>
          ) : (
            <Button title="🔔 Notify me" size="lg" loading={notifying} onPress={toggleNotify} />
          )}
          <Txt variant="small">We'll send one email to your account's address when it's back in stock.</Txt>
        </Card>
      ) : (
        <Card style={{ gap: space.md }}>
          <View style={styles.between}>
            <Txt variant="muted">Price</Txt>
            <Txt variant="display" color={colors.accentText}>{money(cactus.basePrice)}</Txt>
          </View>
          <Button title={inCart ? '✓ In cart — view cart' : `Add to cart — ${money(cactus.basePrice)}`}
            variant={inCart ? 'secondary' : 'primary'} size="lg" loading={adding} onPress={() => addToCart(false)}
            icon={inCart ? undefined : <Ionicons name="cart-outline" size={18} color={colors.onPrimary} />} />
          <Button title="Buy now" variant="accent" size="lg" disabled={adding} onPress={() => addToCart(true)} />
        </Card>
      )}

      {/* ── Non-refundable (every product) ── */}
      <View style={[styles.notice, { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft }]}>
        <Txt style={{ fontSize: 16 }}>🚫</Txt>
        <Txt variant="small" color={colors.accentSoftText} style={{ flex: 1 }}>
          <Txt variant="small" bold color={colors.accentSoftText}>Non-refundable product. </Txt>
          All Pushpayan products are non-refundable. You can cancel an order until it leaves the nursery.
        </Txt>
      </View>

      {/* ── Care guide (tap to open) ── */}
      {tips.length > 0 && (
        <Card style={{ gap: space.md }}>
          <Pressable onPress={() => setTipsOpen(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: tipsOpen }}
            style={styles.between}>
            <Txt variant="heading">🌱 Care tips</Txt>
            <Ionicons name={tipsOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
          </Pressable>
          {tipsOpen && tips.map(tip => (
            <View key={tip.title} style={{ flexDirection: 'row', gap: space.md }}>
              <Txt style={{ fontSize: 22 }}>{tip.icon}</Txt>
              <View style={{ flex: 1 }}>
                <Txt variant="label">{tip.title}</Txt>
                <Txt variant="muted">{tip.detail}</Txt>
              </View>
            </View>
          ))}
        </Card>
      )}

      {/* ── Related, recently viewed, categories ── */}
      <ProductExtras product={cactus} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  mainImage: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, maxHeight: 520 },
  thumbWrap: { borderWidth: 2, borderRadius: radius.md, padding: 2 },
  thumb:     { width: 60, height: 60, borderRadius: radius.sm },
  between:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  timer:     { alignItems: 'flex-end', padding: space.md, borderRadius: radius.md },
  bidGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  notified:  { padding: space.md, borderRadius: radius.md, alignItems: 'center' },
  notice:    { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', padding: space.md, borderRadius: radius.md, borderWidth: 1 },
});
