import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getLocalToday, shiftDate } from '../../utils/date';
import { useAppStore } from '../../state/data';
import { WorkspaceHeader } from '../../components/WorkspaceHeader';
import { WORKSPACES } from '../../constants/workspaces';
import { getTransactions } from '../../db/queries/transactions';
import { DailyRegisterTable } from '../../components/DailyRegisterTable';
import { QuickAddButton } from '../../components/QuickAddButton';
export default function GymScreen() { const [date, setDate] = useState(getLocalToday); const dataVersion = useAppStore((state) => state.dataVersion); const [rows, setRows] = useState(() => getTransactions('gym_alpha', date)); const reload = useCallback(() => setRows(getTransactions('gym_alpha', date)), [date]); useEffect(reload, [reload, dataVersion]); useFocusEffect(useCallback(() => { reload(); }, [reload])); return <View style={styles.page}><WorkspaceHeader title="Gym" color={WORKSPACES.gym_alpha.color} workspaceId="gym_alpha" /><View style={styles.dateRow}><Pressable onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.button}>&lt;</Text></Pressable><Text style={styles.date}>Date: {date}</Text><Pressable disabled={date >= getLocalToday()} onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={[styles.button, date >= getLocalToday() && styles.disabled]}>&gt;</Text></Pressable></View><ScrollView><DailyRegisterTable transactions={rows} /></ScrollView><QuickAddButton entryDate={date} /></View>; }
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8FAFC' }, dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, date: { padding: 16, color: '#475569' }, button: { padding: 16, fontSize: 24, fontWeight: '800' }, disabled: { opacity: 0.35 } });
