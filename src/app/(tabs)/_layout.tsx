// Bottom tab bar. The Admin tab only appears for admin accounts.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { fonts } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) =>
  <Ionicons name={name} color={color as string} size={size} />;

export default function TabLayout() {
  const { colors } = useTheme();
  const { isAdmin } = useAuth();
  const { totalItems } = useCart();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor:   colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle:             { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle:        { fontFamily: fonts.medium, fontSize: 11 },
        headerStyle:             { backgroundColor: colors.card },
        headerTitleStyle:        { fontFamily: fonts.display, fontSize: 22, color: colors.text },
        headerShadowVisible:     false,
        sceneStyle:              { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index"    options={{ title: 'CactusMart',    tabBarLabel: 'Home',     tabBarIcon: icon('leaf-outline') }} />
      <Tabs.Screen name="auctions" options={{ title: 'Live Auctions', tabBarLabel: 'Auctions', tabBarIcon: icon('hammer-outline') }} />
      <Tabs.Screen name="cart"     options={{ title: 'My Cart',       tabBarLabel: 'Cart',     tabBarIcon: icon('cart-outline'),
                                              tabBarBadge: totalItems > 0 ? totalItems : undefined,
                                              tabBarBadgeStyle: { backgroundColor: colors.primary, fontFamily: fonts.semibold } }} />
      <Tabs.Screen name="profile"  options={{ title: 'Profile',       tabBarLabel: 'Profile',  tabBarIcon: icon('person-outline') }} />
      <Tabs.Screen name="admin"    options={{ title: 'Admin',         tabBarLabel: 'Admin',    tabBarIcon: icon('settings-outline'),
                                              ...(isAdmin ? {} : { href: null }) }} />
    </Tabs>
  );
}
