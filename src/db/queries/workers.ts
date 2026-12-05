import { randomUUID } from 'expo-crypto';
import { db } from '../client';
import { assertAdminRole } from '../roleGuard';
import { calculateMonthlySalary } from '../../utils/salaryCalculator';
import type { UserRole } from '../../state/role';
import type { WorkspaceId } from '../../constants/workspaces';
import { bumpDataVersion } from '../../state/data';
import { getLocalToday, isFutureDate } from '../../utils/date';

export type AttendanceStatus = 'P' | 'H' | 'A';
export type WorkerLedgerType = 'goods_cost' | 'advance_current' | 'advance_carry_forward';
export interface Worker { id: string; name: string; phone: string | null; base_monthly_salary: number; opening_carry_forward: number; is_active: number; carry_forward_balance: number; }
export interface WorkerAttendance { id: string; worker_id: string; attendance_date: string; status: AttendanceStatus; shop_id: WorkspaceId | null; }
export interface WorkerLedgerEntry { id: string; worker_id: string; entry_type: WorkerLedgerType; amount: number; payment_mode: 'cash' | 'online' | null; shop_id: WorkspaceId | null; item_note: string | null; entry_date: string; }
export interface WorkerSettlement { id: string; worker_id: string; settlement_month: string; base_salary: number; total_offs: number; unused_offs: number; unused_off_bonus: number; chargeable_excess_offs: number; off_deduction: number; goods_cost_total: number; current_month_advance: number; carry_forward_before: number; carry_forward_deducted: number; carry_forward_after: number; final_payout: number; payment_mode: 'cash' | 'online'; settled_date: string; }
export interface WorkerMonthSummary { absentDays: number; halfDays: number; goodsCostTotal: number; currentMonthAdvance: number; carryForwardBalance: number; }

const audit = (role: UserRole) => ({ by: role === 'admin' ? 'Me' : 'FM', role, now: new Date().toISOString() });

export function getWorkers(): Worker[] {
  return db.getAllSync<Worker>(`SELECT w.id, w.name, w.phone, w.base_monthly_salary, w.opening_carry_forward, w.is_active,
    w.opening_carry_forward + COALESCE((SELECT SUM(amount) FROM worker_ledger WHERE worker_id = w.id AND entry_type = 'advance_carry_forward' AND is_deleted = 0), 0)
    - COALESCE((SELECT SUM(carry_forward_deducted) FROM worker_settlements WHERE worker_id = w.id AND is_deleted = 0), 0) AS carry_forward_balance
    FROM workers w WHERE w.is_deleted = 0 AND w.is_active = 1 ORDER BY w.name COLLATE NOCASE`);
}

export function getWorker(workerId: string): Worker | null {
  return db.getFirstSync<Worker>(`SELECT w.id, w.name, w.phone, w.base_monthly_salary, w.opening_carry_forward, w.is_active,
    w.opening_carry_forward + COALESCE((SELECT SUM(amount) FROM worker_ledger WHERE worker_id = w.id AND entry_type = 'advance_carry_forward' AND is_deleted = 0), 0)
    - COALESCE((SELECT SUM(carry_forward_deducted) FROM worker_settlements WHERE worker_id = w.id AND is_deleted = 0), 0) AS carry_forward_balance
    FROM workers w WHERE w.id = ? AND w.is_deleted = 0`, workerId) ?? null;
}

export function createWorker(input: { name: string; phone?: string; baseMonthlySalary: number; openingCarryForward: number; role: UserRole }): string {
  assertAdminRole(input.role); const id = randomUUID(); const { by, role, now } = audit(input.role);
  db.runSync(`INSERT INTO workers (id, name, phone, base_monthly_salary, opening_carry_forward, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, input.name.trim(), input.phone?.trim() || null, input.baseMonthlySalary, input.openingCarryForward, by, role, now, now); bumpDataVersion(); return id;
}

export function recordAttendance(input: { workerId: string; attendanceDate: string; status: AttendanceStatus; shopId?: WorkspaceId; role: UserRole }): void {
  if (isFutureDate(input.attendanceDate)) throw new Error('Future-dated attendance is not allowed.');
  const { by, role, now } = audit(input.role);
  if (input.role === 'admin') {
    db.runSync(`DELETE FROM worker_attendance WHERE worker_id = ? AND attendance_date = ?`, input.workerId, input.attendanceDate);
  }
  db.runSync(`INSERT OR IGNORE INTO worker_attendance (id, worker_id, attendance_date, status, shop_id, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, randomUUID(), input.workerId, input.attendanceDate, input.status, input.shopId ?? null, by, role, now, now);
  bumpDataVersion();
}

export function addWorkerLedger(input: { workerId: string; entryType: WorkerLedgerType; amount: number; paymentMode?: 'cash' | 'online'; shopId?: WorkspaceId; itemNote?: string; entryDate: string; role: UserRole }): void {
  if (isFutureDate(input.entryDate)) throw new Error('Future-dated entries are not allowed.');
  const { by, role, now } = audit(input.role);
  db.runSync(`INSERT INTO worker_ledger (id, worker_id, entry_type, amount, payment_mode, shop_id, item_note, entry_date, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, randomUUID(), input.workerId, input.entryType, input.amount, input.paymentMode ?? null, input.shopId ?? null, input.itemNote?.trim() || null, input.entryDate, by, role, now, now);
  bumpDataVersion();
}

export function getAttendance(workerId: string, month: string): WorkerAttendance[] {
  return db.getAllSync<WorkerAttendance>(`SELECT id, worker_id, attendance_date, status, shop_id FROM worker_attendance WHERE worker_id = ? AND attendance_date LIKE ? AND is_deleted = 0 ORDER BY attendance_date DESC`, workerId, `${month}%`);
}

export function getWorkerMonthSummary(workerId: string, month: string): WorkerMonthSummary {
  const attendance = getAttendance(workerId, month); const ledger = db.getAllSync<{ entry_type: WorkerLedgerType; amount: number }>(`SELECT entry_type, amount FROM worker_ledger WHERE worker_id = ? AND entry_date LIKE ? AND is_deleted = 0`, workerId, `${month}%`); const worker = getWorker(workerId);
  return { absentDays: attendance.filter((row) => row.status === 'A').length, halfDays: attendance.filter((row) => row.status === 'H').length, goodsCostTotal: ledger.filter((row) => row.entry_type === 'goods_cost').reduce((sum, row) => sum + row.amount, 0), currentMonthAdvance: ledger.filter((row) => row.entry_type === 'advance_current').reduce((sum, row) => sum + row.amount, 0), carryForwardBalance: worker?.carry_forward_balance ?? 0 };
}

export function settleWorkerSalary(input: { workerId: string; settlementMonth: string; carryForwardDeductionNow: number; paymentMode: 'cash' | 'online'; role: UserRole }): WorkerSettlement {
  assertAdminRole(input.role); const worker = getWorker(input.workerId); if (!worker) throw new Error('Worker not found.'); const summary = getWorkerMonthSummary(input.workerId, input.settlementMonth); const calculation = calculateMonthlySalary({ baseSalary: worker.base_monthly_salary, absentDays: summary.absentDays, halfDays: summary.halfDays, goodsCostTotal: summary.goodsCostTotal, currentMonthAdvance: summary.currentMonthAdvance, carryForwardBalance: summary.carryForwardBalance, carryForwardDeductionNow: input.carryForwardDeductionNow }); const existing = db.getFirstSync<WorkerSettlement>(`SELECT * FROM worker_settlements WHERE worker_id = ? AND settlement_month = ? AND is_deleted = 0`, input.workerId, input.settlementMonth); if (existing) throw new Error('This month has already been settled.'); const id = randomUUID(); const { by, role, now } = audit(input.role); const settledDate = getLocalToday(); db.runSync(`INSERT INTO worker_settlements (id, worker_id, settlement_month, base_salary, total_offs, unused_offs, unused_off_bonus, chargeable_excess_offs, off_deduction, goods_cost_total, current_month_advance, carry_forward_before, carry_forward_deducted, carry_forward_after, final_payout, payment_mode, settled_date, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, input.workerId, input.settlementMonth, worker.base_monthly_salary, calculation.totalOffs, calculation.unusedOffs, calculation.unusedOffBonus, calculation.chargeableExcessOffs, calculation.offDeduction, summary.goodsCostTotal, summary.currentMonthAdvance, summary.carryForwardBalance, calculation.carryForwardDeducted, calculation.nextMonthCarryForward, calculation.finalPayout, input.paymentMode, settledDate, by, role, now, now); bumpDataVersion(); return { id, worker_id: input.workerId, settlement_month: input.settlementMonth, base_salary: worker.base_monthly_salary, total_offs: calculation.totalOffs, unused_offs: calculation.unusedOffs, unused_off_bonus: calculation.unusedOffBonus, chargeable_excess_offs: calculation.chargeableExcessOffs, off_deduction: calculation.offDeduction, goods_cost_total: summary.goodsCostTotal, current_month_advance: summary.currentMonthAdvance, carry_forward_before: summary.carryForwardBalance, carry_forward_deducted: calculation.carryForwardDeducted, carry_forward_after: calculation.nextMonthCarryForward, final_payout: calculation.finalPayout, payment_mode: input.paymentMode, settled_date: settledDate };
}

export function getWorkerSettlements(workerId: string): WorkerSettlement[] { return db.getAllSync<WorkerSettlement>(`SELECT * FROM worker_settlements WHERE worker_id = ? AND is_deleted = 0 ORDER BY settlement_month DESC`, workerId); }
