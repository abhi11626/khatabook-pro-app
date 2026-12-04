import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#1E3A8A' }}>
    <Tabs.Screen name="index" options={{ title: 'Today' }} />
    <Tabs.Screen name="shops" options={{ title: 'Shops' }} />
    <Tabs.Screen name="gym" options={{ title: 'Gym' }} />
    <Tabs.Screen name="house" options={{ title: 'House' }} />
    <Tabs.Screen name="workers" options={{ title: 'Workers' }} />
  </Tabs>;
}
