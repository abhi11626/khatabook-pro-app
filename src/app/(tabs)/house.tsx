import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DailyRegisterTable } from "../../components/DailyRegisterTable";
import { QuickAddButton } from "../../components/QuickAddButton";
import { CategoryBreakdown } from "../../components/SummaryCards";
import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import { WORKSPACES } from "../../constants/workspaces";
import {
    getMonthlyCategoryBreakdown,
    getTransactions,
} from "../../db/queries/transactions";
import { useAppStore } from "../../state/data";
import { getLocalToday, shiftDate } from "../../utils/date";

const categories = [
  "Groceries & Ration",
  "Electricity & Bills",
  "Milk & Daily",
  "Home Maintenance",
  "Medical",
  "Other",
];

export default function HouseScreen() {
  const [date, setDate] = useState(getLocalToday);
  const version = useAppStore((s) => s.dataVersion);
  const [rows, setRows] = useState(() => getTransactions("house_main", date));
  const [breakdown, setBreakdown] = useState(() =>
    getMonthlyCategoryBreakdown("house_main"),
  );
  const reload = useCallback(() => {
    setRows(getTransactions("house_main", date));
    setBreakdown(getMonthlyCategoryBreakdown("house_main"));
  }, [date]);
  useEffect(reload, [reload, version]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return (
    <View style={styles.page}>
      <WorkspaceHeader
        title="House"
        color={WORKSPACES.house_main.color}
        workspaceId="house_main"
        subtitle="Expense-only household ledger"
      />
      <View style={styles.chips}>
        {categories.map((category) => (
          <View key={category} style={styles.chip}>
            <Text style={styles.chipText}>{category}</Text>
          </View>
        ))}
      </View>
      <DateNav date={date} setDate={setDate} />
      <ScrollView contentContainerStyle={styles.content}>
        <DailyRegisterTable
          transactions={rows}
          workspaceId="house_main"
          entryDate={date}
          hideEarnings
        />
        <CategoryBreakdown rows={breakdown} />
      </ScrollView>
      <QuickAddButton
        entryDate={date}
        workspaceId="house_main"
        type="expense"
      />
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
  const future = date >= getLocalToday();
  return (
    <View style={styles.dateRow}>
      <Pressable onPress={() => setDate((v) => shiftDate(v, -1))}>
        <Text style={styles.button}>{"<"}</Text>
      </Pressable>
      <Text style={styles.date}>Date: {date}</Text>
      <Pressable
        disabled={future}
        onPress={() => setDate((v) => shiftDate(v, 1))}
      >
        <Text style={[styles.button, future && styles.disabled]}>{">"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { paddingBottom: 110 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, padding: 12 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FEF3C7",
  },
  chipText: { color: "#92400E", fontSize: 11, fontWeight: "700" },
  dateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  date: { color: "#475569", fontWeight: "700" },
  button: { padding: 12, fontSize: 25, fontWeight: "800" },
  disabled: { opacity: 0.35 },
});
