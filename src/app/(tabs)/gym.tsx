import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { useState } from 'react';
import { WorkspaceHeader } from '../../components/WorkspaceHeader';
import { WORKSPACES } from '../../constants/workspaces';
import { getTransactions } from '../../db/queries/transactions';
import { DailyRegisterTable } from '../../components/DailyRegisterTable';
import { QuickAddButton } from '../../components/QuickAddButton';
export default function GymScreen() { const [date, setDate] = useState(new Date().toISOString().slice(0, 10)); return <View style={styles.page}><WorkspaceHeader title="Gym" color={WORKSPACES.gym_alpha.color} workspaceId="gym_alpha" /><Pressable onPress={() => setDate(new Date(Date.parse(date + 'T00:00:00') - 86400000).toISOString().slice(0, 10))}><Text style={styles.date}>Date: {date} (tap for previous day)</Text></Pressable><ScrollView><DailyRegisterTable transactions={getTransactions('gym_alpha', date)} /></ScrollView><QuickAddButton /></View>; }
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8FAFC' }, date: { padding: 16, color: '#475569' } });
