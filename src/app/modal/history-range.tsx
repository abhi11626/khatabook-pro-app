import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { DateRangeBar } from '../../components/DateRangeBar';
import { getLocalToday, shiftDate } from '../../utils/date';
import { getDateRangeTransactions, getDateTotals } from '../../db/queries/transactions';
import type { WorkspaceId } from '../../constants/workspaces';
import { shareCsv, sharePdf, workspaceStatementCsv, workspaceStatementHtml } from '../../utils/exportGenerator';

export default function HistoryRangeModal() {
  const { workspaceId } = useLocalSearchParams<{ workspaceId?: WorkspaceId }>(); const id = workspaceId ?? 'shop_vastralaya'; const now = new Date();
  const [from, setFrom] = useState(shiftDate(getLocalToday(), -6)); const [to, setTo] = useState(getLocalToday());
  const rows = useMemo(() => getDateTotals(getDateRangeTransactions(from, to, workspaceId)), [from, to, workspaceId]);
  const preset = (value: '7d' | 'month' | 'lastMonth') => { const current = getLocalToday(); const [year, month] = current.split('-').map(Number); if (value === '7d') setFrom(shiftDate(current, -6)); else if (value === 'month') setFrom(`${year}-${String(month).padStart(2, '0')}-01`); else setFrom(`${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, '0')}-01`); setTo(value === 'lastMonth' ? shiftDate(`${year}-${String(month).padStart(2, '0')}-01`, -1) : current); };
  return <ScrollView style={styles.page}><Text style={styles.title}>Date Range History</Text><DateRangeBar from={from} to={to} setFrom={setFrom} setTo={setTo} onPreset={preset} /><View style={styles.actions}><Pressable style={styles.button} onPress={() => void sharePdf(workspaceStatementHtml(id, from, to, rows), 'Workspace statement')}><Text style={styles.buttonText}>Download / Share PDF</Text></Pressable><Pressable style={styles.button} onPress={() => void shareCsv(workspaceStatementCsv(id, from, to, rows), `${id}-${from}-to-${to}.csv`)}><Text style={styles.buttonText}>Export CSV</Text></Pressable></View>{rows.length === 0 ? <Text style={styles.empty}>No entries in this date range.</Text> : rows.map((row) => <View style={styles.row} key={row.date}><Text style={styles.date}>{row.date}</Text><Text>Cash ₹{row.cash.toFixed(2)}</Text><Text>Online ₹{row.online.toFixed(2)}</Text><Text>Expenses ₹{row.expenses.toFixed(2)}</Text></View>)}</ScrollView>;
}
const styles = StyleSheet.create({ page: { backgroundColor: '#F8FAFC' }, title: { padding: 20, fontSize: 24, fontWeight: '800', color: '#0F172A' }, actions: { paddingHorizontal: 16, gap: 8 }, button: { padding: 13, borderRadius: 9, backgroundColor: '#1E3A8A' }, buttonText: { color: '#FFF', textAlign: 'center', fontWeight: '800' }, empty: { padding: 20, color: '#64748B' }, row: { marginHorizontal: 16, marginTop: 8, padding: 14, gap: 5, borderRadius: 10, backgroundColor: '#FFF' }, date: { fontWeight: '800', color: '#0F172A' } });
