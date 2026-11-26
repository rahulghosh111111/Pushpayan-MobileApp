// The Pushpayan flower mark in a round off-white badge, so it reads well on
// the dark green top bar and in dark mode. Same artwork as the website's logo.
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';

const MARK = require('../../assets/brand/pushpayan-mark.png');

export function BrandMark({ size = 40, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const pad = Math.round(size * 0.1);
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, padding: pad, backgroundColor: '#F8F9F6' }, style]}
      accessibilityRole="image" accessibilityLabel="Pushpayan Nursery">
      <Image source={MARK} style={{ width: size - pad * 2, height: size - pad * 2 }} resizeMode="contain" />
    </View>
  );
}
