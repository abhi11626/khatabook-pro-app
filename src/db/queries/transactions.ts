import { randomUUID } from 'expo-crypto';
import { db } from '../client';
import type { UserRole } from '../../state/role';
import type { WorkspaceId } from '../../constants/workspaces';
import { getLocalToday, isFutureDate } from '../../utils/date';
import { bumpDataVersion } from '../../state/data';

export type TransactionType = 'earning' | 'expense';
export type PaymentMode = 'cash' | 'online';
export interface Transaction {
  id: string; workspace_id: WorkspaceId; type: TransactionType; amount: number;
  payment_mode: PaymentMode; category_tag: string | null; note: string | null;
  entry_date: string; created_by_role: UserRole; is_deleted: number;
}
export interface NewTransaction {
  workspaceId: WorkspaceId; type: TransactionType; amount: number; paymentMode: PaymentMode;
  categoryTag?: string; note?: string; entryDate: string; createdByRole: UserRole;
}

const today = getLocalToday;

export function addTransaction(input: NewTransaction): void {
  if (isFutureDate(input.entryDate)) throw new Error('Future-dated entries are not allowed.');
  const now = new Date().toISOString();
  db.runSync(
    `INSERT INTO transactions (id, workspace_id, type, amount, payment_mode, category_tag, note, entry_date, created_by, created_by_role, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    randomUUID(), input.workspaceId, input.type, input.amount, input.paymentMode,
    input.categoryTag ?? null, input.note?.trim() || null, input.entryDate, input.createdByRole === 'admin' ? 'Me' : 'FM',
    input.createdByRole, now, now,
  );
  bumpDataVersion();
}

export function getTransactions(workspaceId?: WorkspaceId, entryDate = today()): Transaction[] {
  const rows = workspaceId
    ? db.getAllSync<Transaction>(`SELECT * FROM transactions WHERE workspace_id = ? AND entry_date = ? AND is_deleted = 0 ORDER BY created_at DESC`, workspaceId, entryDate)
    : db.getAllSync<Transaction>(`SELECT * FROM transactions WHERE entry_date = ? AND is_deleted = 0 ORDER BY created_at DESC`, entryDate);
  return rows;
}

export function getDateRangeTransactions(from: string, to: string, workspaceId?: WorkspaceId): Transaction[] {
  return workspaceId
    ? db.getAllSync<Transaction>(`SELECT * FROM transactions WHERE workspace_id = ? AND entry_date BETWEEN ? AND ? AND is_deleted = 0 ORDER BY entry_date DESC, created_at DESC`, workspaceId, from, to)
    : db.getAllSync<Transaction>(`SELECT * FROM transactions WHERE entry_date BETWEEN ? AND ? AND is_deleted = 0 ORDER BY entry_date DESC, created_at DESC`, from, to);
}

export function searchTransactions(term: string): Transaction[] {
  const amount = Number(term);
  const amountClause = Number.isFinite(amount) && term.trim() !== '' ? ` OR amount = ${amount}` : '';
  return db.getAllSync<Transaction>(`SELECT * FROM transactions WHERE is_deleted = 0 AND (LOWER(COALESCE(note, '')) LIKE ? OR LOWER(COALESCE(category_tag, '')) LIKE ?${amountClause}) ORDER BY entry_date DESC, created_at DESC`, `%${term.toLowerCase()}%`, `%${term.toLowerCase()}%`);
}

export function getDateTotals(transactions: Transaction[]): Array<{ date: string; cash: number; online: number; expenses: number }> {
  const byDate = new Map<string, { date: string; cash: number; online: number; expenses: number }>();
  for (const row of transactions) {
    const current = byDate.get(row.entry_date) ?? { date: row.entry_date, cash: 0, online: 0, expenses: 0 };
    if (row.type === 'earning') current[row.payment_mode] += row.amount;
    else current.expenses += row.amount;
    byDate.set(row.entry_date, current);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}
