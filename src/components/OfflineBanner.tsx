// Small bar shown while the server can't be reached. It sits just below the
// screen header (so the Back button stays usable) and can be hidden with ✕
// until the next time the connection drops.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConnection } from '@/context/ConnectionContext';
import { fonts } from '@/lib/theme';

// Height of the navigation header under the status bar (Android 56, iOS 44, web 64)
const HEADER_HEIGHT = Platform.select({ ios: 44, android: 56, default: 64 });

export function OfflineBanner() {
  const { online, checking, retry } = useConnection();
  const insets = useSafeAreaInsets();
  const [hidden, setHidden] = useState(false);

  // Show again the next time we go offline
  useEffect(() => { if (online) setHidden(false); }, [online]);

  if (online || hidden) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + HEADER_HEIGHT + 4 }]}>
      <View style={styles.bar} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Text style={styles.icon}>📡</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>You're offline</Text>
          <Text style={styles.text}>Showing saved items. Cart, checkout and bids need a connection.</Text>
        </View>
        <Pressable onPress={retry} disabled={checking} hitSlop={8} accessibilityRole="button" accessibilityLabel="Retry connection">
          {checking ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.link}>Retry</Text>}
        </Pressable>
        <Pressable onPress={() => router.navigate({ pathname: '/profile', params: { section: 'server' } })} hitSlop={8}
          accessibilityRole="button" accessibilityLabel="Change server address">
          <Text style={styles.link}>Server</Text>
        </Pressable>
        <Pressable onPress={() => setHidden(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hide offline message">
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap:  { position: 'absolute', left: 8, right: 8, alignItems: 'center', zIndex: 1000 },
  bar:   { width: '100%', maxWidth: 720, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#7c2d12',
           borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6,
           shadowOffset: { width: 0, height: 2 }, elevation: 8 },
  icon:  { fontSize: 18 },
  title: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },
  text:  { color: '#fed7aa', fontFamily: fonts.regular, fontSize: 12 },
  link:  { color: '#fff', fontFamily: fonts.bold, fontSize: 12, textDecorationLine: 'underline' },
  close: { color: '#fed7aa', fontFamily: fonts.bold, fontSize: 15, paddingLeft: 2 },
});
