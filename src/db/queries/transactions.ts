import { randomUUID } from "expo-crypto";
import type { WorkspaceId } from "../../constants/workspaces";
import { bumpDataVersion } from "../../state/data";
import type { UserRole } from "../../state/role";
import { getLocalToday, isFutureDate } from "../../utils/date";
import { db } from "../client";

export type TransactionType = "earning" | "expense";
export type PaymentMode = "cash" | "online";
export interface Transaction {
  id: string;
  workspace_id: WorkspaceId;
  type: TransactionType;
  amount: number;
  payment_mode: PaymentMode;
  category_tag: string | null;
  note: string | null;
  entry_date: string;
  created_by_role: UserRole;
  is_deleted: number;
}
export interface NewTransaction {
  workspaceId: WorkspaceId;
  type: TransactionType;
  amount: number;
  paymentMode: PaymentMode;
  categoryTag?: string;
  note?: string;
  entryDate: string;
  createdByRole: UserRole;
}
export interface DayRegisterInput {
  workspaceId: WorkspaceId;
  type: TransactionType;
  sourceDate: string;
  entryDate: string;
  cashAmount: number;
  onlineAmount: number;
  note?: string;
  role: UserRole;
}

const today = getLocalToday;

export function addTransactions(inputs: NewTransaction[]): void {
  if (inputs.some((input) => isFutureDate(input.entryDate))) {
    throw new Error("Future-dated entries are not allowed.");
  }

  db.withTransactionSync(() => {
    for (const input of inputs) {
      const now = new Date().toISOString();
      db.runSync(
        `INSERT INTO transactions (id, workspace_id, type, amount, payment_mode, category_tag, note, entry_date, created_by, created_by_role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        randomUUID(),
        input.workspaceId,
        input.type,
        input.amount,
        input.paymentMode,
        input.categoryTag ?? null,
        input.note?.trim() || null,
        input.entryDate,
        input.createdByRole === "admin" ? "Me" : "FM",
        input.createdByRole,
        now,
        now,
      );
    }
  });
  bumpDataVersion();
}

export function addTransaction(input: NewTransaction): void {
  addTransactions([input]);
}

export function getTransaction(id: string): Transaction | null {
  return (
    db.getFirstSync<Transaction>(
      "SELECT * FROM transactions WHERE id = ?",
      id,
    ) ?? null
  );
}

export function updateTransaction(input: {
  id: string;
  amount: number;
  paymentMode: PaymentMode;
  categoryTag?: string;
  note?: string;
  entryDate: string;
  role: UserRole;
}): void {
  if (input.role !== "admin")
    throw new Error("Admin permission is required for this action.");
  if (isFutureDate(input.entryDate))
    throw new Error("Future-dated entries are not allowed.");
  db.runSync(
    `UPDATE transactions SET amount = ?, payment_mode = ?, category_tag = ?, note = ?, entry_date = ?, updated_at = ?, sync_status = 'pending' WHERE id = ? AND is_deleted = 0`,
    input.amount,
    input.paymentMode,
    input.categoryTag?.trim() || null,
    input.note?.trim() || null,
    input.entryDate,
    new Date().toISOString(),
    input.id,
  );
  bumpDataVersion();
}

export function saveDayRegister(input: DayRegisterInput): void {
  if (input.role !== "admin")
    throw new Error("Admin permission is required for this action.");
  if (isFutureDate(input.entryDate))
    throw new Error("Future-dated entries are not allowed.");
  if (input.cashAmount <= 0 && input.onlineAmount <= 0) {
    throw new Error("Enter a Cash (₹) or Online (₹) amount greater than 0.");
  }

  const trimmedNote = input.note?.trim() || null;

  db.withTransactionSync(() => {
    const now = new Date().toISOString();
    const existingRows = db.getAllSync<Transaction>(
      `SELECT * FROM transactions WHERE workspace_id = ? AND entry_date = ? AND type = ? AND is_deleted = 0 ORDER BY created_at ASC`,
      input.workspaceId,
      input.sourceDate,
      input.type,
    );

    const reconcileMode = (mode: PaymentMode, targetAmount: number) => {
      const modeRows = existingRows.filter((row) => row.payment_mode === mode);
      if (targetAmount > 0) {
        if (modeRows.length > 0) {
          const primary = modeRows[0];
          const nextNote = trimmedNote !== null ? trimmedNote : primary.note;
          db.runSync(
            `UPDATE transactions SET amount = ?, entry_date = ?, note = ?, updated_at = ?, sync_status = 'pending' WHERE id = ? AND is_deleted = 0`,
            targetAmount,
            input.entryDate,
            nextNote,
            now,
            primary.id,
          );
          for (const extra of modeRows.slice(1)) {
            db.runSync(
              `UPDATE transactions SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE id = ?`,
              now,
              extra.id,
            );
          }
        } else {
          db.runSync(
            `INSERT INTO transactions (id, workspace_id, type, amount, payment_mode, category_tag, note, entry_date, created_by, created_by_role, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            randomUUID(),
            input.workspaceId,
            input.type,
            targetAmount,
            mode,
            null,
            trimmedNote,
            input.entryDate,
            "Me",
            input.role,
            now,
            now,
          );
        }
      } else {
        for (const row of modeRows) {
          db.runSync(
            `UPDATE transactions SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE id = ?`,
            now,
            row.id,
          );
        }
      }
    };

    reconcileMode("cash", input.cashAmount);
    reconcileMode("online", input.onlineAmount);
  });

  bumpDataVersion();
}

export function softDeleteTransaction(id: string, role: UserRole): void {
  if (role !== "admin")
    throw new Error("Admin permission is required for this action.");
  db.runSync(
    `UPDATE transactions SET is_deleted = 1, updated_at = ?, sync_status = 'pending' WHERE id = ?`,
    new Date().toISOString(),
    id,
  );
  bumpDataVersion();
}

export function getTransactions(
  workspaceId?: WorkspaceId,
  entryDate = today(),
): Transaction[] {
  const rows = workspaceId
    ? db.getAllSync<Transaction>(
        `SELECT * FROM transactions WHERE workspace_id = ? AND entry_date = ? AND is_deleted = 0 ORDER BY created_at DESC`,
        workspaceId,
        entryDate,
      )
    : db.getAllSync<Transaction>(
        `SELECT * FROM transactions WHERE entry_date = ? AND is_deleted = 0 ORDER BY created_at DESC`,
        entryDate,
      );
  return rows;
}

export function getDateRangeTransactions(
  from: string,
  to: string,
  workspaceId?: WorkspaceId,
): Transaction[] {
  return workspaceId
    ? db.getAllSync<Transaction>(
        `SELECT * FROM transactions WHERE workspace_id = ? AND entry_date BETWEEN ? AND ? AND is_deleted = 0 ORDER BY entry_date DESC, created_at DESC`,
        workspaceId,
        from,
        to,
      )
    : db.getAllSync<Transaction>(
        `SELECT * FROM transactions WHERE entry_date BETWEEN ? AND ? AND is_deleted = 0 ORDER BY entry_date DESC, created_at DESC`,
        from,
        to,
      );
}

export function searchTransactions(term: string): Transaction[] {
  const amount = Number(term);
  const amountClause =
    Number.isFinite(amount) && term.trim() !== ""
      ? ` OR amount = ${amount}`
      : "";
  return db.getAllSync<Transaction>(
    `SELECT * FROM transactions WHERE is_deleted = 0 AND (LOWER(COALESCE(note, '')) LIKE ? OR LOWER(COALESCE(category_tag, '')) LIKE ?${amountClause}) ORDER BY entry_date DESC, created_at DESC`,
    `%${term.toLowerCase()}%`,
    `%${term.toLowerCase()}%`,
  );
}

export function getDateTotals(
  transactions: Transaction[],
): Array<{ date: string; cash: number; online: number; expenses: number }> {
  const byDate = new Map<
    string,
    { date: string; cash: number; online: number; expenses: number }
  >();
  for (const row of transactions) {
    const current = byDate.get(row.entry_date) ?? {
      date: row.entry_date,
      cash: 0,
      online: 0,
      expenses: 0,
    };
    if (row.type === "earning") current[row.payment_mode] += row.amount;
    else current.expenses += row.amount;
    byDate.set(row.entry_date, current);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export interface MonthSummary {
  cash: number;
  online: number;
  expenses: number;
  net: number;
}
export function getMonthSummary(
  workspaceId: WorkspaceId,
  month = getLocalToday().slice(0, 7),
): MonthSummary {
  const row = db.getFirstSync<{
    cash: number;
    online: number;
    expenses: number;
  }>(
    `SELECT COALESCE(SUM(CASE WHEN type = 'earning' AND payment_mode = 'cash' THEN amount ELSE 0 END), 0) AS cash, COALESCE(SUM(CASE WHEN type = 'earning' AND payment_mode = 'online' THEN amount ELSE 0 END), 0) AS online, COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses FROM transactions WHERE workspace_id = ? AND is_deleted = 0 AND entry_date LIKE ?`,
    workspaceId,
    `${month}%`,
  );
  const cash = Number(row?.cash ?? 0);
  const online = Number(row?.online ?? 0);
  const expenses = Number(row?.expenses ?? 0);
  return { cash, online, expenses, net: cash + online - expenses };
}
export function getMonthlyCategoryBreakdown(
  workspaceId: WorkspaceId,
  month = getLocalToday().slice(0, 7),
): Array<{ category: string; amount: number }> {
  return db.getAllSync<{ category: string; amount: number }>(
    `SELECT COALESCE(NULLIF(category_tag, ''), 'Other') AS category, SUM(amount) AS amount FROM transactions WHERE workspace_id = 'house_main' AND type = 'expense' AND entry_date >= ? AND entry_date <= ? AND is_deleted = 0 GROUP BY category ORDER BY amount DESC`,
    `${month}-01`,
    `${month}-31`,
  );
}
