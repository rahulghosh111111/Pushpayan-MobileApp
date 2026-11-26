// One product in the Shop grid.
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { money } from '@/lib/format';
import { radius } from '@/lib/theme';
import type { CactusListItem } from '@/lib/types';
import { CactusImage } from './CactusImage';
import { Badge, Txt } from './ui';

export function CactusCard({ cactus }: { cactus: CactusListItem }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push(`/cactus/${cactus.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${cactus.name}, ${cactus.hasAuction ? 'live auction' : money(cactus.basePrice)}`}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.productCard, borderColor: colors.productBorder, opacity: pressed ? 0.85 : 1 }]}>
      <View>
        <CactusImage url={cactus.thumbnailUrl} category={cactus.categoryName} style={styles.image} />
        <View style={styles.badges}>
          <Badge label={cactus.categoryName} tone="accent" />
          {cactus.hasAuction ? <Badge label="🔨 Live" tone="danger" />
            : cactus.inStock === false ? <Badge label="Out of stock" tone="neutral" /> : null}
        </View>
      </View>
      <View style={styles.body}>
        <Txt variant="title" numberOfLines={1}>{cactus.name}</Txt>
        {cactus.ratingCount > 0 && (
          <Txt variant="small" color={colors.gold}>★ {cactus.rating.toFixed(1)} <Txt variant="small">({cactus.ratingCount})</Txt></Txt>
        )}
        <View style={styles.footer}>
          <Txt variant="small">{cactus.hasAuction ? 'starts at' : 'price'}</Txt>
          <Txt variant="title" color={!cactus.hasAuction && cactus.inStock === false ? colors.textMuted : colors.accentText} bold>{money(cactus.basePrice)}</Txt>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card:   { flex: 1, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  image:  { width: '100%', aspectRatio: 1 },
  badges: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  body:   { padding: 12, gap: 4 },
  footer: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 },
});
