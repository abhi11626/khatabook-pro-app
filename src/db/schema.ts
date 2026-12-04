const auditColumns = `
  "created_by" TEXT NOT NULL,
  "created_by_role" TEXT NOT NULL,
  "created_at" TEXT NOT NULL,
  "updated_at" TEXT NOT NULL,
  "sync_status" TEXT NOT NULL DEFAULT 'pending',
  "is_deleted" INTEGER NOT NULL DEFAULT 0`;

export const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, badge_label TEXT NOT NULL,
    role TEXT NOT NULL, ${auditColumns}
  );`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, type TEXT NOT NULL,
    amount REAL NOT NULL, payment_mode TEXT NOT NULL,
    category_tag TEXT, note TEXT, entry_date TEXT NOT NULL, ${auditColumns}
  );`,
  `CREATE TABLE IF NOT EXISTS vendors (
    id TEXT PRIMARY KEY, shop_id TEXT NOT NULL,
    name TEXT NOT NULL, phone TEXT, opening_due REAL NOT NULL DEFAULT 0, ${auditColumns}
  );`,
  `CREATE TABLE IF NOT EXISTS vendor_ledger (
    id TEXT PRIMARY KEY, vendor_id TEXT NOT NULL, shop_id TEXT NOT NULL,
    entry_type TEXT NOT NULL, amount REAL NOT NULL,
    payment_mode TEXT, bill_photo_uri TEXT, note TEXT,
    entry_date TEXT NOT NULL, ${auditColumns}
  );`,
  `CREATE TABLE IF NOT EXISTS workers (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT, base_monthly_salary REAL NOT NULL,
    opening_carry_forward REAL NOT NULL DEFAULT 0, carry_forward_balance REAL NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1, ${auditColumns}
  );`,
  `CREATE TABLE IF NOT EXISTS worker_attendance (
    id TEXT PRIMARY KEY, worker_id TEXT NOT NULL, attendance_date TEXT NOT NULL,
    status TEXT NOT NULL, shop_id TEXT,
    ${auditColumns},
    UNIQUE(worker_id, attendance_date)
  );`,
  `CREATE TABLE IF NOT EXISTS worker_ledger (
    id TEXT PRIMARY KEY, worker_id TEXT NOT NULL,
    entry_type TEXT NOT NULL,
    amount REAL NOT NULL, payment_mode TEXT,
    shop_id TEXT, item_note TEXT, entry_date TEXT NOT NULL, ${auditColumns}
  );`,
  `CREATE TABLE IF NOT EXISTS worker_settlements (
    id TEXT PRIMARY KEY, worker_id TEXT NOT NULL, settlement_month TEXT NOT NULL,
    base_salary REAL NOT NULL, total_offs REAL NOT NULL, unused_offs REAL NOT NULL DEFAULT 0,
    unused_off_bonus REAL NOT NULL DEFAULT 0, chargeable_excess_offs REAL NOT NULL DEFAULT 0,
    off_deduction REAL NOT NULL DEFAULT 0, goods_cost_total REAL NOT NULL DEFAULT 0,
    current_month_advance REAL NOT NULL DEFAULT 0, carry_forward_before REAL NOT NULL DEFAULT 0,
    carry_forward_deducted REAL NOT NULL DEFAULT 0, carry_forward_after REAL NOT NULL DEFAULT 0,
    final_payout REAL NOT NULL DEFAULT 0, payment_mode TEXT NOT NULL,
    settled_date TEXT NOT NULL, ${auditColumns}
  );`,
] as const;

export function initializeSchema(db: { execSync: (sql: string) => void }): void {
  for (const statement of schemaStatements) db.execSync(statement);
}
