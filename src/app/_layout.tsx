// Root of the app: loads fonts, keeps the splash screen up until ready,
// wraps everything in the app-wide providers and defines the screen stack.
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, useFonts } from '@expo-google-fonts/dm-sans';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { StoreConfigProvider } from '@/context/StoreConfigContext';
import { PaymentProvider } from '@/payments/PaymentContext';
import { ConnectionProvider } from '@/context/ConnectionContext';
import { OfflineBanner } from '@/components/OfflineBanner';
import { loadServerOverride } from '@/lib/config';
import { fonts } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSerifDisplay_400Regular,
  });
  // The server address chosen in Profile → Server must be known before any request
  const [serverReady, setServerReady] = useState(false);
  useEffect(() => { loadServerOverride().finally(() => setServerReady(true)); }, []);

  const ready = (loaded || !!error) && serverReady;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // If fonts fail to load the app still works with the system font
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <ConnectionProvider>
            <StoreConfigProvider>
              <AuthProvider>
                <CartProvider>
                  <PaymentProvider>
                    <RootStack />
                    <OfflineBanner />
                  </PaymentProvider>
                </CartProvider>
              </AuthProvider>
            </StoreConfigProvider>
          </ConnectionProvider>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { colors } = useTheme();
  return (
    <>
      {/* light status bar text on the dark green top bar */}
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle:         { backgroundColor: colors.brandDark },
          headerTintColor:     colors.onBrand,
          headerTitleStyle:    { fontFamily: fonts.semibold, color: colors.onBrand },
          headerShadowVisible: false,
          contentStyle:        { backgroundColor: colors.background },
          headerBackTitle:     'Back',
        }}>
        <Stack.Screen name="(tabs)"            options={{ headerShown: false }} />
        <Stack.Screen name="cactus/[id]"       options={{ title: 'Details' }} />
        <Stack.Screen name="checkout"          options={{ title: 'Checkout' }} />
        <Stack.Screen name="order/[id]"        options={{ title: 'Order' }} />
        <Stack.Screen name="track/[id]"        options={{ title: 'Track order' }} />
        <Stack.Screen name="admin/order/[id]"  options={{ title: 'Order' }} />
        <Stack.Screen name="admin/delivery-staff" options={{ title: 'Delivery staff' }} />
        <Stack.Screen name="auth/google"       options={{ title: 'Signing in', headerShown: false }} />
        <Stack.Screen name="login"             options={{ title: 'Welcome', presentation: 'modal' }} />
        <Stack.Screen name="admin/cactus-form" options={{ title: 'Product' }} />
        <Stack.Screen name="+not-found"        options={{ title: 'Not found' }} />
      </Stack>
    </>
  );
}
