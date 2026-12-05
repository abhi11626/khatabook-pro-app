import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { DailyRegisterTable } from "../../components/DailyRegisterTable";
import { QuickAddButton } from "../../components/QuickAddButton";
import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import { WORKSPACES } from "../../constants/workspaces";
import { getTransactions } from "../../db/queries/transactions";
import { getLocalToday, shiftDate } from '../../utils/date';
import { useAppStore } from '../../state/data';
export default function HouseScreen() {
  const [date, setDate] = useState(getLocalToday); const dataVersion = useAppStore((state) => state.dataVersion); const [rows, setRows] = useState(() => getTransactions('house_main', date)); const reload = useCallback(() => setRows(getTransactions('house_main', date)), [date]); useEffect(reload, [reload, dataVersion]); useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return (
    <View style={styles.page}>
      <WorkspaceHeader
        title="House"
        color={WORKSPACES.house_main.color}
        workspaceId="house_main"
      />
      <View style={styles.dateRow}><Pressable onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.button}>&lt;</Text></Pressable><Text style={styles.date}>{date}</Text><Pressable disabled={date >= getLocalToday()} onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={[styles.button, date >= getLocalToday() && styles.disabled]}>&gt;</Text></Pressable></View>
      <Text style={styles.categories}>
        Ration · Electricity · Milk/Vegetables · Maintenance · Bills · Other
      </Text>
      <ScrollView>
        <DailyRegisterTable
          transactions={rows}
        />
      </ScrollView>
      <QuickAddButton entryDate={date} />
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8FAFC" },
  categories: { margin: 16, color: "#92400E", fontWeight: "700" }, dateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, date: { color: '#475569' }, button: { padding: 16, fontSize: 24, fontWeight: '800' }, disabled: { opacity: 0.35 },
});
