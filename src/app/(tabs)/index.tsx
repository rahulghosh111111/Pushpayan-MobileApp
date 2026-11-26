// Home: search, category filter and an endless grid of products.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { errorMessage } from '@/api/client';
import { catalogApi } from '@/api/services';
import { useOnReconnect } from '@/context/ConnectionContext';
import { loadWithOfflineCopy, savedLabel } from '@/lib/offlineCache';
import { CactusCard } from '@/components/CactusCard';
import { Chip, EmptyState, ErrorState, Loading, Txt } from '@/components/ui';
import { useTheme } from '@/context/ThemeContext';
import { fonts, radius, space } from '@/lib/theme';
import type { CactusListItem, Category } from '@/lib/types';

const PAGE_SIZE = 12;

export default function HomeScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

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

  const header = (
    <View style={styles.header}>
      <View>
        <Txt variant="display" color={colors.heading}>Shop Plants & Supplies</Txt>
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Chip label="All" selected={categoryId === undefined} onPress={() => setCategoryId(undefined)} />
        {categories.map(c => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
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
  header:      { gap: space.md, marginBottom: space.sm },
  search:      { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 11, fontFamily: fonts.regular, fontSize: 15 },
  cell:        { flex: 1 },
});
