// A product photo with a friendly placeholder picture (by category) when there
// is no image or it fails to load.
import { useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/context/ThemeContext';
import { categoryEmoji } from '@/lib/categoryEmoji';
import { mediaUrl } from '@/lib/config';

export function CactusImage({ url, style, emojiSize = 40, category }: {
  url: string | null | undefined; style?: StyleProp<ViewStyle>; emojiSize?: number; category?: string | null;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(url);
  return (
    <View style={[styles.box, { backgroundColor: colors.imageBg }, style]}>
      {src && !failed ? (
        <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        <Text style={{ fontSize: emojiSize }}>{categoryEmoji(category)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
