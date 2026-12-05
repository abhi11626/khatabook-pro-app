import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useRoleStore } from '../../state/role';
import { db } from '../../db/client';
import { useAppStore } from '../../state/data';
import { pauseSync, resumeSync } from '../../db/syncEngine';
const TABLES = ['transactions', 'vendor_ledger', 'vendors', 'worker_settlements', 'worker_ledger', 'worker_attendance', 'workers'] as const;
function localCounts() { return TABLES.map((table) => `${table}: ${Number(db.getFirstSync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`)?.count ?? 0)}`).join(', '); }
export default function SettingsModal() {
  const profile = useRoleStore((state) => state.profile); const clearAll = () => { if (profile?.role !== 'admin') return; Alert.alert('Clear all demo data?', 'This permanently clears local phone data and signed-in admin cloud data.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear All', style: 'destructive', onPress: () => { void wipe(); } }]); };
  const wipe = async () => { pauseSync(); try { const net = await NetInfo.fetch(); const session = await supabase.auth.getSession(); const cloudCleared = Boolean(net.isConnected && profile?.role === 'admin' && session.data.session); if (cloudCleared) { for (const table of TABLES) { const { error } = await supabase.from(table).delete().not('id', 'is', null); if (error) throw new Error(`${table}: ${error.message}`); } } db.withTransactionSync(() => { for (const table of TABLES) db.runSync(`DELETE FROM ${table}`); }); await AsyncStorage.removeItem('khatabook.last_pulled_at'); useAppStore.getState().resetCachedData(); const counts = localCounts(); resumeSync(); Alert.alert('Data cleared', `${cloudCleared ? 'Local and cloud' : 'Local'} data cleared successfully. Live local row counts: ${counts}`); } catch (error) { resumeSync(); Alert.alert('Clear failed', error instanceof Error ? error.message : String(error)); } };
  const signOut = async () => { await supabase.auth.signOut(); await useRoleStore.getState().clearProfile(); router.replace('/login' as never); };
  return <ScrollView contentContainerStyle={styles.page}><Text style={styles.title}>Settings</Text><Text style={styles.info}>{profile?.name} · {profile?.role}</Text>{profile?.role === 'admin' ? <Pressable style={styles.button} onPress={() => router.push('/modal/recycle-bin' as never)}><Text style={styles.buttonText}>Recently Deleted</Text></Pressable> : null}{profile?.role === 'admin' ? <Pressable style={styles.danger} onPress={clearAll}><Text style={styles.dangerText}>Clear All Demo Data (Phone + Cloud)</Text></Pressable> : null}<Pressable style={styles.out} onPress={() => void signOut()}><Text style={styles.outText}>Sign Out</Text></Pressable></ScrollView>;
}
const styles = StyleSheet.create({ page: { padding: 24, gap: 14, backgroundColor: '#F8FAFC', flexGrow: 1 }, title: { fontSize: 28, fontWeight: '800' }, info: { color: '#64748B' }, button: { padding: 15, borderRadius: 10, backgroundColor: '#1E3A8A' }, buttonText: { color: '#FFF', fontWeight: '800', textAlign: 'center' }, danger: { padding: 15, borderRadius: 10, backgroundColor: '#FEE2E2' }, dangerText: { color: '#991B1B', fontWeight: '800', textAlign: 'center' }, out: { padding: 15, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1' }, outText: { textAlign: 'center', fontWeight: '800' } });
