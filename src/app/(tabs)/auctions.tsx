// Live auctions with ticking countdowns.
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { errorMessage } from '@/api/client';
import { auctionApi } from '@/api/services';
import { useOnReconnect } from '@/context/ConnectionContext';
import { loadWithOfflineCopy, savedLabel } from '@/lib/offlineCache';
import { CactusImage } from '@/components/CactusImage';
import { useNow } from '@/components/hooks';
import { Badge, Card, EmptyState, ErrorState, Loading, Txt } from '@/components/ui';
import { useTheme } from '@/context/ThemeContext';
import { money, timeLeft } from '@/lib/format';
import { radius, space } from '@/lib/theme';
import type { ActiveAuction } from '@/lib/types';

export default function AuctionsScreen() {
  const { colors } = useTheme();
  const now = useNow();
  const [auctions, setAuctions]     = useState<ActiveAuction[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [savedAt, setSavedAt]       = useState<number | null>(null);

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const r = await loadWithOfflineCopy('auctions:active', () => auctionApi.active());
      setAuctions(r.data);
      setSavedAt(r.fromCache ? r.savedAt : null);
    }
    catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  // Reload whenever the tab is opened, and when the connection comes back, so prices are fresh
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useOnReconnect(() => load());

  if (loading && auctions.length === 0) return <Loading label="Loading auctions…" />;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={auctions}
      keyExtractor={a => String(a.auctionId)}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primaryText} colors={[colors.primaryText]} />}
      ListHeaderComponent={
        <View style={{ marginBottom: space.sm }}>
          <Txt variant="muted">{auctions.length} live {auctions.length === 1 ? 'auction' : 'auctions'} · pull down to refresh</Txt>
          {savedAt && (
            <Txt variant="small" color={colors.warning}>📡 Offline: {savedLabel(savedAt)}. Prices may have changed since.</Txt>
          )}
        </View>
      }
      ListEmptyComponent={error
        ? <ErrorState message={error} onRetry={() => load()} />
        : <EmptyState emoji="🔨" title="No live auctions" message="Check back soon — new auctions start regularly." />}
      renderItem={({ item }) => {
        const t = timeLeft(item.endsAt, now);
        return (
          <Card onPress={() => router.push(`/cactus/${item.cactusId}`)} style={[styles.card, { backgroundColor: colors.productCard, borderColor: colors.productBorder }]}>
            <CactusImage url={item.thumbnailUrl} category={item.categoryName} style={styles.thumb} emojiSize={30} />
            <View style={{ flex: 1, gap: 4 }}>
              <Badge label={item.categoryName} tone="accent" />
              <Txt variant="title" numberOfLines={1}>{item.cactusName}</Txt>
              <View style={styles.priceRow}>
                <View>
                  <Txt variant="small">Current bid</Txt>
                  <Txt variant="title" color={colors.accentText} bold>{money(item.currentPrice)}</Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt variant="small">{item.totalBids} {item.totalBids === 1 ? 'bid' : 'bids'}</Txt>
                  <Txt variant="label" color={t.expired ? colors.textMuted : t.urgent ? colors.danger : colors.text}>
                    ⏱ {t.label}
                  </Txt>
                </View>
              </View>
            </View>
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list:     { padding: space.lg, gap: space.md, paddingBottom: 40, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card:     { flexDirection: 'row', gap: space.md, padding: space.md },
  thumb:    { width: 96, height: 96, borderRadius: radius.md },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4 },
});
