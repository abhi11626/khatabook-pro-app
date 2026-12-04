import { StyleSheet, Text, View } from "react-native";
import type { Transaction } from "../db/queries/transactions";

export function DailyRegisterTable({
  transactions,
}: {
  transactions: Transaction[];
}) {
  const earnings = transactions.filter((item) => item.type === "earning");
  const expenses = transactions.filter((item) => item.type === "expense");
  const cashIn = earnings
    .filter((item) => item.payment_mode === "cash")
    .reduce((sum, item) => sum + item.amount, 0);
  const onlineIn = earnings
    .filter((item) => item.payment_mode === "online")
    .reduce((sum, item) => sum + item.amount, 0);
  const cashExpenses = expenses
    .filter((item) => item.payment_mode === "cash")
    .reduce((sum, item) => sum + item.amount, 0);
  const onlineExpenses = expenses
    .filter((item) => item.payment_mode === "online")
    .reduce((sum, item) => sum + item.amount, 0);
  return (
    <View style={styles.table}>
      <View style={styles.header}>
        <Text style={styles.description}>Entry</Text>
        <Text style={styles.column}>Cash (₹)</Text>
        <Text style={styles.column}>Online (₹)</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.description}>
          <Text style={styles.bold}>Whole-Day Earning</Text>
          <Text style={styles.muted}>
            {earnings
              .map((item) => item.note)
              .filter(Boolean)
              .join(" · ") || "All earnings for the day"}
          </Text>
        </View>
        <Text style={styles.column}>{cashIn.toFixed(2)}</Text>
        <Text style={styles.column}>{onlineIn.toFixed(2)}</Text>
      </View>
      {expenses.map((item) => (
        <View style={styles.row} key={item.id}>
          <View style={styles.description}>
            <Text style={styles.bold}>{item.category_tag || "Expense"}</Text>
            <Text style={styles.muted}>
              {item.note || "No note"} · [
              {item.created_by_role === "admin" ? "Me" : "FM"}]
            </Text>
          </View>
          <Text style={styles.column}>
            {item.payment_mode === "cash" ? item.amount.toFixed(2) : "—"}
          </Text>
          <Text style={styles.column}>
            {item.payment_mode === "online" ? item.amount.toFixed(2) : "—"}
          </Text>
        </View>
      ))}
      <View style={styles.footer}>
        <Text style={styles.bold}>Today's Net</Text>
        <Text style={styles.column}>₹{(cashIn - cashExpenses).toFixed(2)}</Text>
        <Text style={styles.column}>
          ₹{(onlineIn - onlineExpenses).toFixed(2)}
        </Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  table: {
    margin: 16,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#FFF",
  },
  header: { flexDirection: "row", padding: 12, backgroundColor: "#E2E8F0" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  footer: { flexDirection: "row", padding: 12, backgroundColor: "#F1F5F9" },
  description: { flex: 1, paddingRight: 8 },
  column: {
    width: 82,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
    color: "#0F172A",
  },
  bold: { fontWeight: "700", color: "#0F172A" },
  muted: { marginTop: 3, color: "#64748B", fontSize: 12 },
});
