import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useState } from 'react';
import { WorkspaceHeader } from '../../components/WorkspaceHeader';
import { QuickAddButton } from '../../components/QuickAddButton';
import { WORKSPACES } from '../../constants/workspaces';
import { getTransactions, searchTransactions } from '../../db/queries/transactions';

export default function TodayScreen() {
  const [term, setTerm] = useState('');
  const rows = term ? searchTransactions(term) : getTransactions();
  const earnings = getTransactions().filter((row) => row.type === 'earning');
  const expenses = getTransactions().filter((row) => row.type === 'expense');
  const cash = earnings.filter((row) => row.payment_mode === 'cash').reduce((sum, row) => sum + row.amount, 0);
  const online = earnings.filter((row) => row.payment_mode === 'online').reduce((sum, row) => sum + row.amount, 0);
  const totalExpenses = expenses.reduce((sum, row) => sum + row.amount, 0);
  return <View style={styles.page}><ScrollView contentContainerStyle={styles.content}>
    <WorkspaceHeader title="Today" color={WORKSPACES.shop_vastralaya.color} />
    <Text style={styles.subtitle}>Combined daily notebook · {new Date().toISOString().slice(0, 10)}</Text>
    <TextInput value={term} onChangeText={setTerm} placeholder="Search notes, categories, or exact amount" style={styles.search} />
    <View style={styles.cards}><Summary label="Cash In" value={cash} /><Summary label="Online In" value={online} /><Summary label="Expenses" value={totalExpenses} /></View>
    <Text style={styles.section}>{term ? 'Search results' : 'Today activity'}</Text>
    {rows.length === 0 ? <Text style={styles.empty}>No entries yet.</Text> : rows.map((row) => <View style={styles.activity} key={row.id}><Text style={styles.activityTitle}>{row.type === 'earning' ? 'Earning' : row.category_tag || 'Expense'} · ₹{row.amount.toFixed(2)}</Text><Text style={styles.activityMeta}>{row.workspace_id} · {row.note || 'No note'} · [{row.created_by_role === 'admin' ? 'Me' : 'FM'}]</Text></View>)}
  </ScrollView><QuickAddButton /></View>;
}
function Summary({ label, value }: { label: string; value: number }) { return <View style={styles.card}><Text style={styles.amount}>₹{value.toFixed(2)}</Text><Text style={styles.label}>{label}</Text></View>; }
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8FAFC' }, content: { flexGrow: 1 }, subtitle: { margin: 20, marginBottom: 0, color: '#475569' }, search: { margin: 20, marginBottom: 0, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, backgroundColor: '#FFF' }, cards: { flexDirection: 'row', gap: 10, padding: 20 }, card: { flex: 1, borderRadius: 12, padding: 12, backgroundColor: '#FFFFFF' }, amount: { fontSize: 17, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] }, label: { marginTop: 6, fontSize: 12, color: '#64748B' }, section: { marginHorizontal: 20, fontSize: 18, fontWeight: '700', color: '#0F172A' }, empty: { margin: 20, color: '#64748B' }, activity: { marginHorizontal: 20, marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: '#FFF' }, activityTitle: { fontWeight: '700', color: '#0F172A' }, activityMeta: { marginTop: 4, color: '#64748B', fontSize: 12 } });
