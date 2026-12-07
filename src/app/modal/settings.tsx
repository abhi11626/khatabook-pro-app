import { useEffect } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useRoleStore } from '../../state/role';
import { db } from '../../db/client';
import { useAppStore } from '../../state/data';
import { useAppLockStore } from '../../state/appLock';
import { pauseSync, resumeSync } from '../../db/syncEngine';

const TABLES = ['transactions', 'vendor_ledger', 'vendors', 'worker_settlements', 'worker_ledger', 'worker_attendance', 'workers'] as const;

export default function SettingsModal() {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, StatusBar.currentHeight ?? 24) + 8;
  const profile = useRoleStore((s) => s.profile);
  const appLockEnabled = useAppLockStore((s) => s.enabled);
  const appLockHydrated = useAppLockStore((s) => s.hydrated);
  const hydrateAppLock = useAppLockStore((s) => s.hydrate);
  const setAppLockEnabled = useAppLockStore((s) => s.setEnabled);

  useEffect(() => {
    if (!appLockHydrated) void hydrateAppLock();
  }, [appLockHydrated, hydrateAppLock]);

  const toggleAppLock = async (nextValue: boolean) => {
    if (!nextValue) {
      await setAppLockEnabled(false);
      return;
    }
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Enable App Lock',
        disableDeviceFallback: false,
      });
      if (result.success) {
        await setAppLockEnabled(true);
      } else {
        Alert.alert('App Lock not enabled', 'Confirm your fingerprint or device PIN to enable App Lock.');
      }
    } catch (error) {
      Alert.alert('App Lock not enabled', error instanceof Error ? error.message : 'Authentication failed.');
    }
  };

  const wipe = async () => {
    pauseSync();
    try {
      const net = await NetInfo.fetch();
      const session = await supabase.auth.getSession();
      const cloudCleared = Boolean(net.isConnected && profile?.role === 'admin' && session.data.session);
      if (cloudCleared) for (const table of TABLES) {
        const { error } = await supabase.from(table).delete().not('id', 'is', null);
        if (error) throw new Error(`${table}: ${error.message}`);
      }
      db.withTransactionSync(() => { for (const table of TABLES) db.runSync(`DELETE FROM ${table}`); });
      await AsyncStorage.removeItem('khatabook.last_pulled_at');
      useAppStore.getState().resetCachedData();
      resumeSync();
      Alert.alert('Data cleared', `${cloudCleared ? 'Local and cloud' : 'Local'} data cleared successfully.`, [{ text: 'OK', onPress: () => router.replace('/(tabs)' as never) }]);
    } catch (error) {
      resumeSync();
      Alert.alert('Clear failed', error instanceof Error ? error.message : String(error));
    }
  };

  const clearAll = () => {
    if (profile?.role !== 'admin') return;
    Alert.alert(
      'Warning: Permanent Data Wipe',
      'This will permanently erase ALL live transactions, vendors, workers, attendance, and salary records from BOTH this phone and Supabase cloud. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => Alert.alert(
            'Final Confirmation',
            'All business records for Avantika Vastralaya, Avantika Sarees, Gym, House, and Workers will be permanently deleted for all users. Are you completely sure?',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Yes, Erase Everything', style: 'destructive', onPress: () => void wipe() },
            ],
          ),
        },
      ],
    );
  };
  const signOut = async () => {
    await supabase.auth.signOut();
    await useRoleStore.getState().clearProfile();
    router.replace('/login' as never);
  };

  return <ScrollView contentContainerStyle={[styles.page, { paddingTop: topPadding, paddingBottom: insets.bottom + 24 }]}>
    <Text style={styles.title}>Settings</Text>
    <Text style={styles.info}>{profile?.name} · {profile?.role}</Text>
    <View style={styles.lockCard}>
      <View style={styles.lockCopy}><Text style={styles.lockTitle}>App Lock</Text><Text style={styles.lockDescription}>Require fingerprint or device PIN when opening KhataBook Pro.</Text></View>
      <Switch accessibilityLabel="App Lock Fingerprint or PIN" value={appLockEnabled} disabled={!appLockHydrated} onValueChange={(value) => void toggleAppLock(value)} trackColor={{ false: '#CBD5E1', true: '#93C5FD' }} thumbColor={appLockEnabled ? '#1E3A8A' : '#F8FAFC'} />
    </View>
    {profile?.role === 'admin' ? <Pressable style={styles.button} onPress={() => router.push('/modal/recycle-bin' as never)}><Text style={styles.buttonText}>Recently Deleted</Text></Pressable> : null}
    {profile?.role === 'admin' ? <Pressable style={styles.button} onPress={() => router.push('/modal/erase-by-date' as never)}><Text style={styles.buttonText}>Erase Data by Date</Text></Pressable> : null}
    {profile?.role === 'admin' ? <Pressable style={styles.danger} onPress={clearAll}><Text style={styles.dangerText}>Reset All Ledger Data (Phone + Cloud)</Text></Pressable> : null}
    <Pressable style={styles.out} onPress={() => void signOut()}><Text style={styles.outText}>Sign Out</Text></Pressable>
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { padding: 24, gap: 14, backgroundColor: '#F1F5F9', flexGrow: 1 },
  title: { color: '#0F172A', fontSize: 28, fontWeight: '800' },
  info: { color: '#64748B' },
  lockCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 12, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#CBD5E1' },
  lockCopy: { flex: 1, gap: 4 },
  lockTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800' },
  lockDescription: { color: '#475569', lineHeight: 19 },
  button: { padding: 15, borderRadius: 10, backgroundColor: '#1E3A8A' },
  buttonText: { color: '#FFF', fontWeight: '800', textAlign: 'center' },
  danger: { padding: 15, borderRadius: 10, backgroundColor: '#FEE2E2' },
  dangerText: { color: '#991B1B', fontWeight: '800', textAlign: 'center' },
  out: { padding: 15, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, backgroundColor: '#FFF' },
  outText: { color: '#0F172A', textAlign: 'center', fontWeight: '800' },
});
