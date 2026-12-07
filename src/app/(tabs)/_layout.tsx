import { TopTabs } from 'expo-router/js-top-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const icons = { index: 'today-outline', shops: 'storefront-outline', gym: 'fitness-outline', house: 'home-outline', workers: 'people-outline' } as const;
export default function TabsLayout() {
  const insets = useSafeAreaInsets(); const bottomInset = Math.max(insets.bottom, 10);
  return <TopTabs tabBarPosition="bottom" screenOptions={({ route }) => ({ swipeEnabled: true, tabBarShowIcon: true, tabBarActiveTintColor: '#1E3A8A', tabBarInactiveTintColor: '#64748B', tabBarIndicatorStyle: { backgroundColor: '#1E3A8A', height: 3, top: 0 }, tabBarStyle: { backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0', height: 60 + bottomInset, paddingBottom: bottomInset }, tabBarLabelStyle: { fontSize: 11, fontWeight: '800', textTransform: 'none' }, tabBarIcon: ({ color }) => <Ionicons name={icons[route.name as keyof typeof icons] ?? 'ellipse-outline'} size={20} color={String(color)} /> })}>
    <TopTabs.Screen name="index" options={{ title: 'Today' }} />
    <TopTabs.Screen name="shops" options={{ title: 'Shops' }} />
    <TopTabs.Screen name="gym" options={{ title: 'Gym' }} />
    <TopTabs.Screen name="house" options={{ title: 'House' }} />
    <TopTabs.Screen name="workers" options={{ title: 'Workers' }} />
  </TopTabs>;
}
