import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  addWorkerLedger,
  addWorkerLedgerSplit,
  createWorker,
  getAttendance,
  getWorker,
  getWorkerLedgerEntries,
  getWorkerMonthSummary,
  getWorkerSettlements,
  recordAttendance,
  settleWorkerSalary,
  softDeleteWorker,
  softDeleteWorkerLedger,
  updateWorker,
  updateWorkerLedger,
  type AttendanceStatus,
  type WorkerLedgerEntry,
  type WorkerLedgerType,
} from "../../db/queries/workers";
import { useRoleStore } from "../../state/role";
import {
  clampToToday,
  getLocalToday,
  isFutureDate,
  shiftDate,
} from "../../utils/date";
import {
  downloadPdfToDevice,
  salarySlipHtml,
  sharePdf,
} from "../../utils/exportGenerator";
import { formatCurrency } from "../../utils/format";

const monthNow = () => getLocalToday().slice(0, 7);
const pillColors: Record<AttendanceStatus, string> = {
  P: "#059669",
  H: "#D97706",
  A: "#DC2626",
};
const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const FULL_MONTHS = [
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
const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const formatMonth = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${monthNames[monthNumber - 1]} ${String(year).slice(-2)}`;
};
const shiftMonth = (month: string, offset: number) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const ledgerTypeLabel = (t: WorkerLedgerType) =>
  t === "goods_cost"
    ? "Goods"
    : t === "advance_current"
      ? "Current Advance"
      : "Carry-Fwd Loan";

export default function WorkerDetailModal() {
  const insets = useSafeAreaInsets();
  const { workerId } = useLocalSearchParams<{ workerId?: string }>();
  const role = useRoleStore((s) => s.profile?.role ?? "member");
  const isAdmin = role === "admin";

  const todayStr = getLocalToday();
  const yesterdayStr = shiftDate(todayStr, -1);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [salary, setSalary] = useState("");
  const [opening, setOpening] = useState("");
  const [month, setMonth] = useState(monthNow());
  const [attDate, setAttDate] = useState(todayStr);
  const [attStatus, setAttStatus] = useState<AttendanceStatus>("P");

  // New Goods & Advances form state
  const [ledgerType, setLedgerType] = useState<WorkerLedgerType>("goods_cost");
  const [amount, setAmount] = useState("");
  const [cashAdvance, setCashAdvance] = useState("");
  const [onlineAdvance, setOnlineAdvance] = useState("");
  const [ledgerDate, setLedgerDate] = useState(todayStr);
  const [note, setNote] = useState("");

  // Edit Single Worker Ledger Entry modal state
  const [editingEntry, setEditingEntry] = useState<WorkerLedgerEntry | null>(
    null,
  );
  const [editEntryType, setEditEntryType] =
    useState<WorkerLedgerType>("advance_current");
  const [editEntryMode, setEditEntryMode] = useState<"cash" | "online">("cash");
  const [editEntryAmount, setEditEntryAmount] = useState("");
  const [editEntryDate, setEditEntryDate] = useState(todayStr);
  const [editEntryNote, setEditEntryNote] = useState("");

  // Reusable Calendar Picker state ('new' | 'edit')
  const [pickerTarget, setPickerTarget] = useState<"new" | "edit" | null>(null);
  const [pickerYear, setPickerYear] = useState(() =>
    Number(todayStr.slice(0, 4)),
  );
  const [pickerMonth, setPickerMonth] = useState(
    () => Number(todayStr.slice(5, 7)) - 1,
  );
  const [manualDateInput, setManualDateInput] = useState(todayStr);

  const [deduction, setDeduction] = useState("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "online">("cash");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  void refresh;

  const worker = workerId ? getWorker(workerId) : null;
  const summary = workerId ? getWorkerMonthSummary(workerId, month) : null;
  const attendance = workerId ? getAttendance(workerId, month) : [];
  const ledgerEntries = workerId ? getWorkerLedgerEntries(workerId, month) : [];
  const settlements = workerId ? getWorkerSettlements(workerId) : [];
  const existing = settlements.find((s) => s.settlement_month === month);

  const slip = (s: (typeof settlements)[number]) =>
    salarySlipHtml({
      workerName: worker?.name ?? "Worker",
      month: s.settlement_month,
      baseSalary: s.base_salary,
      totalOffs: s.total_offs,
      unusedOffBonus: s.unused_off_bonus,
      offDeduction: s.off_deduction,
      goodsCostTotal: s.goods_cost_total,
      currentMonthAdvance: s.current_month_advance,
      carryForwardBefore: s.carry_forward_before,
      carryForwardDeducted: s.carry_forward_deducted,
      carryForwardAfter: s.carry_forward_after,
      finalPayout: s.final_payout,
      paymentMode: s.payment_mode,
    });

  const openDatePicker = (target: "new" | "edit") => {
    const current = target === "new" ? ledgerDate : editEntryDate;
    const [y, m] = current.split("-").map(Number);
    if (y && m) {
      setPickerYear(y);
      setPickerMonth(m - 1);
    }
    setManualDateInput(current);
    setPickerTarget(target);
  };

  const applyPickedDate = (iso: string) => {
    const safe = clampToToday(iso);
    if (pickerTarget === "edit") {
      setEditEntryDate(safe);
    } else {
      setLedgerDate(safe);
    }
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
    applyPickedDate(trimmed);
    setPickerTarget(null);
  };

  const header = (
    <View
      style={[styles.header, { paddingTop: Math.max(insets.top, 24) + 10 }]}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>‹</Text>
      </Pressable>
      <View style={styles.headerTitleBlock}>
        <Text style={styles.headerTitle}>{worker?.name ?? "Add Worker"}</Text>
        <View style={styles.workerBadge}>
          <Text style={styles.workerBadgeText}>
            {worker ? "Workers Ledger" : "New Staff"}
          </Text>
        </View>
      </View>
      {workerId && isAdmin ? (
        <Pressable
          onPress={() => {
            setName(worker?.name ?? "");
            setSalary(String(worker?.base_monthly_salary ?? ""));
            setOpening(String(worker?.opening_carry_forward ?? ""));
            setEditing(true);
          }}
        >
          <Text style={styles.edit}>Edit</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const saveNew = () => {
    if (isAdmin && name.trim()) {
      createWorker({
        name,
        phone,
        baseMonthlySalary: Number(salary) || 0,
        openingCarryForward: Number(opening) || 0,
        role,
      });
      router.back();
    }
  };

  const saveEdit = () => {
    try {
      if (!workerId) return;
      updateWorker({
        workerId,
        name: name || worker?.name || "",
        baseMonthlySalary: Number(salary) || 0,
        openingCarryForward: Number(opening) || 0,
        role,
      });
      setEditing(false);
      setRefresh((v) => v + 1);
    } catch (e) {
      Alert.alert("Update failed", e instanceof Error ? e.message : String(e));
    }
  };

  const saveAttendance = () => {
    try {
      if (!workerId) return;
      recordAttendance({
        workerId,
        attendanceDate: attDate,
        status: attStatus,
        shopId: "shop_vastralaya",
        role,
      });
      setRefresh((v) => v + 1);
    } catch (e) {
      Alert.alert(
        "Attendance failed",
        e instanceof Error ? e.message : String(e),
      );
    }
  };

  const parsedCashAdv = Number(cashAdvance.replace(/,/g, "").trim() || 0);
  const parsedOnlineAdv = Number(onlineAdvance.replace(/,/g, "").trim() || 0);
  const safeCashAdv =
    Number.isFinite(parsedCashAdv) && parsedCashAdv > 0 ? parsedCashAdv : 0;
  const safeOnlineAdv =
    Number.isFinite(parsedOnlineAdv) && parsedOnlineAdv > 0
      ? parsedOnlineAdv
      : 0;
  const totalAdv = safeCashAdv + safeOnlineAdv;

  const saveLedger = () => {
    try {
      if (!workerId) throw new Error("Worker not found.");
      const safeDate = clampToToday(ledgerDate);

      if (ledgerType === "goods_cost") {
        const value = Number(amount.replace(/,/g, "").trim());
        if (!Number.isFinite(value) || value <= 0)
          throw new Error("Amount must be greater than zero.");
        addWorkerLedger({
          workerId,
          entryType: "goods_cost",
          amount: value,
          shopId: "shop_vastralaya",
          itemNote: note,
          entryDate: safeDate,
          role,
        });
        setAmount("");
      } else {
        if (
          !Number.isFinite(parsedCashAdv) ||
          !Number.isFinite(parsedOnlineAdv) ||
          parsedCashAdv < 0 ||
          parsedOnlineAdv < 0
        ) {
          throw new Error("Enter valid Cash (₹) and Online (₹) amounts.");
        }
        if (safeCashAdv <= 0 && safeOnlineAdv <= 0) {
          throw new Error(
            "Enter a Cash (₹) or Online (₹) amount greater than zero.",
          );
        }
        addWorkerLedgerSplit({
          workerId,
          entryType: ledgerType,
          cashAmount: safeCashAdv,
          onlineAmount: safeOnlineAdv,
          shopId: "shop_vastralaya",
          itemNote: note,
          entryDate: safeDate,
          role,
        });
        setCashAdvance("");
        setOnlineAdvance("");
      }

      setNote("");
      setMonth(safeDate.slice(0, 7));
      setRefresh((v) => v + 1);
    } catch (e) {
      Alert.alert(
        "Save Entry failed",
        e instanceof Error ? e.message : String(e),
      );
    }
  };

  const openEditLedgerEntry = (entry: WorkerLedgerEntry) => {
    if (!isAdmin) return;
    setEditingEntry(entry);
    setEditEntryType(entry.entry_type);
    setEditEntryMode(entry.payment_mode ?? "cash");
    setEditEntryAmount(String(entry.amount));
    setEditEntryDate(entry.entry_date);
    setEditEntryNote(entry.item_note ?? "");
  };

  const saveEditedLedgerEntry = () => {
    if (!editingEntry) return;
    try {
      const value = Number(editEntryAmount.replace(/,/g, "").trim());
      if (!Number.isFinite(value) || value <= 0) {
        Alert.alert(
          "Amount required",
          "Enter an Amount (₹) greater than zero.",
        );
        return;
      }
      const safeDate = clampToToday(editEntryDate);
      updateWorkerLedger({
        id: editingEntry.id,
        entryType: editEntryType,
        amount: value,
        paymentMode: editEntryType === "goods_cost" ? null : editEntryMode,
        itemNote: editEntryNote,
        entryDate: safeDate,
        role,
      });
      setEditingEntry(null);
      setMonth(safeDate.slice(0, 7));
      setRefresh((v) => v + 1);
    } catch (e) {
      Alert.alert("Update failed", e instanceof Error ? e.message : String(e));
    }
  };

  const deleteEditedLedgerEntry = () => {
    if (!editingEntry) return;
    Alert.alert(
      "Delete worker entry?",
      `Remove ${formatCurrency(editingEntry.amount)} (${ledgerTypeLabel(editingEntry.entry_type)}) from ${editingEntry.entry_date}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            try {
              softDeleteWorkerLedger(editingEntry.id, role);
              setEditingEntry(null);
              setRefresh((v) => v + 1);
            } catch (e) {
              Alert.alert(
                "Delete failed",
                e instanceof Error ? e.message : String(e),
              );
            }
          },
        },
      ],
    );
  };

  const doSettle = () => {
    try {
      if (!workerId) return;
      const result = settleWorkerSalary({
        workerId,
        settlementMonth: month,
        carryForwardDeductionNow: Number(deduction) || 0,
        paymentMode,
        role,
      });
      setMessage("Salary settled and archived.");
      setRefresh((v) => v + 1);
      void sharePdf(slip(result), `${worker?.name ?? "Worker"}_${month}`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  };
  const settle = () =>
    existing
      ? Alert.alert(
          "Re-settle salary?",
          "Update this month’s existing settlement?",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Re-settle", onPress: doSettle },
          ],
        )
      : doSettle();

  if (!workerId) {
    return (
      <View style={styles.page}>
        {header}
        <ScrollView
          contentContainerStyle={[
            styles.addContent,
            { paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={styles.field}>
            <Text style={styles.label}>Worker Name</Text>
            <TextInput
              autoFocus
              placeholder="e.g. Ramesh Kumar"
              placeholderTextColor="#94A3B8"
              value={name}
              onChangeText={setName}
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Phone / Role</Text>
            <TextInput
              placeholder="e.g. 9876543210 or Helper"
              placeholderTextColor="#94A3B8"
              value={phone}
              onChangeText={setPhone}
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Monthly Base Salary (₹)</Text>
            <TextInput
              placeholder="0"
              placeholderTextColor="#94A3B8"
              value={salary}
              onChangeText={setSalary}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Opening Carry-Forward (₹)</Text>
            <TextInput
              placeholder="0"
              placeholderTextColor="#94A3B8"
              value={opening}
              onChangeText={setOpening}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <Pressable style={styles.primary} onPress={saveNew}>
            <Text style={styles.white}>Save Worker</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.detailContent,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        {editing ? (
          <View style={styles.editBox}>
            <View style={styles.field}>
              <Text style={styles.label}>Worker Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Worker name"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Monthly Base Salary (₹)</Text>
              <TextInput
                value={salary}
                onChangeText={setSalary}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Opening Carry-Forward (₹)</Text>
              <TextInput
                value={opening}
                onChangeText={setOpening}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
            <Pressable style={styles.primary} onPress={saveEdit}>
              <Text style={styles.white}>Save Changes</Text>
            </Pressable>
            <Pressable
              style={styles.delete}
              onPress={() => {
                softDeleteWorker(workerId, role);
                router.back();
              }}
            >
              <Text style={styles.deleteText}>Delete / Deactivate Worker</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.subtitle}>
          Base salary ₹{worker?.base_monthly_salary.toFixed(2)} · Carry-forward
          ₹{worker?.carry_forward_balance.toFixed(2)}
        </Text>

        <View style={styles.monthStepper}>
          <Pressable onPress={() => setMonth((value) => shiftMonth(value, -1))}>
            <Text style={styles.step}>‹</Text>
          </Pressable>
          <Text style={styles.monthLabel}>{formatMonth(month)}</Text>
          <Pressable onPress={() => setMonth((value) => shiftMonth(value, 1))}>
            <Text style={styles.step}>›</Text>
          </Pressable>
        </View>

        {/* Attendance Section */}
        <Text style={styles.section}>Attendance · {attDate}</Text>
        <View style={styles.stepper}>
          <Pressable onPress={() => setAttDate((v) => shiftDate(v, -1))}>
            <Text style={styles.step}>‹</Text>
          </Pressable>
          <Text style={styles.dateCenterText}>{attDate}</Text>
          <Pressable
            disabled={attDate >= todayStr}
            onPress={() => setAttDate((v) => shiftDate(v, 1))}
          >
            <Text style={[styles.step, attDate >= todayStr && styles.disabled]}>
              ›
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          {(["P", "H", "A"] as AttendanceStatus[]).map((s) => (
            <Pressable
              key={s}
              style={[
                styles.pill,
                attStatus === s
                  ? {
                      backgroundColor: pillColors[s],
                      borderColor: pillColors[s],
                    }
                  : styles.inactive,
              ]}
              onPress={() => setAttStatus(s)}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.pillText, attStatus === s && styles.white]}
              >
                {s === "P" ? "Present" : s === "H" ? "Half Day" : "Absent"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.primary} onPress={saveAttendance}>
          <Text style={styles.white}>Save Attendance</Text>
        </Pressable>
        <Text style={styles.muted}>
          {attendance.length} records in {formatMonth(month)}
        </Text>

        {/* Goods & Advances Section */}
        <Text style={styles.section}>Goods & Advances</Text>
        <View style={styles.row}>
          {(
            [
              "goods_cost",
              "advance_current",
              "advance_carry_forward",
            ] as WorkerLedgerType[]
          ).map((t) => (
            <Pressable
              key={t}
              style={[
                styles.pill,
                ledgerType === t ? styles.selected : styles.inactive,
              ]}
              onPress={() => setLedgerType(t)}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.pillText, ledgerType === t && styles.white]}
              >
                {t === "goods_cost"
                  ? "Goods"
                  : t === "advance_current"
                    ? "Current"
                    : "Carry-Fwd"}
              </Text>
            </Pressable>
          ))}
        </View>

        {ledgerType === "goods_cost" ? (
          <View style={styles.field}>
            <Text style={styles.label}>Goods Cost Amount (₹)</Text>
            <TextInput
              placeholder="0"
              placeholderTextColor="#94A3B8"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
        ) : (
          <>
            <View style={styles.amountRow}>
              <View style={styles.amountField}>
                <Text style={styles.label}>Cash (₹)</Text>
                <TextInput
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  value={cashAdvance}
                  onChangeText={setCashAdvance}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
              <View style={styles.amountField}>
                <Text style={styles.label}>Online (₹)</Text>
                <TextInput
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  value={onlineAdvance}
                  onChangeText={setOnlineAdvance}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
            </View>
            <View style={styles.previewBanner}>
              <Text style={styles.previewText}>
                Cash {formatCurrency(safeCashAdv)} + Online{" "}
                {formatCurrency(safeOnlineAdv)} = Total{" "}
                {formatCurrency(totalAdv)}
              </Text>
            </View>
          </>
        )}

        {/* One-Tap Date Buttons for Goods & Advances */}
        <View style={styles.field}>
          <Text style={styles.label}>Entry Date</Text>
          <View style={styles.dateButtonRow}>
            <Pressable
              onPress={() => setLedgerDate(todayStr)}
              style={[
                styles.datePill,
                ledgerDate === todayStr && styles.datePillActive,
              ]}
            >
              <Text
                style={[
                  styles.datePillTitle,
                  ledgerDate === todayStr && styles.datePillTitleActive,
                ]}
              >
                Today
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLedgerDate(yesterdayStr)}
              style={[
                styles.datePill,
                ledgerDate === yesterdayStr && styles.datePillActive,
              ]}
            >
              <Text
                style={[
                  styles.datePillTitle,
                  ledgerDate === yesterdayStr && styles.datePillTitleActive,
                ]}
              >
                Yesterday
              </Text>
            </Pressable>
            <Pressable
              onPress={() => openDatePicker("new")}
              style={[
                styles.datePill,
                styles.pickDatePill,
                ledgerDate !== todayStr &&
                  ledgerDate !== yesterdayStr &&
                  styles.datePillActive,
              ]}
            >
              <Text
                style={[
                  styles.datePillTitle,
                  ledgerDate !== todayStr &&
                    ledgerDate !== yesterdayStr &&
                    styles.datePillTitleActive,
                ]}
              >
                Pick Date
              </Text>
              <Text
                style={[
                  styles.datePillSub,
                  ledgerDate !== todayStr &&
                    ledgerDate !== yesterdayStr &&
                    styles.datePillSubActive,
                ]}
              >
                {ledgerDate}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Optional Note / Cost-Price Item</Text>
          <TextInput
            placeholder="e.g. Shirt or advance note"
            placeholderTextColor="#94A3B8"
            value={note}
            onChangeText={setNote}
            style={styles.noteInput}
          />
        </View>
        <Pressable style={styles.primary} onPress={saveLedger}>
          <Text style={styles.white}>Save Entry</Text>
        </Pressable>

        {/* Editable Goods & Advances History for Selected Month */}
        <Text style={styles.section}>Entries in {formatMonth(month)}</Text>
        {ledgerEntries.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.muted}>
              No goods or advances recorded in {formatMonth(month)}.
            </Text>
          </View>
        ) : (
          ledgerEntries.map((entry) => {
            const isGoods = entry.entry_type === "goods_cost";
            const isCash = entry.payment_mode === "cash";
            const badgeText = isGoods ? "GOODS" : isCash ? "CASH" : "ONLINE";
            const badgeStyle = isGoods
              ? styles.goodsBadge
              : isCash
                ? styles.cashBadge
                : styles.onlineBadge;
            const badgeTextStyle = isGoods
              ? styles.goodsBadgeText
              : isCash
                ? styles.cashBadgeText
                : styles.onlineBadgeText;

            return (
              <View key={entry.id} style={styles.entryCard}>
                <View style={[styles.modeBadge, badgeStyle]}>
                  <Text style={[styles.modeBadgeText, badgeTextStyle]}>
                    {badgeText}
                  </Text>
                </View>

                <View style={styles.entryInfo}>
                  <Text style={styles.entryAmount}>
                    {formatCurrency(entry.amount)}
                  </Text>
                  <Text style={styles.entrySubtitle} numberOfLines={1}>
                    {entry.entry_date} · {ledgerTypeLabel(entry.entry_type)}
                    {entry.item_note ? ` · ${entry.item_note}` : ""}
                  </Text>
                </View>

                {isAdmin && (
                  <Pressable
                    onPress={() => openEditLedgerEntry(entry)}
                    style={styles.entryEditBtn}
                  >
                    <Text style={styles.entryEditText}>Edit</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )}

        {/* Month Summary */}
        <Text style={styles.section}>Month Summary</Text>
        <Text style={styles.summaryLine}>
          Goods at cost: {formatCurrency(summary?.goodsCostTotal ?? 0)}
        </Text>
        <Text style={styles.summaryLine}>
          Current advances: {formatCurrency(summary?.currentMonthAdvance ?? 0)}
        </Text>

        {/* Admin Month-End Settlement with Cash/Online Toggle */}
        {isAdmin ? (
          <>
            <Text style={styles.section}>Admin Month-End Settlement</Text>
            <View style={styles.field}>
              <Text style={styles.label}>Payout Payment Mode</Text>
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
            <View style={styles.field}>
              <Text style={styles.label}>Carry-Forward Deduction (₹)</Text>
              <TextInput
                placeholder="0"
                placeholderTextColor="#94A3B8"
                value={deduction}
                onChangeText={setDeduction}
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
            <Pressable style={styles.primary} onPress={settle}>
              <Text style={styles.white}>
                {existing
                  ? "Re-settle & Update Salary PDF"
                  : "Settle & Share Salary PDF"}
              </Text>
            </Pressable>
          </>
        ) : null}

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <Text style={styles.section}>Salary History Archive</Text>
        {settlements.map((s) => (
          <View style={styles.archive} key={s.id}>
            <Text style={styles.summaryLine}>
              {s.settlement_month} · Final payout{" "}
              {formatCurrency(s.final_payout)} ({s.payment_mode.toUpperCase()})
            </Text>
            {isAdmin ? (
              <View style={styles.row}>
                <Pressable
                  style={styles.exportButton}
                  onPress={() =>
                    void downloadPdfToDevice(
                      slip(s),
                      `Salary_${worker?.name ?? "Worker"}_${s.settlement_month}`,
                    )
                  }
                >
                  <Text style={styles.white}>Download PDF</Text>
                </Pressable>
                <Pressable
                  style={styles.exportButton}
                  onPress={() =>
                    void sharePdf(
                      slip(s),
                      `Salary_${worker?.name ?? "Worker"}_${s.settlement_month}`,
                    )
                  }
                >
                  <Text style={styles.white}>Share PDF</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>

      {/* Edit Single Worker Entry Modal */}
      <Modal
        visible={Boolean(editingEntry)}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingEntry(null)}
      >
        <View style={styles.pickerBackdrop}>
          <View style={styles.editModalCard}>
            <View style={styles.editModalHeader}>
              <View>
                <Text style={styles.editModalTitle}>Edit Worker Entry</Text>
                <View style={styles.workerBadge}>
                  <Text style={styles.workerBadgeText}>
                    {worker?.name ?? "Worker"}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setEditingEntry(null)}
                style={styles.closePillBtn}
              >
                <Text style={styles.closePillText}>Close</Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              {(
                [
                  "goods_cost",
                  "advance_current",
                  "advance_carry_forward",
                ] as WorkerLedgerType[]
              ).map((t) => (
                <Pressable
                  key={t}
                  style={[
                    styles.pill,
                    editEntryType === t ? styles.selected : styles.inactive,
                  ]}
                  onPress={() => setEditEntryType(t)}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.pillText,
                      editEntryType === t && styles.white,
                    ]}
                  >
                    {t === "goods_cost"
                      ? "Goods"
                      : t === "advance_current"
                        ? "Current"
                        : "Carry-Fwd"}
                  </Text>
                </Pressable>
              ))}
            </View>

            {editEntryType !== "goods_cost" && (
              <View style={styles.segmentWrap}>
                <Pressable
                  onPress={() => setEditEntryMode("cash")}
                  style={[
                    styles.segmentBtn,
                    editEntryMode === "cash" && styles.segmentCashActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      editEntryMode === "cash" && styles.segmentTextActive,
                    ]}
                  >
                    Cash
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setEditEntryMode("online")}
                  style={[
                    styles.segmentBtn,
                    editEntryMode === "online" && styles.segmentOnlineActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      editEntryMode === "online" && styles.segmentTextActive,
                    ]}
                  >
                    Online
                  </Text>
                </Pressable>
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>Amount (₹)</Text>
              <TextInput
                value={editEntryAmount}
                onChangeText={setEditEntryAmount}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Date</Text>
              <View style={styles.dateButtonRow}>
                <Pressable
                  onPress={() => setEditEntryDate(todayStr)}
                  style={[
                    styles.datePill,
                    editEntryDate === todayStr && styles.datePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.datePillTitle,
                      editEntryDate === todayStr && styles.datePillTitleActive,
                    ]}
                  >
                    Today
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setEditEntryDate(yesterdayStr)}
                  style={[
                    styles.datePill,
                    editEntryDate === yesterdayStr && styles.datePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.datePillTitle,
                      editEntryDate === yesterdayStr &&
                        styles.datePillTitleActive,
                    ]}
                  >
                    Yesterday
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openDatePicker("edit")}
                  style={[
                    styles.datePill,
                    styles.pickDatePill,
                    editEntryDate !== todayStr &&
                      editEntryDate !== yesterdayStr &&
                      styles.datePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.datePillTitle,
                      editEntryDate !== todayStr &&
                        editEntryDate !== yesterdayStr &&
                        styles.datePillTitleActive,
                    ]}
                  >
                    Pick Date
                  </Text>
                  <Text
                    style={[
                      styles.datePillSub,
                      editEntryDate !== todayStr &&
                        editEntryDate !== yesterdayStr &&
                        styles.datePillSubActive,
                    ]}
                  >
                    {editEntryDate}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Note</Text>
              <TextInput
                value={editEntryNote}
                onChangeText={setEditEntryNote}
                placeholder="Optional note"
                placeholderTextColor="#94A3B8"
                style={styles.noteInput}
              />
            </View>

            <Pressable style={styles.primary} onPress={saveEditedLedgerEntry}>
              <Text style={styles.white}>Update Entry</Text>
            </Pressable>

            <Pressable style={styles.delete} onPress={deleteEditedLedgerEntry}>
              <Text style={styles.deleteText}>Delete This Entry</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Built-in Calendar Date Picker Modal */}
      <Modal
        visible={pickerTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerTarget(null)}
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
                {FULL_MONTHS[pickerMonth]} {pickerYear}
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
                const activeTargetDate =
                  pickerTarget === "edit" ? editEntryDate : ledgerDate;
                const selected = cell.iso === activeTargetDate;
                return (
                  <Pressable
                    key={cell.iso}
                    disabled={cell.disabled}
                    onPress={() => {
                      applyPickedDate(cell.iso!);
                      setPickerTarget(null);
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
              onPress={() => setPickerTarget(null)}
              style={styles.pickerCloseBtn}
            >
              <Text style={styles.closePillText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    zIndex: 2,
    elevation: 2,
  },
  back: { color: "#0F172A", fontSize: 36, width: 42 },
  headerTitleBlock: { flex: 1, gap: 4 },
  headerTitle: { color: "#0F172A", fontSize: 21, fontWeight: "800" },
  workerBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#4C1D95",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  workerBadgeText: { color: "#FFF", fontSize: 11, fontWeight: "800" },
  edit: { color: "#1E3A8A", fontWeight: "800", fontSize: 15 },
  addContent: { padding: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  detailContent: { padding: 20, paddingTop: 12, paddingBottom: 32, gap: 12 },
  field: { gap: 6 },
  label: { color: "#0F172A", fontSize: 14, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 11,
    padding: 13,
    backgroundColor: "#FFF",
    color: "#0F172A",
    fontSize: 20,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  noteInput: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 11,
    padding: 13,
    backgroundColor: "#FFF",
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "600",
  },
  amountRow: { flexDirection: "row", gap: 10 },
  amountField: { flex: 1, gap: 6 },
  previewBanner: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 11,
    padding: 11,
  },
  previewText: {
    color: "#1E3A8A",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  subtitle: { color: "#475569", fontWeight: "600" },
  summaryLine: { color: "#0F172A", fontSize: 15, fontWeight: "600" },
  section: { marginTop: 12, color: "#0F172A", fontSize: 18, fontWeight: "800" },
  row: { flexDirection: "row", gap: 8 },
  pill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  inactive: { backgroundColor: "#FFF", borderColor: "#CBD5E1" },
  selected: { backgroundColor: "#4C1D95", borderColor: "#4C1D95" },
  pillText: { color: "#334155", fontWeight: "700" },
  white: { color: "#FFF", fontWeight: "800" },
  primary: {
    padding: 14,
    borderRadius: 11,
    alignItems: "center",
    backgroundColor: "#0F172A",
  },
  stepper: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  dateCenterText: { color: "#0F172A", fontWeight: "700", fontSize: 15 },
  monthStepper: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    minHeight: 58,
  },
  monthLabel: {
    color: "#0F172A",
    fontSize: 22,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  step: { color: "#0F172A", padding: 10, fontSize: 26, fontWeight: "800" },
  disabled: { opacity: 0.3 },
  muted: { color: "#64748B", fontSize: 13 },
  message: { color: "#166534", fontWeight: "700" },
  archive: {
    padding: 13,
    gap: 8,
    backgroundColor: "#FFF",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  exportButton: {
    flex: 1,
    padding: 10,
    alignItems: "center",
    backgroundColor: "#1E4D8F",
    borderRadius: 8,
  },
  editBox: {
    gap: 10,
    padding: 14,
    backgroundColor: "#EDE9FE",
    borderRadius: 14,
  },
  delete: {
    padding: 13,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    borderRadius: 11,
  },
  deleteText: { color: "#991B1B", fontWeight: "800" },

  dateButtonRow: { flexDirection: "row", gap: 8 },
  datePill: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  pickDatePill: { flex: 1.35 },
  datePillActive: { backgroundColor: "#0F172A", borderColor: "#0F172A" },
  datePillTitle: { color: "#0F172A", fontSize: 13, fontWeight: "800" },
  datePillTitleActive: { color: "#FFF" },
  datePillSub: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2,
  },
  datePillSubActive: { color: "#CBD5E1" },

  emptyCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
  },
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
  goodsBadge: { backgroundColor: "#F3E8FF" },
  modeBadgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.4 },
  cashBadgeText: { color: "#15803D" },
  onlineBadgeText: { color: "#1D4ED8" },
  goodsBadgeText: { color: "#6D28D9" },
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

  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "#E2E8F0",
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 9,
    alignItems: "center",
  },
  segmentCashActive: { backgroundColor: "#15803D" },
  segmentOnlineActive: { backgroundColor: "#1D4ED8" },
  segmentText: { color: "#475569", fontSize: 15, fontWeight: "800" },
  segmentTextActive: { color: "#FFF" },

  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: 20,
  },
  editModalCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  editModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  editModalTitle: {
    color: "#0F172A",
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  closePillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
  },
  closePillText: { color: "#0F172A", fontWeight: "700", fontSize: 13 },

  pickerCard: {
    backgroundColor: "#FFF",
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
  dayCellTextSelected: { color: "#FFF", fontWeight: "800" },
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
  manualApplyText: { color: "#FFF", fontWeight: "800", fontSize: 14 },
  pickerCloseBtn: {
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
  },
});
