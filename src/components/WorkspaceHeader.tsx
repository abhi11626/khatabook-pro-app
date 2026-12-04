import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoleStore } from '../state/role';
import { router } from 'expo-router';
import type { WorkspaceId } from '../constants/workspaces';

export function WorkspaceHeader({ title, color, workspaceId }: { title: string; color: string; workspaceId?: WorkspaceId }) {
  const { role, setRole } = useRoleStore();
  return (
    <View style={[styles.container, { borderBottomColor: color }]}>
      <View style={styles.topLine}><Text style={styles.title}>{title}</Text>{workspaceId ? <Pressable onPress={() => router.push({ pathname: '/modal/history-range', params: { workspaceId } })}><Text style={[styles.history, { color }]}>History</Text></Pressable> : null}</View>
      <Pressable style={[styles.pill, { backgroundColor: color }]} onPress={() => setRole(role === 'admin' ? 'member' : 'admin')}>
        <Text style={styles.pillText}>{role === 'admin' ? 'Admin [Me]' : 'Family Member [FM]'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10, borderBottomWidth: 3, paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#FFFFFF' },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: '#0F172A' },
  history: { fontWeight: '800' },
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
