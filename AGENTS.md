# Project Guardrails — KhataBook Pro (Android Only)

Read `/docs/prd.md`, `/docs/instructions.md`, and `/docs/plan.md` before modifying code. Never deviate from these rules:

## Platform & Tech Stack

- **Android Only:** Target Android exclusively (`eas.json` preview profile with `"buildType": "apk"`). Do NOT add iOS entitlements, Apple signing, or iOS-specific build steps.
- **Stack:** React Native Expo (latest stable SDK), TypeScript (`strict: true`), Expo Router (5 tabs), Zustand, `expo-sqlite`, `expo-crypto`, `expo-local-authentication`, `expo-image-picker`, `expo-print`, `expo-sharing`, `@react-native-community/netinfo`, Supabase.
- **Modern SQLite API Only:** Use ONLY `openDatabaseSync`, `execSync`, `runSync`, `getAllSync`, `getFirstSync`, and `withTransactionSync` with `PRAGMA journal_mode = WAL;`. **NEVER** use deprecated WebSQL APIs (`db.transaction(tx => tx.executeSql(...))`).
- **Client UUIDs:** Generate every primary key locally with `Crypto.randomUUID()`.

## Exact Workspace Names & Colors (Do Not Rename)

- `shop_vastralaya`: **Avantika Vastralaya** (`#1E3A8A`)
- `shop_sarees`: **Avantika Sarees** (`#881337`)
- `gym_alpha`: **Alpha Fitness Unisex Gym** (`#065F46`)
- `house_main`: **House** (`#B45309`)
- `workers_shared`: **Workers** (`#4C1D95`)

## Accounting & UI Invariants

- **Separate Registers:** Avantika Vastralaya, Avantika Sarees, and Alpha Fitness Unisex Gym must each keep completely independent daily registers.
- **Whole-Day Earnings Only:** Never split daily earnings into morning/afternoon/evening shifts. Store append-only earning rows in `transactions` and render them aggregated into **one single Whole-Day Earning row** at the top of `DailyRegisterTable.tsx`.
- **Separated Columns:** Always display **Cash (₹)** and **Online (₹)** as two distinct side-by-side columns with `fontVariant: ['tabular-nums']`.
- **Daily ₹0 Reset:** Never carry over yesterday's cash/online balance into today's register.
- **No Customer Names / No Gym Inventory:** Never require customer or gym member names. Never build product SKU or stock tables for `gym_alpha`—daily product sales go straight into Gym Whole-Day Earnings, and monthly purchases go into Gym Expenses.
- **Derived Balances:**
  - Vendor Pending Due = `opening_due + SUM(purchases) - SUM(payments)` over `is_deleted = 0`.
  - Worker Carry-Forward Balance = `opening_carry_forward + SUM(advance_carry_forward) - SUM(worker_settlements.carry_forward_deducted)` over `is_deleted = 0`. Never require `member` accounts to directly `UPDATE` the `workers` table.

## 4-Off Salary Rule (`src/utils/salaryCalculator.ts`)

- `totalOffs = absentDays + (halfDays * 0.5)`, `perDayRate = baseSalary / 30`, `allottedOffs = 4`.
- Fewer than 4.0 offs: pay extra bonus `Math.round((4 - totalOffs) * perDayRate)`.
- Exactly 4.0 offs: `₹0` bonus and `₹0` deduction.
- More than 4.0 offs: deduct `Math.round((totalOffs - 4) * perDayRate)`.
- Shop goods are always deducted at **cost price**.
- Keep all 7 Jest unit tests in `salaryCalculator.test.ts` passing at all times.

## Role Permissions & Sync Rules

- **Admin (`admin` / `[Me]`):** Full Add, Edit, Soft-Delete, Restore (Recycle Bin), Worker/Vendor management, and Month-End Salary Settlement.
- **Family Member (`member` / `[FM]`):** Strictly **Add-Only**. Hide Edit, Delete, Restore, and Settle Salary UI controls and block mutations with `assertAdminRole()`.
- **Supabase Sync Mapping:** Strip local-only `sync_status` before pushing rows to Supabase, and convert SQLite `is_deleted` (`0`/`1`) to PostgreSQL `BOOLEAN` (`false`/`true`).

## Verification Gate

- Before ending any task or phase, run `npx tsc --noEmit` (and `npm test` from Phase 4 onward) and ensure zero errors.
