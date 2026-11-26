// Shown below a product: related products (same category), products this
// phone viewed recently, and all categories.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { catalogApi } from '@/api/services';
import { useTheme } from '@/context/ThemeContext';
import { categoryEmoji } from '@/lib/categoryEmoji';
import { loadWithOfflineCopy } from '@/lib/offlineCache';
import { rememberViewed } from '@/lib/recentlyViewed';
import { radius, space } from '@/lib/theme';
import type { CactusDetail, CactusListItem, Category } from '@/lib/types';
import { CactusCard } from './CactusCard';
import { Txt } from './ui';

function Heading({ first, accent }: { first: string; accent: string }) {
  const { colors } = useTheme();
  return <Txt variant="heading">{first} <Txt variant="heading" color={colors.primaryText}>{accent}</Txt></Txt>;
}

function Row({ first, accent, items }: { first: string; accent: string; items: CactusListItem[] }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Heading first={first} accent={accent} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingBottom: 4 }}>
        {items.map(c => <View key={c.id} style={{ width: 168 }}><CactusCard cactus={c} /></View>)}
      </ScrollView>
    </View>
  );
}

export function ProductExtras({ product }: { product: CactusDetail }) {
  const { colors } = useTheme();
  const [related, setRelated] = useState<CactusListItem[]>([]);
  const [recent, setRecent] = useState<CactusListItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    let alive = true;
    catalogApi.list({ page: 1, limit: 9, categoryId: product.categoryId })
      .then(r => { if (alive) setRelated(r.items.filter(c => c.id !== product.id).slice(0, 6)); })
      .catch(() => {});
    rememberViewed(product).then(list => { if (alive) setRecent(list.filter(c => c.id !== product.id).slice(0, 8)); });
    loadWithOfflineCopy('categories', () => catalogApi.categories()).then(r => { if (alive) setCategories(r.data); }).catch(() => {});
    return () => { alive = false; };
  }, [product.id, product.categoryId]);

  return (
    <View style={{ gap: space.xl, marginTop: space.md }}>
      <Row first="Related" accent="products" items={related} />
      <Row first="Recently" accent="viewed" items={recent} />

      {categories.length > 0 && (
        <View style={{ gap: space.sm }}>
          <Heading first="Shop by" accent="category" />
          <View style={styles.grid}>
            {categories.map(cat => {
              const current = cat.id === product.categoryId;
              return (
                <Pressable key={cat.id} accessibilityRole="button"
                  onPress={() => router.navigate({ pathname: '/', params: { category: String(cat.id) } })}
                  style={({ pressed }) => [styles.tile, {
                    backgroundColor: current ? colors.primary : colors.card,
                    borderColor: current ? colors.primary : colors.border, opacity: pressed ? 0.8 : 1,
                  }]}>
                  <View style={[styles.icon, { backgroundColor: current ? 'rgba(255,255,255,0.15)' : colors.productCard }]}>
                    <Txt style={{ fontSize: 22 }}>{categoryEmoji(cat.name)}</Txt>
                  </View>
                  <Txt variant="small" bold color={current ? colors.onPrimary : colors.text} style={{ textAlign: 'center' }} numberOfLines={3}>{cat.name}</Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexBasis: '31%', flexGrow: 1, alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.lg, padding: space.md },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
