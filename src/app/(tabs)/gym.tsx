import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DailyRegisterTable } from "../../components/DailyRegisterTable";
import { QuickAddButton } from "../../components/QuickAddButton";
import { MonthSummaryStrip } from "../../components/SummaryCards";
import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import { WORKSPACES } from "../../constants/workspaces";
import {
  getMonthSummary,
  getTransactions,
  type MonthSummary,
} from "../../db/queries/transactions";
import { useAppStore } from "../../state/data";
import { getLocalToday, shiftDate } from "../../utils/date";

export default function GymScreen() {
  const [date, setDate] = useState(getLocalToday);
  const month = date.slice(0, 7);
  const version = useAppStore((s) => s.dataVersion);
  const [rows, setRows] = useState(() => getTransactions("gym_alpha", date));
  const [summary, setSummary] = useState<MonthSummary>(() =>
    getMonthSummary("gym_alpha", month),
  );
  const reload = useCallback(
    () => setRows(getTransactions("gym_alpha", date)),
    [date],
  );
  useEffect(reload, [reload, version]);
  useEffect(() => {
    setSummary(getMonthSummary("gym_alpha", month));
  }, [version, month]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return (
    <View style={styles.page}>
      <WorkspaceHeader
        title="Gym"
        color={WORKSPACES.gym_alpha.color}
        workspaceId="gym_alpha"
      />
      <DateNav date={date} setDate={setDate} />
      <ScrollView contentContainerStyle={styles.content}>
        <DailyRegisterTable
          transactions={rows}
          workspaceId="gym_alpha"
          entryDate={date}
        />
        <MonthSummaryStrip summary={summary} />
      </ScrollView>
      <QuickAddButton entryDate={date} workspaceId="gym_alpha" />
    </View>
  );
}

function DateNav({
  date,
  setDate,
}: {
  date: string;
  setDate: React.Dispatch<React.SetStateAction<string>>;
}) {
  return (
    <View style={styles.dateRow}>
      <Pressable
        style={({ pressed }) => [styles.nav, pressed && styles.pressed]}
        onPress={() => setDate((v) => shiftDate(v, -1))}
      >
        <Text style={styles.button}>‹</Text>
      </Pressable>
      <Text style={styles.date}>Date: {date}</Text>
      <Pressable
        disabled={date >= getLocalToday()}
        style={({ pressed }) => [
          styles.nav,
          date >= getLocalToday() && styles.disabled,
          pressed && styles.pressed,
        ]}
        onPress={() => setDate((v) => shiftDate(v, 1))}
      >
        <Text style={styles.button}>›</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { paddingBottom: 110 },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nav: { padding: 8 },
  date: { color: "#475569", fontWeight: "700" },
  button: { paddingHorizontal: 10, fontSize: 26, fontWeight: "800" },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
});
