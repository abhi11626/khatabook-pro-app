import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WORKSPACES, type WorkspaceId } from '../../constants/workspaces';
import { addTransactions, getTransaction, updateTransaction, type TransactionType } from '../../db/queries/transactions';
import { useRoleStore } from '../../state/role';
import { clampToToday, getLocalToday } from '../../utils/date';
const categories = ['Groceries & Ration', 'Electricity & Bills', 'Milk & Daily', 'Home Maintenance', 'Medical', 'Other'];
export default function QuickAddModal() {
  const insets = useSafeAreaInsets();
  const role = useRoleStore((s) => s.profile?.role ?? 'member');
  const params = useLocalSearchParams<{ entryDate?: string; transactionId?: string }>();
  const existing = params.transactionId ? getTransaction(params.transactionId) : null;
  const initialWorkspace = (existing?.workspace_id as WorkspaceId) ?? 'shop_vastralaya';
  const [workspace, setWorkspace] = useState<WorkspaceId>(initialWorkspace);
  const [type, setType] = useState<TransactionType>(existing?.type ?? 'earning');
  const [cashAmount, setCashAmount] = useState(existing?.payment_mode === 'cash' ? String(existing.amount) : '');
  const [onlineAmount, setOnlineAmount] = useState(existing?.payment_mode === 'online' ? String(existing.amount) : '');
  const [category, setCategory] = useState(existing?.category_tag ?? (initialWorkspace === 'house_main' ? categories[0] : ''));
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(existing?.entry_date ?? params.entryDate ?? getLocalToday());
  const house = workspace === 'house_main';
  const isEditing = Boolean(existing && params.transactionId);
  const selectWorkspace = (id: WorkspaceId) => {
    setWorkspace(id);
    if (id === 'house_main' && !category) setCategory(categories[0]);
  };

  const save = () => {
    const cash = Number(cashAmount.trim() || 0);
    const online = Number(onlineAmount.trim() || 0);
    if (!Number.isFinite(cash) || !Number.isFinite(online)) {
      Alert.alert('Invalid amount', 'Enter valid numbers for Cash (₹) and Online (₹).');
      return;
    }
    if (cash <= 0 && online <= 0) {
      Alert.alert('Amount required', 'Enter a Cash (₹) or Online (₹) amount greater than 0.');
      return;
    }

    try {
      const entryDate = clampToToday(date);
      if (existing && params.transactionId) {
        if (cash > 0 && online > 0) {
          Alert.alert('Edit one payment only', 'Enter an amount in either Cash (₹) or Online (₹), not both, when editing.');
          return;
        }
        updateTransaction({
          id: existing.id,
          amount: cash > 0 ? cash : online,
          paymentMode: cash > 0 ? 'cash' : 'online',
          categoryTag: category,
          note,
          entryDate,
          role,
        });
      } else {
        const entries = [];
        if (cash > 0) {
          entries.push({ workspaceId: workspace, type: house ? 'expense' : type, paymentMode: 'cash' as const, amount: cash, categoryTag: category, note, entryDate, createdByRole: role });
        }
        if (online > 0) {
          entries.push({ workspaceId: workspace, type: house ? 'expense' : type, paymentMode: 'online' as const, amount: online, categoryTag: category, note, entryDate, createdByRole: role });
        }
        addTransactions(entries);
      }
      router.back();
    } catch (error) {
      Alert.alert('Could not save entry', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const inputProps = { placeholderTextColor: '#64748B', style: styles.input };

  return <KeyboardAvoidingView style={styles.modal} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{isEditing ? 'Edit Entry' : 'Quick Add'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close Quick Add" onPress={() => router.back()} style={styles.closeButton}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>
      {!isEditing && <View style={styles.row}>{(['shop_vastralaya', 'shop_sarees', 'gym_alpha', 'house_main'] as WorkspaceId[]).map((id) => <Pressable key={id} onPress={() => selectWorkspace(id)} style={[styles.chip, workspace === id && { backgroundColor: WORKSPACES[id].color }]}><Text style={workspace === id ? styles.white : styles.darkText}>{WORKSPACES[id].name}</Text></Pressable>)}</View>}
      {!house && !isEditing && <View style={styles.row}><Pressable style={styles.chip} onPress={() => setType('earning')}><Text style={styles.darkText}>{type === 'earning' ? '✓ ' : ''}Earning</Text></Pressable><Pressable style={styles.chip} onPress={() => setType('expense')}><Text style={styles.darkText}>{type === 'expense' ? '✓ ' : ''}Expense</Text></Pressable></View>}
      <View style={styles.amountRow}>
        <View style={styles.amountField}><Text style={styles.label}>Cash (₹)</Text><TextInput {...inputProps} placeholder="0" value={cashAmount} onChangeText={setCashAmount} keyboardType="decimal-pad" /></View>
        <View style={styles.amountField}><Text style={styles.label}>Online (₹)</Text><TextInput {...inputProps} placeholder="0" value={onlineAmount} onChangeText={setOnlineAmount} keyboardType="decimal-pad" /></View>
      </View>
      {house && <View style={styles.row}>{categories.map((item) => <Pressable key={item} style={[styles.chip, category === item && styles.selectedChip]} onPress={() => setCategory(item)}><Text style={category === item ? styles.selectedChipText : styles.darkText}>{category === item ? '✓ ' : ''}{item}</Text></Pressable>)}</View>}
      <View><Text style={styles.label}>Date</Text><TextInput {...inputProps} placeholder="YYYY-MM-DD" value={date} onChangeText={(value) => setDate(clampToToday(value))} /></View>
      <View><Text style={styles.label}>Note</Text><TextInput {...inputProps} placeholder="Optional note" value={note} onChangeText={setNote} /></View>
      <Pressable style={[styles.save, { backgroundColor: WORKSPACES[workspace].color }]} onPress={save}><Text style={styles.white}>Save Entry</Text></Pressable>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  modal: { flex: 1, backgroundColor: '#F1F5F9' },
  page: { padding: 20, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#0F172A', fontSize: 26, fontWeight: '800' },
  closeButton: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: '#E2E8F0' },
  closeText: { color: '#0F172A', fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amountRow: { flexDirection: 'row', gap: 10 },
  amountField: { flex: 1, gap: 6 },
  label: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  chip: { padding: 10, borderRadius: 10, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#CBD5E1' },
  selectedChip: { backgroundColor: '#B45309', borderColor: '#B45309' },
  selectedChipText: { color: '#FFF', fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 14, backgroundColor: '#FFF', color: '#0F172A', fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  save: { padding: 16, borderRadius: 12, alignItems: 'center' },
  darkText: { color: '#0F172A' },
  white: { color: '#FFF', fontWeight: '800' },
});
