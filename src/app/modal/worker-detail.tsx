import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { addWorkerLedger, createWorker, getAttendance, getWorker, getWorkerMonthSummary, getWorkerSettlements, recordAttendance, settleWorkerSalary, softDeleteWorker, updateWorker, type AttendanceStatus, type WorkerLedgerType } from '../../db/queries/workers';
import { useRoleStore } from '../../state/role';
import { downloadPdfToDevice, salarySlipHtml, sharePdf } from '../../utils/exportGenerator';
import { getLocalToday, shiftDate } from '../../utils/date';

const monthNow = () => getLocalToday().slice(0, 7);
const pillColors: Record<AttendanceStatus, string> = { P: '#059669', H: '#D97706', A: '#DC2626' };
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatMonth = (month: string) => { const [year, monthNumber] = month.split('-').map(Number); return `${monthNames[monthNumber - 1]} ${String(year).slice(-2)}`; };
const shiftMonth = (month: string, offset: number) => { const [year, monthNumber] = month.split('-').map(Number); const date = new Date(year, monthNumber - 1 + offset, 1); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; };

export default function WorkerDetailModal() {
  const insets = useSafeAreaInsets();
  const { workerId } = useLocalSearchParams<{ workerId?: string }>();
  const role = useRoleStore((s) => s.profile?.role ?? 'member');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [salary, setSalary] = useState('');
  const [opening, setOpening] = useState('');
  const [month, setMonth] = useState(monthNow());
  const [attDate, setAttDate] = useState(getLocalToday());
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('P');
  const [ledgerType, setLedgerType] = useState<WorkerLedgerType>('goods_cost');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [deduction, setDeduction] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'online'>('cash');
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const [refresh, setRefresh] = useState(0);
  void refresh;

  const worker = workerId ? getWorker(workerId) : null;
  const summary = workerId ? getWorkerMonthSummary(workerId, month) : null;
  const attendance = workerId ? getAttendance(workerId, month) : [];
  const settlements = workerId ? getWorkerSettlements(workerId) : [];
  const existing = settlements.find((s) => s.settlement_month === month);
  const slip = (s: typeof settlements[number]) => salarySlipHtml({ workerName: worker?.name ?? 'Worker', month: s.settlement_month, baseSalary: s.base_salary, totalOffs: s.total_offs, unusedOffBonus: s.unused_off_bonus, offDeduction: s.off_deduction, goodsCostTotal: s.goods_cost_total, currentMonthAdvance: s.current_month_advance, carryForwardBefore: s.carry_forward_before, carryForwardDeducted: s.carry_forward_deducted, carryForwardAfter: s.carry_forward_after, finalPayout: s.final_payout, paymentMode: s.payment_mode });
  const header = <View style={[styles.header, { paddingTop: Math.max(insets.top, 24) + 10 }]}><Pressable onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.headerTitle}>{worker?.name ?? 'Add Worker'}</Text>{workerId && role === 'admin' ? <Pressable onPress={() => { setName(worker?.name ?? ''); setSalary(String(worker?.base_monthly_salary ?? '')); setOpening(String(worker?.opening_carry_forward ?? '')); setEditing(true); }}><Text style={styles.edit}>Edit</Text></Pressable> : null}</View>;
  const saveNew = () => { if (role === 'admin' && name.trim()) { createWorker({ name, phone, baseMonthlySalary: Number(salary) || 0, openingCarryForward: Number(opening) || 0, role }); router.back(); } };
  const saveEdit = () => { try { if (!workerId) return; updateWorker({ workerId, name: name || worker?.name || '', baseMonthlySalary: Number(salary) || 0, openingCarryForward: Number(opening) || 0, role }); setEditing(false); setRefresh((v) => v + 1); } catch (e) { Alert.alert('Update failed', e instanceof Error ? e.message : String(e)); } };
  const saveAttendance = () => { try { if (!workerId) return; recordAttendance({ workerId, attendanceDate: attDate, status: attStatus, shopId: 'shop_vastralaya', role }); setRefresh((v) => v + 1); } catch (e) { Alert.alert('Attendance failed', e instanceof Error ? e.message : String(e)); } };
  const saveLedger = () => { try { if (!workerId) throw new Error('Worker not found.'); const value = Number(amount.replace(/,/g, '').trim()); if (!Number.isFinite(value) || value <= 0) throw new Error('Amount must be greater than zero.'); addWorkerLedger({ workerId, entryType: ledgerType, amount: value, paymentMode: ledgerType === 'goods_cost' ? undefined : paymentMode, shopId: 'shop_vastralaya', itemNote: note, entryDate: getLocalToday(), role }); setAmount(''); setNote(''); setRefresh((v) => v + 1); } catch (e) { Alert.alert('Save Entry failed', e instanceof Error ? e.message : String(e)); } };
  const doSettle = () => { try { if (!workerId) return; const result = settleWorkerSalary({ workerId, settlementMonth: month, carryForwardDeductionNow: Number(deduction) || 0, paymentMode, role }); setMessage('Salary settled and archived.'); setRefresh((v) => v + 1); void sharePdf(slip(result), `${worker?.name ?? 'Worker'}_${month}`); } catch (e) { setMessage(e instanceof Error ? e.message : String(e)); } };
  const settle = () => existing ? Alert.alert('Re-settle salary?', 'Update this month’s existing settlement?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Re-settle', onPress: doSettle }]) : doSettle();

  if (!workerId) return <View style={styles.page}>{header}<ScrollView contentContainerStyle={[styles.addContent, { paddingBottom: insets.bottom + 24 }]}><View style={styles.field}><Text style={styles.label}>Worker Name</Text><TextInput autoFocus placeholder="e.g. Ramesh Kumar" placeholderTextColor="#64748B" value={name} onChangeText={setName} style={styles.input} /></View><View style={styles.field}><Text style={styles.label}>Phone / Role</Text><TextInput placeholder="e.g. 9876543210 or Helper" placeholderTextColor="#64748B" value={phone} onChangeText={setPhone} style={styles.input} /></View><View style={styles.field}><Text style={styles.label}>Monthly Base Salary (₹)</Text><TextInput placeholder="0" placeholderTextColor="#64748B" value={salary} onChangeText={setSalary} keyboardType="decimal-pad" style={styles.input} /></View><View style={styles.field}><Text style={styles.label}>Opening Carry-Forward (₹)</Text><TextInput placeholder="0" placeholderTextColor="#64748B" value={opening} onChangeText={setOpening} keyboardType="decimal-pad" style={styles.input} /></View><Pressable style={styles.primary} onPress={saveNew}><Text style={styles.white}>Save Worker</Text></Pressable></ScrollView></View>;

  return <View style={styles.page}>{header}<ScrollView contentContainerStyle={[styles.detailContent, { paddingBottom: insets.bottom + 24 }]}>{editing ? <View style={styles.editBox}><View style={styles.field}><Text style={styles.label}>Worker Name</Text><TextInput value={name} onChangeText={setName} placeholder="Worker name" placeholderTextColor="#64748B" style={styles.input} /></View><View style={styles.field}><Text style={styles.label}>Monthly Base Salary (₹)</Text><TextInput value={salary} onChangeText={setSalary} placeholder="0" placeholderTextColor="#64748B" keyboardType="decimal-pad" style={styles.input} /></View><View style={styles.field}><Text style={styles.label}>Opening Carry-Forward (₹)</Text><TextInput value={opening} onChangeText={setOpening} placeholder="0" placeholderTextColor="#64748B" keyboardType="decimal-pad" style={styles.input} /></View><Pressable style={styles.primary} onPress={saveEdit}><Text style={styles.white}>Save Changes</Text></Pressable><Pressable style={styles.delete} onPress={() => { softDeleteWorker(workerId, role); router.back(); }}><Text style={styles.deleteText}>Delete / Deactivate Worker</Text></Pressable></View> : null}<Text style={styles.subtitle}>Base salary ₹{worker?.base_monthly_salary.toFixed(2)} · Carry-forward ₹{worker?.carry_forward_balance.toFixed(2)}</Text><View style={styles.monthStepper}><Pressable onPress={() => setMonth((value) => shiftMonth(value, -1))}><Text style={styles.step}>‹</Text></Pressable><Text style={styles.monthLabel}>{formatMonth(month)}</Text><Pressable onPress={() => setMonth((value) => shiftMonth(value, 1))}><Text style={styles.step}>›</Text></Pressable></View><Text style={styles.section}>Attendance · {attDate}</Text><View style={styles.stepper}><Pressable onPress={() => setAttDate((v) => shiftDate(v, -1))}><Text style={styles.step}>‹</Text></Pressable><Text>{attDate}</Text><Pressable disabled={attDate >= getLocalToday()} onPress={() => setAttDate((v) => shiftDate(v, 1))}><Text style={styles.step}>›</Text></Pressable></View><View style={styles.row}>{(['P', 'H', 'A'] as AttendanceStatus[]).map((s) => <Pressable key={s} style={[styles.pill, attStatus === s ? { backgroundColor: pillColors[s] } : styles.inactive]} onPress={() => setAttStatus(s)}><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.pillText, attStatus === s && styles.white]}>{s === 'P' ? 'Present' : s === 'H' ? 'Half Day' : 'Absent'}</Text></Pressable>)}</View><Pressable style={styles.primary} onPress={saveAttendance}><Text style={styles.white}>Save Attendance</Text></Pressable><Text style={styles.muted}>{attendance.length} records in {formatMonth(month)}</Text><Text style={styles.section}>Goods & Advances</Text><View style={styles.row}>{(['goods_cost', 'advance_current', 'advance_carry_forward'] as WorkerLedgerType[]).map((t) => <Pressable key={t} style={[styles.pill, ledgerType === t ? styles.selected : styles.inactive]} onPress={() => setLedgerType(t)}><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.pillText, ledgerType === t && styles.white]}>{t === 'goods_cost' ? 'Goods' : t === 'advance_current' ? 'Current' : 'Carry-Fwd'}</Text></Pressable>)}</View><View style={styles.field}><Text style={styles.label}>Amount (₹)</Text><TextInput placeholder="0" placeholderTextColor="#64748B" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} /></View><View style={styles.field}><Text style={styles.label}>Optional Note / Cost-Price Item</Text><TextInput placeholder="e.g. Shirt or advance note" placeholderTextColor="#64748B" value={note} onChangeText={setNote} style={styles.input} /></View><Pressable style={styles.primary} onPress={saveLedger}><Text style={styles.white}>Save Entry</Text></Pressable><Text style={styles.section}>Month Summary</Text><Text>Goods at cost: ₹{(summary?.goodsCostTotal ?? 0).toFixed(2)}</Text><Text>Current advances: ₹{(summary?.currentMonthAdvance ?? 0).toFixed(2)}</Text>{role === 'admin' ? <><Text style={styles.section}>Admin Month-End Settlement</Text><View style={styles.field}><Text style={styles.label}>Carry-Forward Deduction (₹)</Text><TextInput placeholder="0" placeholderTextColor="#64748B" value={deduction} onChangeText={setDeduction} keyboardType="decimal-pad" style={styles.input} /></View><Pressable style={styles.primary} onPress={settle}><Text style={styles.white}>{existing ? 'Re-settle & Update Salary PDF' : 'Settle & Share Salary PDF'}</Text></Pressable></> : null}{message ? <Text style={styles.message}>{message}</Text> : null}<Text style={styles.section}>Salary History Archive</Text>{settlements.map((s) => <View style={styles.archive} key={s.id}><Text>{s.settlement_month} · Final payout ₹{s.final_payout.toFixed(2)}</Text>{role === 'admin' ? <View style={styles.row}><Pressable style={styles.exportButton} onPress={() => void downloadPdfToDevice(slip(s), `Salary_${worker?.name ?? 'Worker'}_${s.settlement_month}`)}><Text style={styles.white}>Download PDF</Text></Pressable><Pressable style={styles.exportButton} onPress={() => void sharePdf(slip(s), `Salary_${worker?.name ?? 'Worker'}_${s.settlement_month}`)}><Text style={styles.white}>Share PDF</Text></Pressable></View> : null}</View>)}</ScrollView></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { minHeight: 76, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, backgroundColor: '#FFF', overflow: 'visible', zIndex: 2, elevation: 2 },
  back: { color: '#0F172A', fontSize: 36, width: 42 },
  headerTitle: { flex: 1, color: '#0F172A', fontSize: 21, fontWeight: '800' },
  edit: { color: '#1E3A8A', fontWeight: '800' },
  addContent: { padding: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  detailContent: { padding: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  field: { gap: 6 },
  label: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, padding: 13, backgroundColor: '#FFF', color: '#0F172A', fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  subtitle: { color: '#475569' },
  section: { marginTop: 12, color: '#0F172A', fontSize: 19, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 7, borderRadius: 9, borderWidth: 1.5 },
  inactive: { backgroundColor: '#FFF', borderColor: '#CBD5E1' },
  selected: { backgroundColor: '#4C1D95', borderColor: '#4C1D95' },
  pillText: { color: '#334155', fontWeight: '700' },
  white: { color: '#FFF', fontWeight: '800' },
  primary: { padding: 14, borderRadius: 9, alignItems: 'center', backgroundColor: '#0F172A' },
  stepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFF' },
  monthStepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 9, minHeight: 58, overflow: 'visible', zIndex: 1 },
  monthLabel: { color: '#0F172A', fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  step: { color: '#0F172A', padding: 10, fontSize: 28 },
  muted: { color: '#64748B' },
  message: { color: '#166534' },
  archive: { padding: 13, gap: 8, backgroundColor: '#FFF', borderRadius: 9 },
  exportButton: { flex: 1, padding: 10, alignItems: 'center', backgroundColor: '#1E4D8F', borderRadius: 8 },
  editBox: { gap: 8, padding: 12, backgroundColor: '#EDE9FE' },
  delete: { padding: 13, backgroundColor: '#FEE2E2', alignItems: 'center', borderRadius: 9 },
  deleteText: { color: '#991B1B', fontWeight: '800' },
});
