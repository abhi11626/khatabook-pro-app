import '../db/client';
import { Stack } from 'expo-router';
import { AppLockGate } from '../components/AppLockGate';

export default function RootLayout() {
  return (
    <AppLockGate>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal/quick-add" options={{ presentation: 'modal', title: 'Quick Add' }} />
        <Stack.Screen name="modal/history-range" options={{ presentation: 'modal', title: 'History' }} />
        <Stack.Screen name="modal/vendor-detail" options={{ presentation: 'modal', title: 'Vendor Khata' }} />
        <Stack.Screen name="modal/worker-detail" options={{ presentation: 'modal', title: 'Worker' }} />
      </Stack>
    </AppLockGate>
  );
}
