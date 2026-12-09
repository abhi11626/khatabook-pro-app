import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Transaction } from "../db/queries/transactions";
import { useRoleStore } from "../state/role";
import { formatCurrency } from "../utils/format";

const columns = {
  description: { flex: 1.7 },
  number: {
    flex: 1,
    textAlign: "right" as const,
    fontVariant: ["tabular-nums"] as const,
  },
};

export function DailyRegisterTable({
  transactions,
  workspaceId,
  entryDate,
  hideEarnings = false,
}: {
  transactions: Transaction[];
  workspaceId?: string;
  entryDate?: string;
  hideEarnings?: boolean;
}) {
  const role = useRoleStore((s) => s.profile?.role ?? "member");
  const isAdmin = role === "admin";
  const resolvedWorkspace = workspaceId ?? transactions[0]?.workspace_id;
  const resolvedDate = entryDate ?? transactions[0]?.entry_date;
  const house = resolvedWorkspace === "house_main" || hideEarnings;

  const earnings = transactions.filter((item) => item.type === "earning");
  const expenses = transactions.filter((item) => item.type === "expense");

  const cashIn = earnings
    .filter((i) => i.payment_mode === "cash")
    .reduce((s, i) => s + i.amount, 0);
  const onlineIn = earnings
    .filter((i) => i.payment_mode === "online")
    .reduce((s, i) => s + i.amount, 0);
  const cashExpenses = expenses
    .filter((i) => i.payment_mode === "cash")
    .reduce((s, i) => s + i.amount, 0);
  const onlineExpenses = expenses
    .filter((i) => i.payment_mode === "online")
    .reduce((s, i) => s + i.amount, 0);

  const netCash = cashIn - cashExpenses;
  const netOnline = onlineIn - onlineExpenses;

  const openDayRegister = () => {
    if (!isAdmin) return;
    const params: Record<string, string> = {
      mode: "register",
      type: "earning",
    };
    if (resolvedWorkspace) params.workspaceId = resolvedWorkspace;
    if (resolvedDate) params.entryDate = resolvedDate;
    router.push({ pathname: "/modal/quick-add", params });
  };

  const openSingleEdit = (item: Transaction) => {
    if (!isAdmin) return;
    router.push({
      pathname: "/modal/quick-add",
      params: {
        transactionId: item.id,
        entryDate: item.entry_date,
        workspaceId: item.workspace_id,
      },
    });
  };

  return (
    <View>
      {/* Daily Summary Card */}
      <View style={styles.table}>
        <View style={styles.header}>
          <Text style={[styles.description, columns.description]}>Entry</Text>
          <Text style={[styles.column, columns.number]}>Cash (₹)</Text>
          <Text style={[styles.column, columns.number]}>Online (₹)</Text>
          <Text style={[styles.column, columns.number]}>Total (₹)</Text>
        </View>

        {!house && (
          <Pressable
            style={styles.row}
            onPress={openDayRegister}
            disabled={!isAdmin}
          >
            <View style={[styles.description, columns.description]}>
              <View style={styles.titleLine}>
                <Text style={styles.bold}>Whole-Day Earning</Text>
                {isAdmin && (
                  <View style={styles.miniEditPill}>
                    <Text style={styles.miniEditText}>Edit</Text>
                  </View>
                )}
              </View>
              <Text style={styles.muted}>
                {earnings
                  .map((i) => i.note)
                  .filter(Boolean)
                  .join(" · ") || "Tap to edit Cash & Online together"}
              </Text>
            </View>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(cashIn)}
            </Text>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(onlineIn)}
            </Text>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(cashIn + onlineIn)}
            </Text>
          </Pressable>
        )}

        {expenses.map((item) => (
          <Pressable
            style={styles.row}
            key={item.id}
            onPress={() => openSingleEdit(item)}
            disabled={!isAdmin}
          >
            <View style={[styles.description, columns.description]}>
              <Text style={styles.bold}>{item.category_tag || "Expense"}</Text>
              <Text style={styles.muted}>
                {item.note || "No note"} · [
                {item.created_by_role === "admin" ? "Me" : "FM"}]
              </Text>
            </View>
            <Text style={[styles.column, columns.number]}>
              {item.payment_mode === "cash" ? formatCurrency(item.amount) : "—"}
            </Text>
            <Text style={[styles.column, columns.number]}>
              {item.payment_mode === "online"
                ? formatCurrency(item.amount)
                : "—"}
            </Text>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(item.amount)}
            </Text>
          </Pressable>
        ))}

        {!house && (
          <View style={styles.footer}>
            <Text style={[styles.bold, columns.description]}>Today's Net</Text>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(netCash)}
            </Text>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(netOnline)}
            </Text>
            <Text style={[styles.column, columns.number]}>
              {formatCurrency(netCash + netOnline)}
            </Text>
          </View>
        )}

        {house && (
          <View style={styles.totalFooter}>
            <Text style={styles.totalLabel}>Today's Total Expenses</Text>
            <Text style={styles.totalValue}>
              {formatCurrency(cashExpenses + onlineExpenses)}
            </Text>
          </View>
        )}
      </View>

      {/* Entries on This Date List */}
      <View style={styles.entriesSection}>
        <Text style={styles.entriesHeading}>Entries on This Date</Text>
        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No entries recorded for this date yet.
            </Text>
          </View>
        ) : (
          transactions.map((item) => {
            const isCash = item.payment_mode === "cash";
            const typeLabel =
              item.type === "earning"
                ? "Earning"
                : item.category_tag
                  ? item.category_tag
                  : "Expense";
            const subtitle = item.note
              ? `${typeLabel} · ${item.note}`
              : typeLabel;

            return (
              <View key={item.id} style={styles.entryCard}>
                <View
                  style={[
                    styles.modeBadge,
                    isCash ? styles.cashBadge : styles.onlineBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBadgeText,
                      isCash ? styles.cashBadgeText : styles.onlineBadgeText,
                    ]}
                  >
                    {isCash ? "CASH" : "ONLINE"}
                  </Text>
                </View>

                <View style={styles.entryInfo}>
                  <Text style={styles.entryAmount}>
                    {formatCurrency(item.amount)}
                  </Text>
                  <Text style={styles.entrySubtitle} numberOfLines={1}>
                    {subtitle}
                  </Text>
                </View>

                {isAdmin && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${formatCurrency(item.amount)} entry`}
                    onPress={() => openSingleEdit(item)}
                    style={styles.entryEditBtn}
                  >
                    <Text style={styles.entryEditText}>Edit</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    margin: 16,
    marginBottom: 8,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    elevation: 2,
  },
  header: { flexDirection: "row", padding: 12, backgroundColor: "#E2E8F0" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  footer: { flexDirection: "row", padding: 12, backgroundColor: "#EFF6FF" },
  totalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 14,
    backgroundColor: "#DBEAFE",
  },
  totalLabel: { flex: 1, color: "#1E3A8A", fontWeight: "900" },
  totalValue: {
    color: "#1E3A8A",
    fontSize: 22,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  description: { paddingRight: 6 },
  titleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  miniEditPill: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  miniEditText: { color: "#1D4ED8", fontSize: 10, fontWeight: "800" },
  column: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "800",
    paddingHorizontal: 3,
  },
  bold: { fontWeight: "700", color: "#0F172A", fontSize: 16 },
  muted: { marginTop: 3, color: "#64748B", fontSize: 11 },

  entriesSection: {
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 10,
    gap: 8,
  },
  entriesHeading: {
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    fontWeight: "800",
    color: "#475569",
  },
  emptyCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
  },
  emptyText: { color: "#64748B", fontSize: 13 },
  entryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 10,
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    minWidth: 68,
    alignItems: "center",
  },
  cashBadge: { backgroundColor: "#DCFCE7" },
  onlineBadge: { backgroundColor: "#DBEAFE" },
  modeBadgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.4 },
  cashBadgeText: { color: "#15803D" },
  onlineBadgeText: { color: "#1D4ED8" },
  entryInfo: { flex: 1 },
  entryAmount: {
    color: "#0F172A",
    fontSize: 17,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  entrySubtitle: { color: "#64748B", fontSize: 12, marginTop: 2 },
  entryEditBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
  },
  entryEditText: { color: "#0F172A", fontSize: 13, fontWeight: "700" },
});
