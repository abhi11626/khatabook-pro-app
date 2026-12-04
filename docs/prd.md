# Product Requirements Document (PRD)

**Project Name:** KhataBook Pro (Multi-Business & Household Ledger)  
**Target Platform:** Android Only (React Native Expo — Standalone APK via EAS Build)  
**Architecture:** Offline-First Local SQLite + Multi-Device Cloud Sync (Supabase)

---

## 1. Purpose & Problem Statement

Replace manual daily physical notebooks across four personal and business entities with a fast, offline-first Android app featuring separate whole-day **Cash** and **Online** registers, partial vendor payment tracking, a shared worker attendance and carry-forward loan engine (with unused-off bonuses), custom date-range PDF statements, and role-restricted family device sync.

---

## 2. Workspaces & Branding

The application has **4 distinct workspaces** plus **1 shared staff module**, each color-coded in the top header:

1. **Avantika Vastralaya** (Shop 1 — Deep Blue `#1E3A8A`)
2. **Avantika Sarees** (Shop 2 — Maroon `#881337`)
3. **Alpha Fitness Unisex Gym** (Gym — Emerald Green `#065F46`)
4. **House** (Household Expenses — Warm Amber `#B45309`)
5. **Workers** (Shared Staff across Avantika Vastralaya & Avantika Sarees — Slate Purple `#4C1D95`)

---

## 3. Functional Requirements

### FR-1: Home Dashboard ("Today" Notebook) & Global Search

- Show aggregated **Today's Cash In**, **Today's Online In**, and **Today's Total Expenses** across all entities (resetting cleanly to ₹0 every calendar day).
- Provide quick-access workspace cards for **Avantika Vastralaya**, **Avantika Sarees**, **Alpha Fitness Unisex Gym**, and **House**.
- Display a chronological feed of today's activity with user attribution badges (`[Me]` for Admin, `[FM]` for Family Member) and a persistent sync badge (`Synced ✓` / `Syncing...` / `Offline - N Pending`).
- Include a floating **`+ Quick Add`** button accessible from all tabs.
- **Global Search:** Search bar on the Today/History view that filters historical transactions across all dates and workspaces by note keyword, category tag, or exact amount.

### FR-2: Separate Daily Registers (Avantika Vastralaya, Avantika Sarees & Alpha Fitness Unisex Gym)

- **Strict Separation:** Avantika Vastralaya, Avantika Sarees, and Alpha Fitness Unisex Gym each maintain their own independent daily register.
- **No Customer or Member Names:** Daily entries never require customer or gym member names.
- **Daily Cash & Online Reset:** Every calendar date starts fresh from **₹0** (no cash drawer carry-over from previous dates).
- **Whole-Day Earnings Row (No Shift Splits):** Display **one consolidated Whole-Day Earning row** at the top of the register with separated **Cash (₹)** and **Online (₹)** columns and an optional note. If multiple earning entries are added on the same date (including across family devices), they aggregate into that single Whole-Day Earning row.
- **Gym Product Handling (No Stock/Inventory Module):** Do not build SKU or stock tracking for Alpha Fitness Unisex Gym. Day-to-day product sales are added directly into the Gym's Whole-Day Earnings (**Cash** or **Online** column, optional tag/note such as `Product Sale`), and occasional monthly gym purchases are logged directly as Gym expenses.
- **Itemized Expenses:** Display daily expenses individually below the Whole-Day Earning row with separated **Cash (₹)** and **Online (₹)** columns, note, and `[Me]`/`[FM]` badge.
- **Daily Net Footer:** Show `Today's Net Cash` and `Today's Net Online` independently.

### FR-3: Custom Date Range History & PDF Statements

- Add a **Date Range / History** button in the header of **Avantika Vastralaya**, **Avantika Sarees**, **Alpha Fitness Unisex Gym**, **House**, and **Vendor Khata**.
- Support quick presets (`Last 7 Days`, `This Month`, `Last Month`) and custom **`From Date` to `To Date`** pickers.
- Display day-by-day historical rows with separated **Cash** and **Online** totals for the chosen period.
- Provide a one-tap **Download / Share PDF** (and CSV) button generating a clean, branded statement for that exact date range, ready to save to Android storage or share on WhatsApp.

### FR-4: Vendor Khata (Avantika Vastralaya & Avantika Sarees)

- Maintain vendor lists filtered per shop (`shop_vastralaya`, `shop_sarees`, or `both`).
- **Opening Pending Due:** Optional `opening_due` field when creating a vendor so existing unpaid balances from the paper notebook transfer cleanly on Day 1.
- **Purchase Bills:** Log Vendor Name, Bill Amount, Date, optional Note, and optional Bill Photo.
- **Partial Payments:** Log multiple partial payments over time in **Cash** or **Online**.
- **Passbook & Auto-Balance:** Dynamically compute `Pending Due = Opening Due + Total Purchases - Total Payments` and display a passbook timeline filterable by date range with PDF export.

### FR-5: House Expenses

- Categorized daily expense register with quick category chips: **Ration**, **Electricity**, **Milk/Vegetables**, **Maintenance**, **Bills**, and **Other**.
- Records Amount, Payment Mode (**Cash** or **Online**), Date, and optional Note.
- Includes a monthly / date-range category spend breakdown and PDF export.

### FR-6: Shared Worker Management, 4-Off Adjustment Engine & Salary Slip Archive

- **Unified Staff Pool:** Workers move between **Avantika Vastralaya** and **Avantika Sarees** under one central profile.
- **Opening Carry-Forward Balance:** Optional `opening_carry_forward` field when adding a worker to bring over pre-existing loans from the paper notebook.
- **Daily Attendance & 4-Off Adjustment Rule:**
  - Daily status toggles: `Present (P)` = `0` off, `Half-Day (H)` = `0.5` off, `Absent (A)` = `1.0` off, plus optional shop tag (`Vastralaya` / `Sarees`).
  - **Baseline Allowance:** Every worker has `4.0` allotted offs per month (`perDayRate = Base Monthly Salary / 30`).
  - **Unused Off Bonus (`Total Offs < 4.0`):** Pay extra for every unused off day (`(4.0 - Total Offs) * perDayRate`). Example: `2.0` offs = `+2 days` extra pay; `0` offs = `+4 days` extra pay.
  - **Exact Allowance (`Total Offs === 4.0`):** `₹0` bonus and `₹0` deduction.
  - **Excess Off Deduction (`Total Offs > 4.0`):** Deduct only excess offs (`(Total Offs - 4.0) * perDayRate`). Example: `5.0` offs = `-1 day` cut.
- **Shop Goods (Cost Price):** Log item description, **cost price**, date, and shop (`Vastralaya` or `Sarees`). Auto-deducted in the current month.
- **Mid-Month Cash (Split Mode):**
  - **Current Month Advance:** Auto-deducted from the current month's payout.
  - **Carry-Forward Loan (Udhaar):** Added to the worker's persistent multi-month loan ledger to be recovered in future months.
- **Month-End Settlement (Admin Only) & Salary Slip Archive:**
  - Computes `Earned Salary = Base Salary + Unused Off Bonus - Excess Off Deduction` (displays a subtle reminder badge `"Bonus/Deduction finalizes at month-end"` when viewing mid-month).
  - Computes `Pre-Loan Payable = Earned Salary - Shop Goods (Cost) - Current Month Advances`.
  - Prompts Admin for `Carry-Forward Deduction This Month`, automatically rolling the remaining loan into next month.
  - Saves an immutable monthly snapshot into **Salary History** so Admin can review any past month's breakdown (including exact unused-off bonus or excess-off cut) and re-download or share its **PDF Salary Slip** anytime.

### FR-7: Offline-First Sync, Role Permissions, Security & Recovery

- **Offline-First Storage:** Every entry writes instantly to local SQLite with zero network dependency and auto-syncs to Supabase in the background when internet returns.
- **Role-Based Access Control (Multi-Device Android Family Sync):**
  - **Admin (`admin` / `[Me]`):** Full Add, Edit, Soft-Delete, Restore, Vendor/Worker management, and Salary Settlement rights.
  - **Family Member (`member` / `[FM]`):** Strictly **Add-Only** access (can log earnings, expenses, vendor bills/payments, attendance, worker goods/advances; cannot edit, delete, restore, or settle salaries).
- **Android Biometric / PIN App Lock:** Optional app-launch lock using Android Fingerprint / Biometrics with device PIN fallback (`expo-local-authentication`).
- **Admin Recycle Bin:** Admin-only "Recently Deleted" screen displaying soft-deleted entries with 1-tap Restore.

---

## 4. Non-Functional Requirements

- **Android-First Ergonomics:** Optimize navigation, hardware back-button handling, keyboard avoidance, and touch targets for one-handed Android phone usage.
- **10-Second Entry:** Daily earning or expense entry requires at most 4 taps + numeric input.
- **Conflict-Free Multi-Device Sync:** Append-only ledger rows with client-generated UUIDs prevent offline overwrite conflicts between Admin and Family Member Android phones.
- **Zero Distribution Fees:** Build and sideload standalone Android `.apk` files via Expo EAS Build (`preview` profile) with no Play Store or Apple fees.
- **Data Ownership:** Cloud database, auth, and bill photo storage run in the owner's personal Supabase project.
