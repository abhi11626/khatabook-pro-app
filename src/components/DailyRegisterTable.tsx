import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Transaction } from '../db/queries/transactions';
import { softDeleteTransaction } from '../db/queries/transactions';
import { useRoleStore } from '../state/role';
import { formatCurrency } from '../utils/format';

const columns = { description: { flex: 1.7 }, number: { flex: 1, textAlign: 'right' as const, fontVariant: ['tabular-nums'] as const } };

export function DailyRegisterTable({ transactions, workspaceId, hideEarnings = false }: { transactions: Transaction[]; workspaceId?: string; hideEarnings?: boolean }) {
  const role = useRoleStore((s) => s.profile?.role ?? 'member');
  const house = workspaceId === 'house_main' || hideEarnings;
  const earnings = transactions.filter((item) => item.type === 'earning');
  const expenses = transactions.filter((item) => item.type === 'expense');
  const cashIn = earnings.filter((i) => i.payment_mode === 'cash').reduce((s, i) => s + i.amount, 0);
  const onlineIn = earnings.filter((i) => i.payment_mode === 'online').reduce((s, i) => s + i.amount, 0);
  const cashExpenses = expenses.filter((i) => i.payment_mode === 'cash').reduce((s, i) => s + i.amount, 0);
  const onlineExpenses = expenses.filter((i) => i.payment_mode === 'online').reduce((s, i) => s + i.amount, 0);
  const netCash = cashIn - cashExpenses;
  const netOnline = onlineIn - onlineExpenses;
  const edit = (item: Transaction) => router.push({ pathname: '/modal/quick-add', params: { transactionId: item.id, entryDate: item.entry_date } });
  const remove = (item: Transaction) => Alert.alert('Soft-delete entry?', 'This entry will move to Recently Deleted.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => softDeleteTransaction(item.id, role) }]);
  const actions = (item: Transaction) => role === 'admin' ? Alert.alert(item.type === 'earning' ? 'Whole-Day Earning entry' : item.category_tag || 'Expense', item.note || formatCurrency(item.amount), [{ text: 'Cancel', style: 'cancel' }, { text: 'Edit', onPress: () => edit(item) }, { text: 'Soft-Delete', style: 'destructive', onPress: () => remove(item) }]) : undefined;
  const earningSummary = () => { if (role !== 'admin') return; Alert.alert('Individual earnings', earnings.map((i) => `${i.entry_date} · ${formatCurrency(i.amount)} · ${i.note || i.payment_mode}`).join('\n') || 'No earnings', [{ text: 'Close' }, ...earnings.slice(0, 3).map((item) => ({ text: `Edit ${formatCurrency(item.amount)}`, onPress: () => edit(item) }))]); };

  return <View style={styles.table}>
    <View style={styles.header}><Text style={[styles.description, columns.description]}>Entry</Text><Text style={[styles.column, columns.number]}>Cash (₹)</Text><Text style={[styles.column, columns.number]}>Online (₹)</Text><Text style={[styles.column, columns.number]}>Total (₹)</Text></View>
    {!house && <Pressable style={styles.row} onPress={earningSummary}><View style={[styles.description, columns.description]}><Text style={styles.bold}>Whole-Day Earning</Text><Text style={styles.muted}>{earnings.map((i) => i.note).filter(Boolean).join(' · ') || 'All earnings for the day'}</Text></View><Text style={[styles.column, columns.number]}>{formatCurrency(cashIn)}</Text><Text style={[styles.column, columns.number]}>{formatCurrency(onlineIn)}</Text><Text style={[styles.column, columns.number]}>{formatCurrency(cashIn + onlineIn)}</Text></Pressable>}
    {expenses.map((item) => <Pressable style={styles.row} key={item.id} onPress={() => actions(item)}><View style={[styles.description, columns.description]}><Text style={styles.bold}>{item.category_tag || 'Expense'}</Text><Text style={styles.muted}>{item.note || 'No note'} · [{item.created_by_role === 'admin' ? 'Me' : 'FM'}]</Text></View><Text style={[styles.column, columns.number]}>{item.payment_mode === 'cash' ? formatCurrency(item.amount) : '—'}</Text><Text style={[styles.column, columns.number]}>{item.payment_mode === 'online' ? formatCurrency(item.amount) : '—'}</Text><Text style={[styles.column, columns.number]}>{formatCurrency(item.amount)}</Text></Pressable>)}
    {!house && <View style={styles.footer}><Text style={[styles.bold, columns.description]}>Today's Net</Text><Text style={[styles.column, columns.number]}>{formatCurrency(netCash)}</Text><Text style={[styles.column, columns.number]}>{formatCurrency(netOnline)}</Text><Text style={[styles.column, columns.number]}>{formatCurrency(netCash + netOnline)}</Text></View>}
    {house && <View style={styles.totalFooter}><Text style={styles.totalLabel}>Today's Total Expenses</Text><Text style={styles.totalValue}>{formatCurrency(cashExpenses + onlineExpenses)}</Text></View>}
  </View>;
}

const styles = StyleSheet.create({
  table: { margin: 16, borderRadius: 14, overflow: 'hidden', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E2E8F0', elevation: 2 },
  header: { flexDirection: 'row', padding: 12, backgroundColor: '#E2E8F0' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  footer: { flexDirection: 'row', padding: 12, backgroundColor: '#EFF6FF' },
  totalFooter: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, backgroundColor: '#DBEAFE' },
  totalLabel: { flex: 1, color: '#1E3A8A', fontWeight: '900' },
  totalValue: { color: '#1E3A8A', fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  description: { paddingRight: 6 },
  column: { color: '#0F172A', fontSize: 16, fontWeight: '800', paddingHorizontal: 3 },
  bold: { fontWeight: '700', color: '#0F172A', fontSize: 16 },
  muted: { marginTop: 3, color: '#64748B', fontSize: 11 },
});
