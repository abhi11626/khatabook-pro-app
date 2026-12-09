import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WORKSPACES, type WorkspaceId } from "../../constants/workspaces";
import {
  addTransactions,
  getTransaction,
  getTransactions,
  saveDayRegister,
  softDeleteTransaction,
  updateTransaction,
  type PaymentMode,
  type TransactionType,
} from "../../db/queries/transactions";
import { useRoleStore } from "../../state/role";
import {
  clampToToday,
  getLocalToday,
  isFutureDate,
  shiftDate,
} from "../../utils/date";

const categories = [
  "Groceries & Ration",
  "Electricity & Bills",
  "Milk & Daily",
  "Home Maintenance",
  "Medical",
  "Other",
];
const VALID_WORKSPACES: WorkspaceId[] = [
  "shop_vastralaya",
  "shop_sarees",
  "gym_alpha",
  "house_main",
];
const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function isValidWorkspace(value?: string): value is WorkspaceId {
  return Boolean(value && VALID_WORKSPACES.includes(value as WorkspaceId));
}

function getDayTotalsForWorkspace(
  workspaceId: WorkspaceId,
  entryDate: string,
  targetType: TransactionType,
) {
  const rows = getTransactions(workspaceId, entryDate).filter(
    (row) => row.type === targetType,
  );
  const cash = rows
    .filter((r) => r.payment_mode === "cash")
    .reduce((sum, r) => sum + r.amount, 0);
  const online = rows
    .filter((r) => r.payment_mode === "online")
    .reduce((sum, r) => sum + r.amount, 0);
  const firstNote = rows.find((r) => r.note)?.note ?? "";
  return { cash, online, firstNote };
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export default function QuickAddModal() {
  const insets = useSafeAreaInsets();
  const role = useRoleStore((s) => s.profile?.role ?? "member");
  const params = useLocalSearchParams<{
    entryDate?: string;
    transactionId?: string;
    workspaceId?: string;
    mode?: string;
    type?: string;
  }>();

  const todayStr = getLocalToday();
  const yesterdayStr = shiftDate(todayStr, -1);

  const isRegisterMode = params.mode === "register";
  const existing =
    !isRegisterMode && params.transactionId
      ? getTransaction(params.transactionId)
      : null;
  const isSingleEditMode = Boolean(existing && params.transactionId);

  const initialWorkspace: WorkspaceId =
    existing?.workspace_id ??
    (isValidWorkspace(params.workspaceId)
      ? params.workspaceId
      : "shop_vastralaya");

  const initialType: TransactionType =
    existing?.type ??
    (initialWorkspace === "house_main"
      ? "expense"
      : params.type === "expense"
        ? "expense"
        : "earning");

  const initialDate = clampToToday(
    existing?.entry_date ?? params.entryDate ?? todayStr,
  );

  const initialRegister = useMemo(
    () =>
      isRegisterMode
        ? getDayTotalsForWorkspace(initialWorkspace, initialDate, initialType)
        : null,
    [isRegisterMode, initialWorkspace, initialDate, initialType],
  );

  const [workspace, setWorkspace] = useState<WorkspaceId>(initialWorkspace);
  const [type, setType] = useState<TransactionType>(initialType);
  const [sourceDate, setSourceDate] = useState<string>(initialDate);

  // Dual Cash + Online state (for Quick Add & Edit Day Register)
  const [cashAmount, setCashAmount] = useState(
    isRegisterMode
      ? initialRegister && initialRegister.cash > 0
        ? String(initialRegister.cash)
        : ""
      : "",
  );
  const [onlineAmount, setOnlineAmount] = useState(
    isRegisterMode
      ? initialRegister && initialRegister.online > 0
        ? String(initialRegister.online)
        : ""
      : "",
  );

  // Single Entry state (for Edit Single Entry)
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    existing?.payment_mode ?? "cash",
  );
  const [singleAmount, setSingleAmount] = useState(
    existing ? String(existing.amount) : "",
  );

  const [category, setCategory] = useState(
    existing?.category_tag ??
      (initialWorkspace === "house_main" ? categories[0] : ""),
  );
  const [note, setNote] = useState(
    existing?.note ?? initialRegister?.firstNote ?? "",
  );
  const [date, setDate] = useState(initialDate);

  // Built-in Calendar Picker Modal state
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerYear, setPickerYear] = useState(() =>
    Number(initialDate.slice(0, 4)),
  );
  const [pickerMonth, setPickerMonth] = useState(
    () => Number(initialDate.slice(5, 7)) - 1,
  );
  const [manualDateInput, setManualDateInput] = useState(initialDate);

  const house = workspace === "house_main";
  const activeColor = WORKSPACES[workspace].color;
  const activeName = WORKSPACES[workspace].name;

  const selectWorkspace = (id: WorkspaceId) => {
    setWorkspace(id);
    if (id === "house_main") {
      setType("expense");
      if (!category) setCategory(categories[0]);
    } else if (!isSingleEditMode && !isRegisterMode) {
      setType("earning");
    }
  };

  const applyDate = (nextDate: string) => {
    const safeDate = clampToToday(nextDate);
    setDate(safeDate);
    if (isRegisterMode) {
      const totals = getDayTotalsForWorkspace(
        workspace,
        safeDate,
        house ? "expense" : type,
      );
      setSourceDate(safeDate);
      setCashAmount(totals.cash > 0 ? String(totals.cash) : "");
      setOnlineAmount(totals.online > 0 ? String(totals.online) : "");
      if (totals.firstNote) setNote(totals.firstNote);
    }
  };

  const openDatePicker = () => {
    const [y, m] = date.split("-").map(Number);
    if (y && m) {
      setPickerYear(y);
      setPickerMonth(m - 1);
    }
    setManualDateInput(date);
    setPickerVisible(true);
  };

  const changePickerMonth = (delta: number) => {
    const next = new Date(pickerYear, pickerMonth + delta, 1);
    const currentYear = Number(todayStr.slice(0, 4));
    const currentMonth = Number(todayStr.slice(5, 7)) - 1;
    if (
      next.getFullYear() > currentYear ||
      (next.getFullYear() === currentYear && next.getMonth() > currentMonth)
    ) {
      return;
    }
    setPickerYear(next.getFullYear());
    setPickerMonth(next.getMonth());
  };

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(pickerYear, pickerMonth, 1).getDay();
    const daysInMonth = new Date(pickerYear, pickerMonth + 1, 0).getDate();
    const cells: Array<{
      day: number | null;
      iso: string | null;
      disabled: boolean;
    }> = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({ day: null, iso: null, disabled: true });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${pickerYear}-${String(pickerMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cells.push({ day, iso, disabled: isFutureDate(iso) });
    }
    return cells;
  }, [pickerYear, pickerMonth]);

  const applyManualDate = () => {
    const trimmed = manualDateInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      Alert.alert(
        "Invalid date",
        "Use YYYY-MM-DD format (for example, 2026-12-08).",
      );
      return;
    }
    const [y, m, d] = trimmed.split("-").map(Number);
    const parsed = new Date(y, m - 1, d);
    if (
      parsed.getFullYear() !== y ||
      parsed.getMonth() !== m - 1 ||
      parsed.getDate() !== d
    ) {
      Alert.alert("Invalid date", "Please enter a real calendar date.");
      return;
    }
    applyDate(trimmed);
    setPickerVisible(false);
  };

  const parsedCash = Number(cashAmount.trim() || 0);
  const parsedOnline = Number(onlineAmount.trim() || 0);
  const safeCash =
    Number.isFinite(parsedCash) && parsedCash > 0 ? parsedCash : 0;
  const safeOnline =
    Number.isFinite(parsedOnline) && parsedOnline > 0 ? parsedOnline : 0;
  const dualTotal = safeCash + safeOnline;

  const parsedSingle = Number(singleAmount.trim() || 0);
  const safeSingle =
    Number.isFinite(parsedSingle) && parsedSingle > 0 ? parsedSingle : 0;

  const save = () => {
    try {
      const entryDate = clampToToday(date);

      if (isSingleEditMode && existing) {
        if (!Number.isFinite(parsedSingle) || parsedSingle <= 0) {
          Alert.alert("Amount required", "Enter an Amount (₹) greater than 0.");
          return;
        }
        updateTransaction({
          id: existing.id,
          amount: parsedSingle,
          paymentMode,
          categoryTag: house ? category : (existing.category_tag ?? ""),
          note,
          entryDate,
          role,
        });
        router.back();
        return;
      }

      if (
        !Number.isFinite(parsedCash) ||
        !Number.isFinite(parsedOnline) ||
        parsedCash < 0 ||
        parsedOnline < 0
      ) {
        Alert.alert(
          "Invalid amount",
          "Enter valid numbers for Cash (₹) and Online (₹).",
        );
        return;
      }
      if (safeCash <= 0 && safeOnline <= 0) {
        Alert.alert(
          "Amount required",
          "Enter a Cash (₹) or Online (₹) amount greater than 0.",
        );
        return;
      }

      if (isRegisterMode) {
        saveDayRegister({
          workspaceId: workspace,
          type: house ? "expense" : type,
          sourceDate,
          entryDate,
          cashAmount: safeCash,
          onlineAmount: safeOnline,
          note,
          role,
        });
      } else {
        const entries = [];
        if (safeCash > 0) {
          entries.push({
            workspaceId: workspace,
            type: house ? "expense" : type,
            paymentMode: "cash" as const,
            amount: safeCash,
            categoryTag: house ? category : "",
            note,
            entryDate,
            createdByRole: role,
          });
        }
        if (safeOnline > 0) {
          entries.push({
            workspaceId: workspace,
            type: house ? "expense" : type,
            paymentMode: "online" as const,
            amount: safeOnline,
            categoryTag: house ? category : "",
            note,
            entryDate,
            createdByRole: role,
          });
        }
        addTransactions(entries);
      }

      router.back();
    } catch (error) {
      Alert.alert(
        "Could not save entry",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const confirmDeleteSingle = () => {
    if (!existing) return;
    Alert.alert(
      "Delete this entry?",
      `Remove ${formatInr(existing.amount)} (${existing.payment_mode.toUpperCase()}) from ${existing.entry_date}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            try {
              softDeleteTransaction(existing.id, role);
              router.back();
            } catch (error) {
              Alert.alert(
                "Could not delete",
                error instanceof Error ? error.message : "Please try again.",
              );
            }
          },
        },
      ],
    );
  };

  const headerTitle = isRegisterMode
    ? "Edit Day Register"
    : isSingleEditMode
      ? "Edit Single Entry"
      : "Quick Add";
  const saveButtonLabel = isRegisterMode
    ? "Save Register"
    : isSingleEditMode
      ? "Update Entry"
      : "Save Entry";
  const inputProps = { placeholderTextColor: "#94A3B8", style: styles.input };

  return (
    <KeyboardAvoidingView
      style={styles.modal}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.page,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 36 },
        ]}
      >
        {/* Header + Active Workspace Pill Badge */}
        <View style={styles.titleRow}>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{headerTitle}</Text>
            <View
              style={[styles.workspaceBadge, { backgroundColor: activeColor }]}
            >
              <Text style={styles.workspaceBadgeText}>{activeName}</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close modal"
            onPress={() => router.back()}
            style={styles.closeButton}
          >
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>

        {/* Workspace & Type Switchers (Quick Add only) */}
        {!isSingleEditMode && !isRegisterMode && (
          <View style={styles.row}>
            {VALID_WORKSPACES.map((id) => {
              const selected = workspace === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => selectWorkspace(id)}
                  style={[
                    styles.chip,
                    selected && {
                      backgroundColor: WORKSPACES[id].color,
                      borderColor: WORKSPACES[id].color,
                    },
                  ]}
                >
                  <Text style={selected ? styles.white : styles.darkText}>
                    {WORKSPACES[id].name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {!house && !isSingleEditMode && !isRegisterMode && (
          <View style={styles.row}>
            <Pressable
              style={[
                styles.chip,
                type === "earning" && styles.darkSelectedChip,
              ]}
              onPress={() => setType("earning")}
            >
              <Text style={type === "earning" ? styles.white : styles.darkText}>
                {type === "earning" ? "✓ " : ""}Earning
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.chip,
                type === "expense" && styles.darkSelectedChip,
              ]}
              onPress={() => setType("expense")}
            >
              <Text style={type === "expense" ? styles.white : styles.darkText}>
                {type === "expense" ? "✓ " : ""}Expense
              </Text>
            </Pressable>
          </View>
        )}

        {/* Single-Entry Mode: Segmented [ Cash | Online ] Pill + Single Amount */}
        {isSingleEditMode ? (
          <>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Payment Mode</Text>
              <View style={styles.segmentWrap}>
                <Pressable
                  onPress={() => setPaymentMode("cash")}
                  style={[
                    styles.segmentBtn,
                    paymentMode === "cash" && styles.segmentCashActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      paymentMode === "cash" && styles.segmentTextActive,
                    ]}
                  >
                    Cash
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setPaymentMode("online")}
                  style={[
                    styles.segmentBtn,
                    paymentMode === "online" && styles.segmentOnlineActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      paymentMode === "online" && styles.segmentTextActive,
                    ]}
                  >
                    Online
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Amount (₹)</Text>
              <TextInput
                {...inputProps}
                placeholder="0"
                value={singleAmount}
                onChangeText={setSingleAmount}
                keyboardType="decimal-pad"
              />
            </View>
          </>
        ) : (
          /* Quick Add & Edit Day Register Mode: Side-by-Side Cash + Online */
          <View style={styles.amountRow}>
            <View style={styles.amountField}>
              <Text style={styles.label}>Cash (₹)</Text>
              <TextInput
                {...inputProps}
                placeholder="0"
                value={cashAmount}
                onChangeText={setCashAmount}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.amountField}>
              <Text style={styles.label}>Online (₹)</Text>
              <TextInput
                {...inputProps}
                placeholder="0"
                value={onlineAmount}
                onChangeText={setOnlineAmount}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
        )}

        {/* House Category Chips */}
        {house && !isRegisterMode && (
          <View style={styles.row}>
            {categories.map((item) => (
              <Pressable
                key={item}
                style={[styles.chip, category === item && styles.selectedChip]}
                onPress={() => setCategory(item)}
              >
                <Text
                  style={
                    category === item
                      ? styles.selectedChipText
                      : styles.darkText
                  }
                >
                  {category === item ? "✓ " : ""}
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* One-Tap Date Buttons: Today | Yesterday | Pick Date */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Date</Text>
          <View style={styles.dateButtonRow}>
            <Pressable
              onPress={() => applyDate(todayStr)}
              style={[
                styles.datePill,
                date === todayStr && styles.datePillActive,
              ]}
            >
              <Text
                style={[
                  styles.datePillTitle,
                  date === todayStr && styles.datePillTitleActive,
                ]}
              >
                Today
              </Text>
            </Pressable>

            <Pressable
              onPress={() => applyDate(yesterdayStr)}
              style={[
                styles.datePill,
                date === yesterdayStr && styles.datePillActive,
              ]}
            >
              <Text
                style={[
                  styles.datePillTitle,
                  date === yesterdayStr && styles.datePillTitleActive,
                ]}
              >
                Yesterday
              </Text>
            </Pressable>

            <Pressable
              onPress={openDatePicker}
              style={[
                styles.datePill,
                styles.pickDatePill,
                date !== todayStr &&
                  date !== yesterdayStr &&
                  styles.datePillActive,
              ]}
            >
              <Text
                style={[
                  styles.datePillTitle,
                  date !== todayStr &&
                    date !== yesterdayStr &&
                    styles.datePillTitleActive,
                ]}
              >
                Pick Date
              </Text>
              <Text
                style={[
                  styles.datePillSub,
                  date !== todayStr &&
                    date !== yesterdayStr &&
                    styles.datePillSubActive,
                ]}
              >
                {date}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Note */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Note</Text>
          <TextInput
            {...inputProps}
            style={styles.noteInput}
            placeholder="Optional note"
            value={note}
            onChangeText={setNote}
          />
        </View>

        {/* Live Math Preview Banner */}
        <View style={styles.previewBanner}>
          <Text style={styles.previewText}>
            {isSingleEditMode
              ? `Updating ${paymentMode.toUpperCase()} entry for ${date} • Total: ${formatInr(safeSingle)}`
              : `Cash ${formatInr(safeCash)} + Online ${formatInr(safeOnline)} = Total ${formatInr(dualTotal)}`}
          </Text>
        </View>

        {/* Primary Save Button */}
        <Pressable
          style={[styles.save, { backgroundColor: "#0F172A" }]}
          onPress={save}
        >
          <Text style={styles.saveText}>{saveButtonLabel}</Text>
        </Pressable>

        {/* Delete option in Single Edit Mode */}
        {isSingleEditMode && role === "admin" && (
          <Pressable style={styles.deleteButton} onPress={confirmDeleteSingle}>
            <Text style={styles.deleteButtonText}>Delete This Entry</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Built-in Calendar Date Picker Modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.pickerBackdrop}>
          <View style={styles.pickerCard}>
            <View style={styles.pickerHeader}>
              <Pressable
                onPress={() => changePickerMonth(-1)}
                style={styles.monthNavBtn}
              >
                <Text style={styles.monthNavText}>‹</Text>
              </Pressable>
              <Text style={styles.pickerMonthTitle}>
                {MONTH_NAMES[pickerMonth]} {pickerYear}
              </Text>
              <Pressable
                onPress={() => changePickerMonth(1)}
                style={styles.monthNavBtn}
              >
                <Text style={styles.monthNavText}>›</Text>
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {WEEK_DAYS.map((wd) => (
                <Text key={wd} style={styles.weekLabel}>
                  {wd}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const selected = cell.iso === date;
                return (
                  <Pressable
                    key={cell.iso}
                    disabled={cell.disabled}
                    onPress={() => {
                      applyDate(cell.iso!);
                      setPickerVisible(false);
                    }}
                    style={[
                      styles.dayCell,
                      selected && styles.dayCellSelected,
                      cell.disabled && styles.dayCellDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayCellText,
                        selected && styles.dayCellTextSelected,
                        cell.disabled && styles.dayCellTextDisabled,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.manualRow}>
              <TextInput
                value={manualDateInput}
                onChangeText={setManualDateInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
                style={styles.manualInput}
              />
              <Pressable
                onPress={applyManualDate}
                style={styles.manualApplyBtn}
              >
                <Text style={styles.manualApplyText}>Set</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => setPickerVisible(false)}
              style={styles.pickerCloseBtn}
            >
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, backgroundColor: "#F8FAFC" },
  page: { padding: 20, gap: 14 },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  titleBlock: { flex: 1, gap: 6 },
  title: { color: "#0F172A", fontSize: 25, fontWeight: "800" },
  workspaceBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  workspaceBadgeText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  closeButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
  },
  closeText: { color: "#0F172A", fontWeight: "700", fontSize: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fieldGroup: { gap: 6 },
  amountRow: { flexDirection: "row", gap: 10 },
  amountField: { flex: 1, gap: 6 },
  label: { color: "#0F172A", fontSize: 14, fontWeight: "700" },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  darkSelectedChip: { backgroundColor: "#0F172A", borderColor: "#0F172A" },
  selectedChip: { backgroundColor: "#B45309", borderColor: "#B45309" },
  selectedChipText: { color: "#FFFFFF", fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#FFFFFF",
    color: "#0F172A",
    fontSize: 22,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  noteInput: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#FFFFFF",
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "600",
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "#E2E8F0",
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  segmentCashActive: { backgroundColor: "#15803D" },
  segmentOnlineActive: { backgroundColor: "#1D4ED8" },
  segmentText: { color: "#475569", fontSize: 16, fontWeight: "800" },
  segmentTextActive: { color: "#FFFFFF" },
  dateButtonRow: { flexDirection: "row", gap: 8 },
  datePill: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  pickDatePill: { flex: 1.35 },
  datePillActive: { backgroundColor: "#0F172A", borderColor: "#0F172A" },
  datePillTitle: { color: "#0F172A", fontSize: 14, fontWeight: "800" },
  datePillTitleActive: { color: "#FFFFFF" },
  datePillSub: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2,
  },
  datePillSubActive: { color: "#CBD5E1" },
  previewBanner: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    padding: 13,
  },
  previewText: {
    color: "#1E3A8A",
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
  },
  save: { padding: 16, borderRadius: 14, alignItems: "center" },
  saveText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  deleteButton: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  deleteButtonText: { color: "#B91C1C", fontSize: 14, fontWeight: "800" },
  darkText: { color: "#0F172A", fontWeight: "700" },
  white: { color: "#FFFFFF", fontWeight: "800" },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 20,
  },
  pickerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  monthNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  monthNavText: { color: "#0F172A", fontSize: 22, fontWeight: "800" },
  pickerMonthTitle: { color: "#0F172A", fontSize: 17, fontWeight: "800" },
  weekRow: { flexDirection: "row" },
  weekLabel: {
    flex: 1,
    textAlign: "center",
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
  },
  daysGrid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    width: "14.28%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  dayCellSelected: { backgroundColor: "#0F172A" },
  dayCellDisabled: { opacity: 0.3 },
  dayCellText: { color: "#0F172A", fontSize: 14, fontWeight: "700" },
  dayCellTextSelected: { color: "#FFFFFF", fontWeight: "800" },
  dayCellTextDisabled: { color: "#94A3B8" },
  manualRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  manualInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#F8FAFC",
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "700",
  },
  manualApplyBtn: {
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "#0F172A",
    justifyContent: "center",
  },
  manualApplyText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  pickerCloseBtn: {
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
  },
});
