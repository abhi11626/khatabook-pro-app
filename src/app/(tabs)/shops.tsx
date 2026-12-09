import { router, useFocusEffect } from "expo-router";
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
import { getVendors } from "../../db/queries/vendors";
import { useAppStore } from "../../state/data";
import { useRoleStore } from "../../state/role";
import { getLocalToday, shiftDate } from "../../utils/date";

export default function ShopsScreen() {
  const [date, setDate] = useState(getLocalToday);
  const month = date.slice(0, 7);
  const version = useAppStore((s) => s.dataVersion);
  const [shop, setShop] = useState<"shop_vastralaya" | "shop_sarees">(
    "shop_vastralaya",
  );
  const [rows, setRows] = useState(() => getTransactions(shop, date));
  const [summary, setSummary] = useState<MonthSummary>(() =>
    getMonthSummary(shop, month),
  );
  const [vendors, setVendors] = useState(() => getVendors(shop));
  const role = useRoleStore((s) => s.profile?.role ?? "member");
  const reload = useCallback(() => {
    setRows(getTransactions(shop, date));
    setVendors(getVendors(shop));
  }, [shop, date]);
  useEffect(reload, [reload, version]);
  useEffect(() => {
    setSummary(getMonthSummary(shop, month));
  }, [version, shop, month]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return (
    <View style={styles.page}>
      <WorkspaceHeader
        title="Shops"
        color={WORKSPACES[shop].color}
        workspaceId={shop}
      />
      <View style={styles.tabs}>
        {(["shop_vastralaya", "shop_sarees"] as const).map((id) => (
          <Pressable
            key={id}
            onPress={() => setShop(id)}
            style={[
              styles.tab,
              shop === id && { backgroundColor: WORKSPACES[id].color },
            ]}
          >
            <Text style={[styles.tabText, shop === id && styles.selected]}>
              {WORKSPACES[id].name}
            </Text>
          </Pressable>
        ))}
      </View>
      <DateNav date={date} setDate={setDate} />
      <ScrollView contentContainerStyle={styles.content}>
        <DailyRegisterTable
          transactions={rows}
          workspaceId={shop}
          entryDate={date}
        />
        <MonthSummaryStrip summary={summary} />
        <View style={styles.vendorHeader}>
          <Text style={styles.section}>Vendor Khata</Text>
          {role === "admin" ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/modal/vendor-detail",
                  params: { shopId: shop },
                })
              }
            >
              <Text style={styles.add}>+ Add Vendor</Text>
            </Pressable>
          ) : null}
        </View>
        {vendors.length === 0 ? (
          <Text style={styles.empty}>No vendors for this shop.</Text>
        ) : (
          vendors.map((vendor) => (
            <Pressable
              key={vendor.id}
              style={styles.vendor}
              onPress={() =>
                router.push({
                  pathname: "/modal/vendor-detail",
                  params: { vendorId: vendor.id, shopId: shop },
                })
              }
            >
              <View>
                <Text style={styles.vendorName}>{vendor.name}</Text>
                <Text style={styles.muted}>
                  {vendor.shop_id === "both" ? "Both shops" : "This shop"} ·
                  Opening ₹{vendor.opening_due.toFixed(2)}
                </Text>
              </View>
              <Text style={styles.due}>
                ₹{vendor.pending_due.toFixed(2)} due
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
      <QuickAddButton entryDate={date} workspaceId={shop} />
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
  tabs: { flexDirection: "row", gap: 8, padding: 12, backgroundColor: "#FFF" },
  tab: {
    flex: 1,
    padding: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center",
  },
  tabText: { color: "#334155", fontWeight: "700", fontSize: 12 },
  selected: { color: "#FFF" },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  date: { color: "#475569", fontWeight: "700" },
  button: { padding: 12, fontSize: 25, fontWeight: "800" },
  disabled: { opacity: 0.35 },
  vendorHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 4,
  },
  section: {
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    fontWeight: "800",
    color: "#475569",
  },
  add: { color: "#1E3A8A", fontWeight: "800" },
  empty: { margin: 16, color: "#64748B" },
  vendor: {
    marginHorizontal: 16,
    marginTop: 10,
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#FFF",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  vendorName: { fontWeight: "800", color: "#0F172A" },
  muted: { marginTop: 4, color: "#64748B", fontSize: 12 },
  due: { fontWeight: "800", color: "#991B1B" },
});
