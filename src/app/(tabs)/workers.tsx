import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { WorkspaceHeader } from '../../components/WorkspaceHeader';
import { WORKSPACES } from '../../constants/workspaces';
import { getWorkers } from '../../db/queries/workers';
import { useRoleStore } from '../../state/role';
import { useAppStore } from '../../state/data';

export default function WorkersScreen() {
  const dataVersion = useAppStore((state) => state.dataVersion); const [workers, setWorkers] = useState(() => getWorkers()); const role = useRoleStore((state) => state.profile?.role ?? 'member'); const reload = useCallback(() => setWorkers(getWorkers()), []); useEffect(reload, [reload, dataVersion]); useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return <View style={styles.page}><WorkspaceHeader title="Workers" color={WORKSPACES.workers_shared.color} /><ScrollView><View style={styles.header}><Text style={styles.subtitle}>Shared staff pool · Vastralaya + Sarees</Text>{role === 'admin' ? <Pressable onPress={() => router.push('/modal/worker-detail')}><Text style={styles.add}>＋ Add Worker</Text></Pressable> : null}</View>{workers.length === 0 ? <Text style={styles.empty}>No workers yet.</Text> : workers.map((worker) => <Pressable key={worker.id} style={styles.worker} onPress={() => router.push({ pathname: '/modal/worker-detail', params: { workerId: worker.id } })}><View><Text style={styles.name}>{worker.name}</Text><Text style={styles.muted}>Salary ₹{worker.base_monthly_salary.toFixed(2)} · Opening loan ₹{worker.opening_carry_forward.toFixed(2)}</Text></View><Text style={styles.balance}>Loan ₹{worker.carry_forward_balance.toFixed(2)}</Text></Pressable>)}</ScrollView></View>;
}
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8FAFC' }, header: { padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, subtitle: { color: '#475569' }, add: { color: '#4C1D95', fontWeight: '800' }, empty: { margin: 16, color: '#64748B' }, worker: { marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 10, backgroundColor: '#FFF', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, name: { fontWeight: '800', color: '#0F172A' }, muted: { marginTop: 4, color: '#64748B', fontSize: 12 }, balance: { color: '#4C1D95', fontWeight: '800' } });
