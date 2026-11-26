// Home: hero banner, shop facts, category tiles, then search and an endless
// grid of products. Opening "/?category=<id>" (from a product page's
// "Shop by category") selects that category.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { catalogApi } from '@/api/services';
import { useOnReconnect } from '@/context/ConnectionContext';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { loadWithOfflineCopy, savedLabel } from '@/lib/offlineCache';
import { categoryEmoji } from '@/lib/categoryEmoji';
import { CactusCard } from '@/components/CactusCard';
import { EmptyState, ErrorState, Loading, Txt } from '@/components/ui';
import { useTheme } from '@/context/ThemeContext';
import { fonts, radius, space } from '@/lib/theme';
import type { CactusListItem, Category } from '@/lib/types';

const PAGE_SIZE = 12;

export default function HomeScreen() {
  const { colors } = useTheme();
  const { config } = useStoreConfig();
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
  const params = useLocalSearchParams<{ category?: string }>();
  const listRef = useRef<FlatList<CactusListItem>>(null);
  const shopY = useRef(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [allCount, setAllCount] = useState<number | null>(null);

  const [items, setItems]           = useState<CactusListItem[]>([]);
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading]       = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [savedAt, setSavedAt]       = useState<number | null>(null);   // set when showing the offline copy
  const requestId = useRef(0);

  const goShop = () => listRef.current?.scrollToOffset({ offset: shopY.current, animated: true });

  // "Shop by category" from a product page
  useEffect(() => {
    const id = Number(params.category);
    if (!id) return;
    setCategoryId(id); setSearchInput('');
    setTimeout(goShop, 300);
  }, [params.category]);

  const loadCategories = useCallback(() => {
    loadWithOfflineCopy('categories', () => catalogApi.categories()).then(r => setCategories(r.data)).catch(() => {});
  }, []);
  useEffect(() => { loadCategories(); }, [loadCategories]);

  // Wait until the user stops typing before searching
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async (pageToLoad: number, mode: 'replace' | 'append' | 'refresh') => {
    const id = ++requestId.current;
    if (mode === 'replace') setLoading(true);
    if (mode === 'append') setLoadingMore(true);
    if (mode === 'refresh') setRefreshing(true);
    setError(null);
    try {
      const cacheKey = `catalog:${categoryId ?? 'all'}:${search.toLowerCase()}:p${pageToLoad}`;
      const loaded = await loadWithOfflineCopy(cacheKey,
        () => catalogApi.list({ page: pageToLoad, limit: PAGE_SIZE, categoryId, search }));
      const res = loaded.data;
      if (id !== requestId.current) return;            // a newer request has started
      if (mode !== 'append') setSavedAt(loaded.fromCache ? loaded.savedAt : null);
      setItems(prev => (mode === 'append' ? [...prev, ...res.items] : res.items));
      setPage(res.page);
      setTotalPages(res.totalPages);
      setTotalCount(res.totalCount);
      if (categoryId === undefined && !search) setAllCount(res.totalCount);
    } catch (err) {
      if (id === requestId.current) setError(errorMessage(err));
    } finally {
      if (id === requestId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [categoryId, search]);

  useEffect(() => { load(1, 'replace'); }, [load]);
  // Back online: swap the saved copy for fresh data
  useOnReconnect(() => { loadCategories(); load(1, 'replace'); });

  const loadMore = () => {
    if (!loading && !loadingMore && page < totalPages) load(page + 1, 'append');
  };

  const STATS = [
    { icon: '🌿', value: allCount != null ? `${allCount}+` : '—', label: 'Plants & products' },
    { icon: '🗂️', value: String(categories.length || 5),         label: 'Categories' },
    { icon: '🚚', value: `${config.deliveryRadiusKm} km`,          label: 'Local delivery' },
    { icon: '✅', value: '100%',                                    label: 'Quality-checked' },
  ];
  const tiles: { id: number | undefined; name: string }[] = [{ id: undefined, name: 'All' }, ...categories];

  const header = (
    <View style={styles.header}>
      {/* ── Hero ── */}
      <View style={[styles.hero, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.blob, { backgroundColor: colors.productCard }]} />
        <View style={styles.heroTop}>
          <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
            <Txt variant="small" bold color={colors.primarySoftText}>🌸 Pushpayan Nursery</Txt>
          </View>
          <View style={[styles.plantCircle, { backgroundColor: colors.brandDark }]}>
            <Text style={styles.plantEmoji}>🪴</Text>
            <Text style={[styles.leaf, { top: 6, left: 4 }]}>🌿</Text>
            <Text style={[styles.leaf, { bottom: 4, right: 2 }]}>🌸</Text>
          </View>
        </View>
        <Text style={[styles.headline, { color: colors.text }]}>
          Greener Spaces,{'\n'}<Text style={{ color: colors.primaryText }}>Happier Lives.</Text>
        </Text>
        <Txt variant="muted">Healthy plants, saplings, pots and gardening supplies, grown with care.</Txt>
        <View style={styles.heroButtons}>
          <Pressable onPress={goShop} accessibilityRole="button"
            style={({ pressed }) => [styles.btn, { backgroundColor: pressed ? colors.primaryPressed : colors.primary }]}>
            <Txt variant="label" color={colors.onPrimary}>Shop now  →</Txt>
          </Pressable>
          <Pressable onPress={() => router.navigate('/auctions')} accessibilityRole="button"
            style={({ pressed }) => [styles.btn, styles.btnOutline, { borderColor: colors.primaryText, opacity: pressed ? 0.7 : 1 }]}>
            <Txt variant="label" color={colors.primaryText}>🔨 Auctions</Txt>
          </Pressable>
        </View>

        <View style={styles.stats}>
          {STATS.map(s => (
            <View key={s.label} style={styles.stat}>
              <View style={[styles.statIcon, { backgroundColor: colors.productCard }]}><Text style={{ fontSize: 16 }}>{s.icon}</Text></View>
              <View style={{ flexShrink: 1 }}>
                <Txt variant="label" bold>{s.value}</Txt>
                <Txt variant="small" numberOfLines={1}>{s.label}</Txt>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* ── Category tiles ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: 2 }}>
        {tiles.map(c => {
          const active = categoryId === c.id;
          return (
            <Pressable key={c.id ?? 'all'} onPress={() => setCategoryId(c.id)} accessibilityRole="button" accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.tile, {
                backgroundColor: active ? colors.primary : colors.card,
                borderColor: active ? colors.primary : colors.border, opacity: pressed ? 0.85 : 1,
              }]}>
              <View style={[styles.tileIcon, { backgroundColor: active ? 'rgba(255,255,255,0.15)' : colors.productCard }]}>
                <Text style={{ fontSize: 22 }}>{c.id === undefined ? '🌱' : categoryEmoji(c.name)}</Text>
              </View>
              <Txt variant="small" bold color={active ? colors.onPrimary : colors.text} numberOfLines={3} style={{ textAlign: 'center' }}>{c.name}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* ── Shop heading + search ── */}
      <View onLayout={e => { shopY.current = e.nativeEvent.layout.y; }} style={{ gap: space.sm }}>
        <View>
          <Text style={[styles.shopTitle, { color: colors.text }]}>
            Shop <Text style={{ color: colors.primaryText }}>Plants & Supplies</Text>
          </Text>
          <Txt variant="muted">{loading ? 'Loading…' : `${totalCount} ${totalCount === 1 ? 'product' : 'products'} available`}</Txt>
          {savedAt && <Txt variant="small" color={colors.warning}>📡 Offline: {savedLabel(savedAt)}</Txt>}
        </View>
        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textFaint} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Search plants, pots & supplies…"
            placeholderTextColor={colors.textFaint}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.text }]}
            accessibilityLabel="Search products"
          />
          {searchInput.length > 0 && (
            <Ionicons name="close-circle" size={18} color={colors.textFaint} onPress={() => setSearchInput('')} accessibilityLabel="Clear search" />
          )}
        </View>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        ref={listRef}
        key={columns}                                   // re-create the grid when columns change
        data={loading ? [] : items}
        keyExtractor={item => String(item.id)}
        numColumns={columns}
        renderItem={({ item }) => <View style={[styles.cell, { maxWidth: `${100 / columns}%` }]}><CactusCard cactus={item} /></View>}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? <Loading /> :
          error ? <ErrorState message={error} onRetry={() => load(1, 'replace')} /> :
          <EmptyState emoji="🔍" title="Nothing found" message="Try a different search or category."
            actionLabel={search || categoryId ? 'Clear filters' : undefined}
            onAction={() => { setSearchInput(''); setCategoryId(undefined); }} />
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 20 }} color={colors.primaryText} /> : undefined}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, 'refresh')} tintColor={colors.primaryText} colors={[colors.primaryText]} />}
        contentContainerStyle={styles.list}
        columnWrapperStyle={columns > 1 ? { gap: space.md } : undefined}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list:        { padding: space.lg, gap: space.md, paddingBottom: 40 },
  header:      { gap: space.lg, marginBottom: space.xs },
  hero:        { borderWidth: 1, borderRadius: 24, padding: space.lg, gap: space.sm, overflow: 'hidden' },
  blob:        { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -110, left: -90 },
  heroTop:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  plantCircle: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  plantEmoji:  { fontSize: 48 },
  leaf:        { position: 'absolute', fontSize: 18 },
  badge:       { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  headline:    { fontFamily: fonts.bold, fontSize: 31, lineHeight: 35, letterSpacing: -0.5, marginTop: 2 },
  heroButtons: { flexDirection: 'row', gap: space.sm, marginTop: space.xs, flexWrap: 'wrap' },
  btn:         { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 999 },
  btnOutline:  { borderWidth: 2, paddingVertical: 9 },
  stats:       { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md, marginTop: space.md },
  stat:        { width: '50%', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: 4 },
  statIcon:    { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tile:        { width: 108, alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: 6 },
  tileIcon:    { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  shopTitle:   { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.3 },
  search:      { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14 },
  searchInput: { flex: 1, paddingVertical: 11, fontFamily: fonts.regular, fontSize: 15 },
  cell:        { flex: 1 },
});
