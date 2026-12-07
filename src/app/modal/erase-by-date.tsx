import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { db } from '../../db/client';
import { syncNow } from '../../db/syncEngine';
import { bumpDataVersion } from '../../state/data';
import { useRoleStore } from '../../state/role';
import { clampToToday, getLocalToday } from '../../utils/date';

export default function EraseByDateModal() {
  const role = useRoleStore((s) => s.profile?.role ?? 'member');
  const [from, setFrom] = useState(getLocalToday());
  const [to, setTo] = useState(getLocalToday());
  const [workspace, setWorkspace] = useState('all');
  const [permanent, setPermanent] = useState(false);
  if (role !== 'admin') return <View style={styles.page}><Text>Admin access required.</Text></View>;
  const filter = workspace === 'all' ? '' : ' AND workspace_id = ?';
  const args = workspace === 'all' ? [clampToToday(from), clampToToday(to)] : [clampToToday(from), clampToToday(to), workspace];
  const count = Number(db.getFirstSync<{ count: number }>(`SELECT COUNT(*) AS count FROM transactions WHERE is_deleted = 0 AND entry_date >= ? AND entry_date <= ?${filter}`, ...args)?.count ?? 0);
  const erase = () => {
    const now = new Date().toISOString();
    const dateArgs = [clampToToday(from), clampToToday(to)];
    const workspaceArgs = workspace === 'all' ? [] : [workspace];
    const workspaceFilter = (column: string) => workspace === 'all' ? '' : ` AND ${column} = ?`;
    db.withTransactionSync(() => {
      db.runSync(`UPDATE transactions SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE is_deleted = 0 AND entry_date >= ? AND entry_date <= ?${workspaceFilter('workspace_id')}`, now, ...dateArgs, ...workspaceArgs);
      db.runSync(`UPDATE vendor_ledger SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE is_deleted = 0 AND entry_date >= ? AND entry_date <= ?${workspaceFilter('shop_id')}`, now, ...dateArgs, ...workspaceArgs);
      db.runSync(`UPDATE worker_attendance SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE is_deleted = 0 AND attendance_date >= ? AND attendance_date <= ?${workspaceFilter('shop_id')}`, now, ...dateArgs, ...workspaceArgs);
      db.runSync(`UPDATE worker_ledger SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE is_deleted = 0 AND entry_date >= ? AND entry_date <= ?${workspaceFilter('shop_id')}`, now, ...dateArgs, ...workspaceArgs);
    });
    bumpDataVersion();
    void syncNow();
    router.back();
  };
  return <View style={styles.page}><Text style={styles.title}>Erase Data by Date</Text><TextInput value={from} onChangeText={(v) => setFrom(clampToToday(v))} placeholder="From YYYY-MM-DD" style={styles.input} /><TextInput value={to} onChangeText={(v) => setTo(clampToToday(v))} placeholder="To YYYY-MM-DD" style={styles.input} /><View style={styles.row}>{['all', 'shop_vastralaya', 'shop_sarees', 'gym_alpha', 'house_main'].map((item) => <Pressable key={item} style={[styles.chip, workspace === item && styles.active]} onPress={() => setWorkspace(item)}><Text>{item === 'all' ? 'All Workspaces' : item}</Text></Pressable>)}</View><Pressable style={styles.chip} onPress={() => setPermanent(!permanent)}><Text>{permanent ? '✓ ' : ''}Permanent Erase (online only)</Text></Pressable><Text style={styles.count}>{count} matching active transaction{count === 1 ? '' : 's'}</Text><Pressable style={styles.erase} onPress={erase}><Text style={styles.white}>Move {count} row{count === 1 ? '' : 's'} to Recycle Bin</Text></Pressable></View>;
}

const styles = StyleSheet.create({ page: { flex: 1, padding: 20, gap: 14, backgroundColor: '#F1F5F9' }, title: { fontSize: 26, fontWeight: '800' }, input: { padding: 14, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, backgroundColor: '#FFF' }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { padding: 10, borderRadius: 10, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#CBD5E1' }, active: { backgroundColor: '#DBEAFE' }, count: { fontWeight: '800' }, erase: { padding: 15, borderRadius: 10, backgroundColor: '#991B1B', alignItems: 'center' }, white: { color: '#FFF', fontWeight: '800' } });
