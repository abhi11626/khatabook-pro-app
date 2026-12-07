import '../db/client';
import { Stack, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { useRoleStore } from '../state/role';
import { startSyncEngine } from '../db/syncEngine';
import { LaunchSplash } from '../components/LaunchSplash';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppLockGate } from '../components/AppLockGate';
import { useAppLockStore } from '../state/appLock';

export default function RootLayout() {
  const { profile, hydrated, hydrate } = useRoleStore();
  const segments = useSegments();
  const [launching, setLaunching] = useState(true);
  const appLockEnabled = useAppLockStore((s) => s.enabled);
  const appLockHydrated = useAppLockStore((s) => s.hydrated);
  const hydrateAppLock = useAppLockStore((s) => s.hydrate);
  useEffect(() => { void hydrate(); void hydrateAppLock(); const stop = startSyncEngine(); return stop; }, [hydrate, hydrateAppLock]);
  const shouldLock = appLockHydrated && !launching && hydrated && Boolean(profile) && String(segments[0]) !== 'login';
  return (
    <SafeAreaProvider>
      <StatusBar style={launching || !hydrated ? 'light' : 'dark'} />
      {shouldLock ? <AppLockGate enabled={appLockEnabled}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="modal/quick-add" options={{ presentation: 'modal', title: 'Quick Add' }} />
          <Stack.Screen name="modal/history-range" options={{ presentation: 'modal', title: 'History' }} />
          <Stack.Screen name="modal/vendor-detail" options={{ presentation: 'modal', title: 'Vendor Khata' }} />
          <Stack.Screen name="modal/worker-detail" options={{ presentation: 'modal', title: 'Worker' }} />
          <Stack.Screen name="modal/settings" options={{ presentation: 'modal', title: 'Settings' }} />
          <Stack.Screen name="modal/recycle-bin" options={{ presentation: 'modal', title: 'Recycle Bin' }} />
          <Stack.Screen name="modal/erase-by-date" options={{ presentation: 'modal', title: 'Erase Data by Date' }} />
          <Stack.Screen name="modal/worker-settle" options={{ presentation: 'modal', title: 'Settle Salary' }} />
        </Stack>
      </AppLockGate> : <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal/quick-add" options={{ presentation: 'modal', title: 'Quick Add' }} />
        <Stack.Screen name="modal/history-range" options={{ presentation: 'modal', title: 'History' }} />
        <Stack.Screen name="modal/vendor-detail" options={{ presentation: 'modal', title: 'Vendor Khata' }} />
        <Stack.Screen name="modal/worker-detail" options={{ presentation: 'modal', title: 'Worker' }} />
        <Stack.Screen name="modal/settings" options={{ presentation: 'modal', title: 'Settings' }} />
        <Stack.Screen name="modal/recycle-bin" options={{ presentation: 'modal', title: 'Recycle Bin' }} />
        <Stack.Screen name="modal/erase-by-date" options={{ presentation: 'modal', title: 'Erase Data by Date' }} />
        <Stack.Screen name="modal/worker-settle" options={{ presentation: 'modal', title: 'Settle Salary' }} />
      </Stack>}
      {launching || !hydrated ? <LaunchSplash onDone={() => setLaunching(false)} /> : null}
      {!launching && hydrated && !profile && String(segments[0]) !== 'login' ? <Redirect href={'/login' as never} /> : null}
    </SafeAreaProvider>
  );
}
