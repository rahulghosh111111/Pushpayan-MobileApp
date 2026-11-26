// Bottom tab bar. The Admin tab only appears for admin accounts and the
// Deliveries tab only for delivery staff.
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Text, View, type ColorValue } from 'react-native';
import { BrandMark } from '@/components/BrandMark';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { fonts } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Logo + name in the green top bar of the Home tab
function BrandTitle() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <BrandMark size={34} />
      <View>
        <Text style={{ fontFamily: fonts.bold, fontSize: 17, letterSpacing: 2.2, color: '#ffffff' }}>PUSHPAYAN</Text>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 9, letterSpacing: 4.5, color: '#A8C9B5', marginTop: -2 }}>NURSERY</Text>
      </View>
    </View>
  );
}
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) =>
  <Ionicons name={name} color={color as string} size={size} />;

export default function TabLayout() {
  const { colors } = useTheme();
  const { isAdmin, isDelivery } = useAuth();
  const { totalItems } = useCart();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor:   colors.onBrand,
        tabBarInactiveTintColor: colors.onBrandMuted,
        tabBarStyle:             { backgroundColor: colors.brandDark, borderTopColor: 'rgba(255,255,255,0.1)' },
        tabBarLabelStyle:        { fontFamily: fonts.medium, fontSize: 11 },
        headerStyle:             { backgroundColor: colors.brandDark },
        headerTitleStyle:        { fontFamily: fonts.display, fontSize: 22, color: colors.onBrand },
        headerShadowVisible:     false,
        sceneStyle:              { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="index"    options={{ title: 'Pushpayan',     tabBarLabel: 'Home',     tabBarIcon: icon('leaf-outline'),
                                              headerTitle: () => <BrandTitle /> }} />
      <Tabs.Screen name="auctions" options={{ title: 'Live Auctions', tabBarLabel: 'Auctions', tabBarIcon: icon('hammer-outline') }} />
      <Tabs.Screen name="cart"     options={{ title: 'My Cart',       tabBarLabel: 'Cart',     tabBarIcon: icon('cart-outline'),
                                              tabBarBadge: totalItems > 0 ? totalItems : undefined,
                                              tabBarBadgeStyle: { backgroundColor: colors.accent, fontFamily: fonts.semibold } }} />
      <Tabs.Screen name="profile"  options={{ title: 'Profile',       tabBarLabel: 'Profile',  tabBarIcon: icon('person-outline') }} />
      <Tabs.Screen name="deliveries" options={{ title: 'My Deliveries', tabBarLabel: 'Deliveries', tabBarIcon: icon('bicycle-outline'),
                                              ...(isDelivery ? {} : { href: null }) }} />
      <Tabs.Screen name="admin"    options={{ title: 'Admin',         tabBarLabel: 'Admin',    tabBarIcon: icon('settings-outline'),
                                              ...(isAdmin ? {} : { href: null }) }} />
    </Tabs>
  );
}
