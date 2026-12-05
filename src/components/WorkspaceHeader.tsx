import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoleStore } from '../state/role';
import { router } from 'expo-router';
import type { WorkspaceId } from '../constants/workspaces';
import { syncNow, useSyncStore } from '../db/syncEngine';

export function WorkspaceHeader({ title, color, workspaceId }: { title: string; color: string; workspaceId?: WorkspaceId }) {
  const profile = useRoleStore((state) => state.profile); const { status, pendingCount } = useSyncStore();
  return (
    <View style={[styles.container, { borderBottomColor: color }]}>
      <View style={styles.topLine}><Text style={styles.title}>{title}</Text>{workspaceId ? <Pressable onPress={() => router.push({ pathname: '/modal/history-range', params: { workspaceId } })}><Text style={[styles.history, { color }]}>History</Text></Pressable> : null}</View>
      <View style={styles.actions}><SyncStatusBadge status={status} pendingCount={pendingCount} /><Pressable onPress={() => void syncNow()}><Text style={[styles.history, { color }]}>↻</Text></Pressable><Pressable onPress={() => router.push('/modal/settings' as never)}><Text style={[styles.history, { color }]}>Settings</Text></Pressable></View>
      <View style={[styles.pill, { backgroundColor: color }]}><Text style={styles.pillText}>{profile?.name ?? 'Offline'} [{profile?.badge_label ?? 'FM'}]</Text></View>
    </View>
  );
}
export function SyncStatusBadge({ status, pendingCount }: { status: 'synced' | 'syncing' | 'offline'; pendingCount: number }) { return <Text style={styles.sync}>{status === 'syncing' ? 'Syncing...' : status === 'offline' ? `Offline (${pendingCount} pending)` : 'Synced ✓'}</Text>; }

const styles = StyleSheet.create({
  container: { gap: 10, borderBottomWidth: 3, paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#FFFFFF' },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: '#0F172A' },
  history: { fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 14, alignItems: 'center' }, sync: { color: '#475569', fontSize: 12, fontWeight: '700' }, pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
