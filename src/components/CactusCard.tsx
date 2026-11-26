// One product tile: picture, category, name, rating and price, with a round
// button. Tapping opens the product page (buying happens there).
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { money } from '@/lib/format';
import { fonts, radius } from '@/lib/theme';
import type { CactusListItem } from '@/lib/types';
import { CactusImage } from './CactusImage';
import { Txt } from './ui';

export function CactusCard({ cactus, style }: { cactus: CactusListItem; style?: StyleProp<ViewStyle> }) {
  const { colors, scheme } = useTheme();
  const soldOut = !cactus.hasAuction && cactus.inStock === false;
  return (
    <Pressable
      onPress={() => router.push(`/cactus/${cactus.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${cactus.name}, ${cactus.hasAuction ? 'live auction' : money(cactus.basePrice)}${soldOut ? ', out of stock' : ''}`}
      style={({ pressed }) => [styles.card, {
        backgroundColor: colors.card, borderColor: colors.border,
        shadowColor: '#000', shadowOpacity: scheme === 'dark' ? 0 : 0.06, opacity: pressed ? 0.85 : 1,
      }, style]}>
      <View>
        <CactusImage url={cactus.thumbnailUrl} category={cactus.categoryName} emojiSize={52}
          style={[styles.image, { backgroundColor: colors.productCard }, soldOut && { opacity: 0.55 }]} />
        <View style={styles.badges}>
          <View style={[styles.pill, { backgroundColor: colors.card }]}>
            <Text numberOfLines={1} style={[styles.pillText, { color: colors.accentText }]}>{cactus.categoryName}</Text>
          </View>
          {cactus.hasAuction ? (
            <View style={[styles.pill, { backgroundColor: colors.danger }]}><Text style={[styles.pillText, { color: '#fff' }]}>● LIVE</Text></View>
          ) : soldOut ? (
            <View style={[styles.pill, { backgroundColor: 'rgba(17,24,39,0.85)' }]}><Text style={[styles.pillText, { color: '#fff' }]}>OUT OF STOCK</Text></View>
          ) : null}
        </View>
      </View>
      <View style={styles.body}>
        <Text numberOfLines={1} style={[styles.category, { color: colors.textFaint }]}>{cactus.categoryName.toUpperCase()}</Text>
        <Txt variant="label" numberOfLines={2} style={styles.name}>{cactus.name}</Txt>
        {cactus.ratingCount > 0 && (
          <Txt variant="small" color={colors.gold}>★ {cactus.rating.toFixed(1)} <Txt variant="small">({cactus.ratingCount})</Txt></Txt>
        )}
        <View style={styles.footer}>
          <View style={{ flexShrink: 1 }}>
            {cactus.hasAuction && <Txt variant="small">starts at</Txt>}
            <Txt variant="title" bold color={soldOut ? colors.textMuted : colors.accentText}>{money(cactus.basePrice)}</Txt>
          </View>
          <View style={[styles.go, { backgroundColor: soldOut ? colors.textFaint : cactus.hasAuction ? colors.danger : colors.primary }]}>
            <Ionicons name={cactus.hasAuction ? 'hammer' : soldOut ? 'notifications' : 'arrow-forward'} size={16} color="#fff" />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card:     { flex: 1, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden', shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  image:    { width: '100%', aspectRatio: 4 / 3.4 },
  badges:   { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  pill:     { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, maxWidth: '75%' },
  pillText: { fontFamily: fonts.semibold, fontSize: 10 },
  body:     { padding: 12, gap: 3, flex: 1 },
  category: { fontFamily: fonts.bold, fontSize: 9.5, letterSpacing: 0.8 },
  name:     { minHeight: 38 },
  footer:   { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6, marginTop: 'auto', paddingTop: 6 },
  go:       { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
