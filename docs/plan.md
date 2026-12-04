# Implementation Plan — KhataBook Pro (Android)

## Overview

Build the offline-first **Android** React Native Expo app in **5 sequential phases**, verifying TypeScript compilation, unit tests, and on-device UX on Android after every milestone before moving forward.

---

## Phase 1: Foundation, Navigation, App Lock & Local SQLite (Days 1–3)

- **Deliverables:**
  - Android-configured Expo Router TypeScript project with 5 tabs (`Today`, `Shops`, `Gym`, `House`, `Workers`) and workspace color constants.
  - Complete modern `expo-sqlite` schema (`schema.ts`) including `opening_due`, `opening_carry_forward`, and `worker_settlements` (with `unused_offs` & `unused_off_bonus`).
  - Local dev Role Switcher (`Admin [Me]` vs `Family Member [FM]`) + `assertAdminRole()` guard.
  - Optional Android Biometric / PIN app lock (`AppLockGate.tsx` via `expo-local-authentication`).
- **Exit Criteria:** `npx tsc --noEmit` passes; all 5 branded tabs open cleanly on Android; SQLite initializes all 8 tables in WAL mode.

## Phase 2: Whole-Day Registers, House, Date Range History & Search (Days 4–7)

- **Deliverables:**
  - `DailyRegisterTable.tsx` with separated Cash/Online tabular columns, single consolidated **Whole-Day Earning** row at top, itemized expense rows below, and automatic daily ₹0 reset.
  - Completely separate registers for **Avantika Vastralaya**, **Avantika Sarees**, and **Alpha Fitness Unisex Gym** (no Gym inventory module).
  - **House** module with quick category chips and spend breakdown.
  - Floating `+ Quick Add` 10-second modal and `Today` combined dashboard.
  - **Custom Date Range History** screen (`Last 7 Days`, `This Month`, `Last Month`, custom `From – To`) and **Global Search** bar across notes, categories, and amounts.
- **Exit Criteria:** Multi-entry earnings on the same day merge into one Whole-Day Earning row; changing date resets totals to ₹0; `FM` role hides Edit/Delete.

## Phase 3: Vendor Khata with Opening Dues & Partial Payments (Days 8–10)

- **Deliverables:**
  - Vendor list per shop (`Avantika Vastralaya`, `Avantika Sarees`, or `Both`) with `opening_due` migration field and search.
  - Purchase bill logging with optional bill photo (`expo-image-picker`) and partial payment logging (`Cash`/`Online`).
  - Passbook timeline modal with live running pending due and custom date-range filter.
- **Exit Criteria:** `Pending Due = opening_due + purchases - payments` stays accurate offline across app restarts; shop filters isolate Vastralaya vs Sarees vendors properly.

## Phase 4: Shared Workers, 4-Off Bonus/Deduction Engine & Salary Slip Archive (Days 11–14)

- **Deliverables:**
  - Pure `salaryCalculator.ts` + 100% passing Jest unit test suite verifying all 7 cases (unused-off bonus for < 4 offs, ₹0 at 4 offs, excess deduction for > 4 offs, and carry-forward rollover/clamping).
  - Unified staff pool across Avantika Vastralaya & Avantika Sarees with `opening_carry_forward`.
  - 1-tap daily attendance grid (`P`/`H`/`A` + optional shop tag), cost-price shop goods deduction, and split mid-month cash (`Current Month` vs `Carry-Forward Udhaar`).
  - Admin-only Month-End Settlement modal (with mid-month bonus reminder badge) saving immutable snapshots to `worker_settlements`, plus a **Salary History Archive** tab inside each worker profile.
- **Exit Criteria:** `npm test` passes 100%; 2 offs add +2 days bonus, 4 offs adjust ₹0, and 5 offs cut 1 day; settlement rolls remaining carry-forward cleanly; `FM` cannot view or trigger settlement.

## Phase 5: Supabase Sync, RLS Auth, PDF/CSV Downloads, Recycle Bin & Android APK Build (Days 15–18)

- **Deliverables:**
  - `/supabase/supabase_schema.sql` mirroring all 8 tables (including `unused_offs` and `unused_off_bonus`) with strict `admin` vs `member` RLS policies and `vendor-bills` storage bucket.
  - Real Supabase Auth login replacing the dev Role Switcher (offline session persistence).
  - Automatic NetInfo background push/pull `syncEngine.ts` with live `SyncStatusBadge` (`Synced ✓` / `Offline - N Pending`).
  - **PDF & CSV Export Engine** (`expo-print` + `expo-sharing`) wired to Date Range History (Vastralaya, Sarees, Gym, House, Vendor Khata) and Worker Salary Slip Archive (WhatsApp share ready).
  - **Admin Recycle Bin** screen listing soft-deleted items with 1-tap Restore.
  - Android-only `eas.json` (`preview` profile with `"buildType": "apk"`) and `/docs/deploy.md` with step-by-step sideload instructions for your Android devices.
- **Exit Criteria:** Android phones (`Admin` + `FM`) sync offline entries cleanly on reconnect; `FM` updates/deletes rejected at both UI and Supabase RLS layers; Date Range PDFs and past Worker Salary Slips export cleanly to WhatsApp; standalone `.apk` installs cleanly on Android.
