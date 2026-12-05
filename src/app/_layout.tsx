import '../db/client';
import { Stack, useSegments } from 'expo-router';
import { AppLockGate } from '../components/AppLockGate';
import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { useRoleStore } from '../state/role';
import { startSyncEngine } from '../db/syncEngine';

export default function RootLayout() {
  const { profile, hydrated, hydrate } = useRoleStore();
  const segments = useSegments();
  useEffect(() => { void hydrate(); const stop = startSyncEngine(); return stop; }, [hydrate]);
  if (!hydrated) return null;
  if (!profile && String(segments[0]) !== 'login') return <Redirect href={'/login' as never} />;
  return (
    <AppLockGate>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal/quick-add" options={{ presentation: 'modal', title: 'Quick Add' }} />
        <Stack.Screen name="modal/history-range" options={{ presentation: 'modal', title: 'History' }} />
        <Stack.Screen name="modal/vendor-detail" options={{ presentation: 'modal', title: 'Vendor Khata' }} />
        <Stack.Screen name="modal/worker-detail" options={{ presentation: 'modal', title: 'Worker' }} />
        <Stack.Screen name="modal/settings" options={{ presentation: 'modal', title: 'Settings' }} />
        <Stack.Screen name="modal/recycle-bin" options={{ presentation: 'modal', title: 'Recycle Bin' }} />
        <Stack.Screen name="modal/worker-settle" options={{ presentation: 'modal', title: 'Settle Salary' }} />
      </Stack>
    </AppLockGate>
  );
}
