# Developer & AI Agent Implementation Instructions

## 1. Tech Stack & Strict Platform/API Rules

- **Target Platform:** **Android Only** (do NOT configure iOS entitlements, Apple signing, or iOS-specific build steps). Support Android hardware back navigation and Android safe-area insets cleanly.
- **Framework:** React Native with **Expo SDK (latest stable)** + **TypeScript (`strict: true`)**
- **Navigation:** **Expo Router** (5-tab bottom navigator + modal stack)
- **Local Database:** **expo-sqlite** — **STRICT RULE:** Use ONLY the modern synchronous/async API (`openDatabaseSync`, `execSync`, `runSync`, `getAllSync`, `getFirstSync`, `withTransactionSync`) with `PRAGMA journal_mode = WAL;`. **NEVER** use deprecated WebSQL APIs (`db.transaction(tx => tx.executeSql(...))`).
- **IDs:** Generate all UUID primary keys on-device via `expo-crypto` (`randomUUID()`).
- **State & Styling:** **Zustand** + **NativeWind** (or centralized StyleSheet theme tokens).
- **Cloud Sync & Auth:** **Supabase** (`@supabase/supabase-js` + `@react-native-community/netinfo`).
- **Media, Security & Exports:** `expo-image-picker`, `expo-local-authentication`, `expo-print`, `expo-sharing`, `expo-file-system`.
- **Testing:** **Jest** (`jest-expo` or `ts-jest`) required for pure business logic tests.

---

## 2. Project Directory Structure

```text
src/
├── app/
│   ├── (tabs)/
│   │   ├── index.tsx              # Today (Combined Daily Notebook + Global Search)
│   │   ├── shops.tsx              # Avantika Vastralaya & Avantika Sarees (Register + Vendors)
│   │   ├── gym.tsx                # Alpha Fitness Unisex Gym (Register)
│   │   ├── house.tsx              # House Expenses (Categories + Breakdown)
│   │   └── workers.tsx            # Shared Staff (Attendance + Staff List)
│   ├── modal/
│   │   ├── quick-add.tsx          # 10-second Earning & Expense entry modal
│   │   ├── history-range.tsx      # Custom Date Range viewer + PDF/CSV download
│   │   ├── vendor-detail.tsx      # Vendor passbook, partial payment & PDF export
│   │   ├── worker-detail.tsx      # Worker ledger, goods, advances & Salary Slip Archive
│   │   ├── worker-settle.tsx      # Admin-only month-end salary settlement modal
│   │   └── recycle-bin.tsx        # Admin-only Recently Deleted restore screen
│   ├── login.tsx                  # Supabase Auth login screen (Phase 5)
│   └── _layout.tsx                # SQLite init, AppLockGate, Auth/Role & SyncProvider
├── components/
│   ├── DailyRegisterTable.tsx     # Consolidated Whole-Day Earning + Cash/Online expense rows
│   ├── WorkspaceHeader.tsx        # Color-coded header, Date Range button & SyncStatusBadge
│   ├── DateRangeBar.tsx           # Presets (7D, This Month, Last Month) + From/To pickers
│   ├── AppLockGate.tsx            # Android Fingerprint / PIN launch protection
│   └── AmountKeypad.tsx           # Fast numeric input + Cash/Online pills
├── db/
│   ├── client.ts                  # openDatabaseSync singleton + WAL init
│   ├── schema.ts                  # SQLite DDL statements & migrations
│   ├── roleGuard.ts               # assertAdminRole() & PermissionDeniedError
│   ├── queries/
│   │   ├── transactions.ts        # Daily register, date-range history, search & recycle bin
│   │   ├── vendors.ts             # Vendor CRUD, opening_due, bills, partial payments
│   │   └── workers.ts             # Attendance, goods, advances, settlements & archive
│   └── syncEngine.ts              # Background NetInfo outbox push/pull with Supabase
├── utils/
│   ├── salaryCalculator.ts        # Pure 4-off bonus/deduction & carry-forward engine
│   ├── __tests__/
│   │   └── salaryCalculator.test.ts
│   └── exportGenerator.ts         # HTML-to-PDF & CSV statement + salary slip builders
└── constants/
    └── workspaces.ts              # Exact entity IDs, names & color tokens
```

---

## 3. Workspace Constants (`src/constants/workspaces.ts`)

Always use these exact IDs, display names, and accent colors:

- `shop_vastralaya` -> **"Avantika Vastralaya"** (`#1E3A8A`)
- `shop_sarees` -> **"Avantika Sarees"** (`#881337`)
- `gym_alpha` -> **"Alpha Fitness Unisex Gym"** (`#065F46`)
- `house_main` -> **"House"** (`#B45309`)
- `workers_shared` -> **"Workers"** (`#4C1D95`)

---

## 4. Database Schema & Accounting Rules (`src/db/schema.ts`)

Every table MUST include these 6 audit/sync columns:

- `created_by TEXT NOT NULL`
- `created_by_role TEXT NOT NULL` (`'admin' | 'member'`)
- `created_at TEXT NOT NULL` (UTC ISO-8601)
- `updated_at TEXT NOT NULL` (UTC ISO-8601)
- `sync_status TEXT NOT NULL DEFAULT 'pending'` (`'pending' | 'synced' | 'error'`)
- `is_deleted INTEGER NOT NULL DEFAULT 0`

### Tables

1. `users`: `id`, `name`, `badge_label` (`'Me' | 'FM'`), `role` (`'admin' | 'member'`).
2. `transactions`: `id`, `workspace_id`, `type` (`'earning' | 'expense'`), `amount REAL`, `payment_mode` (`'cash' | 'online'`), `category_tag`, `note`, `entry_date` (`YYYY-MM-DD`), + audit/sync columns.
3. `vendors`: `id`, `shop_id` (`'shop_vastralaya' | 'shop_sarees' | 'both'`), `name`, `phone`, `opening_due REAL NOT NULL DEFAULT 0`, + audit/sync columns.
4. `vendor_ledger`: `id`, `vendor_id`, `shop_id`, `entry_type` (`'purchase' | 'payment'`), `amount REAL`, `payment_mode` (`'cash' | 'online' | null`), `bill_photo_uri`, `note`, `entry_date`, + audit/sync columns.
5. `workers`: `id`, `name`, `phone`, `base_monthly_salary REAL`, `opening_carry_forward REAL NOT NULL DEFAULT 0`, `carry_forward_balance REAL NOT NULL DEFAULT 0`, `is_active INTEGER NOT NULL DEFAULT 1`, + audit/sync columns.
6. `worker_attendance`: `id`, `worker_id`, `attendance_date` (`YYYY-MM-DD`), `status` (`'P' | 'H' | 'A'`), `shop_id` (`'shop_vastralaya' | 'shop_sarees' | null`), + audit/sync columns. _(Unique constraint on `worker_id, attendance_date`)_
7. `worker_ledger`: `id`, `worker_id`, `entry_type` (`'goods_cost' | 'advance_current' | 'advance_carry_forward'`), `amount REAL`, `payment_mode` (`'cash' | 'online' | null`), `shop_id`, `item_note`, `entry_date`, + audit/sync columns.
8. `worker_settlements`: `id`, `worker_id`, `settlement_month` (`YYYY-MM`), `base_salary REAL`, `total_offs REAL`, `unused_offs REAL NOT NULL DEFAULT 0`, `unused_off_bonus REAL NOT NULL DEFAULT 0`, `chargeable_excess_offs REAL NOT NULL DEFAULT 0`, `off_deduction REAL NOT NULL DEFAULT 0`, `goods_cost_total REAL`, `current_month_advance REAL`, `carry_forward_before REAL`, `carry_forward_deducted REAL`, `carry_forward_after REAL`, `final_payout REAL`, `payment_mode` (`'cash' | 'online'`), `settled_date` (`YYYY-MM-DD`), + audit/sync columns.

### Critical Accounting Rules

- **Whole-Day Earning Aggregation:** Store each earning entry as an append-only row in `transactions` (`type = 'earning'`), never mutating another device's row. When rendering `DailyRegisterTable.tsx`, aggregate all non-deleted `type = 'earning'` rows for `(workspace_id, entry_date)` into **ONE single Whole-Day Earning row** (`SUM(cash)`, `SUM(online)`, joined notes).
- **Daily Reset:** Never carry over cash or online totals from prior dates; filter daily registers strictly by `entry_date = selectedDate`.
- **Vendor Pending Due:** Always compute dynamically: `vendors.opening_due + SUM(purchases) - SUM(payments)` across `is_deleted = 0`.
- **No Gym Inventory:** Never create product SKU or stock tables for `gym_alpha`.

---

## 5. Salary & 4-Off Bonus/Deduction Engine (`src/utils/salaryCalculator.ts`)

Implement as a pure function with mandatory Jest tests passing before wiring the Workers UI:

```typescript
export interface SalaryCalcInput {
  baseSalary: number;
  absentDays: number;
  halfDays: number;
  goodsCostTotal: number;
  currentMonthAdvance: number;
  carryForwardBalance: number;
  carryForwardDeductionNow: number;
}

export function calculateMonthlySalary(params: SalaryCalcInput) {
  const totalOffs = params.absentDays + params.halfDays * 0.5;
  const allottedOffs = 4;
  const perDayRate = params.baseSalary / 30;

  const unusedOffs = Math.max(0, allottedOffs - totalOffs);
  const chargeableExcessOffs = Math.max(0, totalOffs - allottedOffs);

  const unusedOffBonus = Math.round(unusedOffs * perDayRate);
  const offDeduction = Math.round(chargeableExcessOffs * perDayRate);

  const earnedSalary = params.baseSalary + unusedOffBonus - offDeduction;
  const preLoanPayable =
    earnedSalary - params.goodsCostTotal - params.currentMonthAdvance;

  const clampedCarryForwardDeduction = Math.max(
    0,
    Math.min(params.carryForwardDeductionNow, params.carryForwardBalance),
  );
  const finalPayout = preLoanPayable - clampedCarryForwardDeduction;
  const nextMonthCarryForward =
    params.carryForwardBalance - clampedCarryForwardDeduction;

  return {
    totalOffs,
    unusedOffs,
    unusedOffBonus,
    chargeableExcessOffs,
    offDeduction,
    earnedSalary,
    preLoanPayable,
    carryForwardDeducted: clampedCarryForwardDeduction,
    finalPayout,
    nextMonthCarryForward,
  };
}
```

### Required Unit Tests (`src/utils/__tests__/salaryCalculator.test.ts` — ₹15,000 Base / ₹500 per day)

1. `0.0` offs -> `unusedOffs === 4.0`, `unusedOffBonus === 2000`, `offDeduction === 0`, `earnedSalary === 17000`.
2. `2.0` offs -> `unusedOffs === 2.0`, `unusedOffBonus === 1000`, `offDeduction === 0`, `earnedSalary === 16000`.
3. `3.5` offs (3 `A` + 1 `H`) -> `unusedOffs === 0.5`, `unusedOffBonus === 250`, `offDeduction === 0`, `earnedSalary === 15250`.
4. `4.0` offs -> `unusedOffBonus === 0`, `offDeduction === 0`, `earnedSalary === 15000`.
5. `4.5` offs (4 `A` + 1 `H`) -> `chargeableExcessOffs === 0.5`, `unusedOffBonus === 0`, `offDeduction === 250`, `earnedSalary === 14750`.
6. `5.0` offs -> `chargeableExcessOffs === 1.0`, `unusedOffBonus === 0`, `offDeduction === 500`, `earnedSalary === 14500`.
7. Partial carry-forward recovery (e.g., ₹4,000 balance, ₹1,000 deducted now -> `nextMonthCarryForward === 3000`) and clamping guard when deduction exceeds balance.

---

## 6. Role Enforcement & Android Build Configuration

- **Phases 1–4 (Local Testing):** Include a temporary Role Switcher pill in `WorkspaceHeader` toggling between `Admin (Me)` and `Family Member (FM)`.
- **Phase 5 (Production Auth):** Replace the dev switcher with Supabase Auth + persisted local session, enforcing Row-Level Security (RLS) where `INSERT`/`SELECT` allow both `'admin'` and `'member'`, while `UPDATE`/`DELETE` allow strictly `'admin'`.
- **UI & Repository Guards:** Hide Edit, Delete, Settle Salary, and Recycle Bin controls whenever `role === 'member'`. Call `assertAdminRole(currentUser.role)` inside every `update*`, `softDelete*`, `restore*`, and `settleWorkerSalary` repository function.
- **Android Standalone APK (`eas.json`):** Configure EAS Build with an Android-only `preview` profile (`"android": { "buildType": "apk" }`) for zero-cost direct installation onto Android devices.
