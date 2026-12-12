# Chaudhary Cattle Farm — Project Analysis & React + Supabase Migration Guide

> **Legacy Stack:** Java 8 + Spring Boot `2.7.9-SNAPSHOT` + JavaFX (FXML) + Spring Data JPA + MySQL  
> **Target Stack:** React (Vite / Next.js) + Supabase (PostgreSQL + Auth + Free Tier) + Vercel (Free Tier)  
> **App Title:** `Chaudhary Cattle Farm`  
> **Primary Brand Color:** `#209FCB` (Sky Blue) & `#FFFFFF` (White)

---

## 1. Project Overview

**Chaudhary Cattle Farm** is a desktop dairy & cattle farm management application used to track:
1. **Milk Production / Dairy Slips** (Morning & Evening shifts, Fat, Rate, Amount, across dairy codes `0599` & `0868`).
2. **Feed / Food Inventory** (master food items with units, FIFO batch-based purchasing, daily Morning/Evening shift usage, and automatic stock & cost tracking).
3. **Medical / Veterinary Expenses** (linked to suppliers, supports `CASH` and `PAYLATER` credit mode).
4. **Supplier Ledger & Repayments** (credit purchases, medical dues, running supplier payable balance, repayments, and filtered statements).
5. **Financial Dashboard** (current month profit/loss, cash balance, pending supplier payables, milk summary by code & shift, low-stock table).
6. **Reports & CSV Export** (filterable Milk Report with CSV download, and filterable Food Usage Report with per-food cost summary).

---

## 2. Legacy Tech Stack & Dependencies (`pom.xml`)

| Layer | Technology / Dependency | Version / Notes |
| --- | --- | --- |
| Language | Java | `1.8` |
| Framework | Spring Boot (`spring-boot-starter-parent`) | `2.7.9-SNAPSHOT` |
| Desktop UI | JavaFX (FXML) + `controlsfx` | `8.40.15` (used for autocomplete `TextFields.bindAutoCompletion`) |
| ORM / DB | Spring Data JPA + Spring Data JDBC + MySQL (`mysql-connector-j`) | Local DB: `jdbc:mysql://localhost:3306/chaudharycattle` (old commented ClearDB Heroku config present) |
| Security | `spring-security-crypto` (`BCrypt`) | `4.1.3.RELEASE` (cost factor `12`) |
| CSV Export | `com.opencsv:opencsv` | `4.4` |
| Utilities | `lombok`, `commons-lang3` (`3.9`), `spring-boot-starter-web` | Server port configured to `9090` (though no REST controllers exist) |
| Build / Run | Maven Wrapper (`mvnw` / `mvnw.cmd`) | `Run.bat` runs `mvn spring-boot:run`, `Update.bat` runs `git pull && mvn clean install` |

### Key Assets (`src/main/resources/fxmls/`)
- **Images (`images/`):** `chaudhary_logo.png`, `chaudhary_slog.png`, `milk.png`
- **Icons (`icons/`):** `cow.png`, `csv.png`, `dashboard.png`, `filter.png`, `lock.png`, `logout.png`, `save.png`, `supplier.png`, `user.png`
- **Desktop Window Sizes:** Login (`600 × 400`), Main Shell (`1340 × 700`), Left Sidebar (`230px` wide)

---

## 3. Navigation & Screen Map (All 13 FXML Files)

```text
Login (Login.fxml)
 └── Landing Shell (Landing.fxml)  [Left Sidebar: #209FCB]
      ├── Dashboard (Dashboard.fxml)
      ├── Farm Management
      │    ├── Milk Entry (Farm_Milk.fxml)                [default tab]
      │    ├── Food Usage (Farm_Food_Usage.fxml)
      │    ├── Medicine Entry (farm_madicine.fxml)
      │    └── Food Purchase (Farm_Food_Purchase.fxml)
      ├── Supplier
      │    ├── Purchase Records (Supllier_purchase_record.fxml)  [default tab]
      │    ├── Medical Records (Supllier_medical_record.fxml)    [BROKEN / COPY-PASTE STUB]
      │    ├── Repayment Statement (Supllier_Repayment_Statement.fxml)
      │    └── Repayment Entry (Supllier_Repayment.fxml)
      └── Reports
           ├── Milk Report (Milk_Report.fxml)             [default tab, has CSV export]
           └── Usage Report (Usage_Report.fxml)
```

> **Note:** Several FXML filenames and Java classes have intentional typos in the legacy codebase (`Madicine`, `Supllier`, `CommanUtils`, `pymentMode`, `tittle`). Keep clean names when rebuilding in React.

---

## 4. Database Schema (Current JPA Entities)

There are **8 database tables** and **2 enums**.

### Enums
1. **`Shift`** (`EnumType.STRING`): `MORNING` (`"Morning"`), `EVENING` (`"Evening"`)
2. **`PaymentMode`** (`EnumType.ORDINAL` in `Medical`): `PAYLATER` (constructor arg `1`, ordinal `0`), `CASH` (constructor arg `0`, ordinal `1`) — *see Bug #2 below!*

### Tables & Columns

| Entity / Table | Primary Key | Columns & Foreign Keys | Purpose |
| --- | --- | --- | --- |
| `UserInfo` | `uid` (int, AI) | `username` (String), `password` (String, BCrypt hash) | App login credentials. Auto-seeds default user `Admin` / `Admin`. |
| `Milk` | `id` (Long, AI) | `shift` (enum STRING), `code` (String: `"0599"` / `"0868"`), `createdDate` (LocalDate), `liters` (Double), `fat` (Double), `rate` (Double), `amount` (Double) | Daily dairy slip entries. |
| `Food` | `id` (int, AI) | `name` (String, uppercase), `unit` (String, uppercase), `stock` (Double) | Master catalog of feed/food items & current total stock. |
| `FoodPurchase` | `fpId` (Long, AI) | `fId` (FK → `Food.id`), `rate` (Double), `qty` (Double), `rQty` (Double, remaining qty), `amount` (Double), `createdDate` (LocalDate) | Individual purchase **batches** used for FIFO stock consumption & costing. |
| `FoodUsage` | `id` (Long, AI) | `fId` (FK → `Food.id`), `fpId` (FK → `FoodPurchase.fpId`), `shift` (enum STRING), `createdDate` (LocalDate), `qty` (Double), `rate` (Double), `amount` (Double) | Daily feed usage, linked to the exact FIFO batch consumed. |
| `Supplier` | `bId` (int, AI) | `name` (String, uppercase), `contact` (String), `amount` (Double, running payable balance) | Feed & medical suppliers with current unpaid balance. |
| `SupplierLedger` | `blId` (Long, AI) | `bId` (FK → `Supplier.bId`), `fId` (FK → `Food.id`), `rate` (Double), `qty` (Double), `amount` (Double), `createdDate` (LocalDate) | Feed purchase history per supplier. |
| `SupplierRepayment` | `srId` (Long, AI) | `bId` (FK → `Supplier.bId`), `amount` (Double), `createdDate` (LocalDate) | Cash repayments made to suppliers. |
| `Medical` | `mId` (Long, AI) | `bId` (FK → `Supplier.bId`), `description` (String), `createdDate` (LocalDate), `amount` (Double), `paymentMode` (enum ORDINAL) | Veterinary / medical expenses. |

### Entity Relationship Diagram

```mermaid
erDiagram
    Food ||--o{ FoodPurchase : "has batches"
    Food ||--o{ FoodUsage : "consumed in"
    FoodPurchase ||--o{ FoodUsage : "FIFO deducted by"
    Food ||--o{ SupplierLedger : "purchased via"
    Supplier ||--o{ SupplierLedger : "supplies food"
    Supplier ||--o{ SupplierRepayment : "receives payments"
    Supplier ||--o{ Medical : "bills medical"

    UserInfo {
        int uid PK
        string username
        string password
    }
    Milk {
        long id PK
        string shift
        string code
        date createdDate
        double liters
        double fat
        double rate
        double amount
    }
    Food {
        int id PK
        string name
        string unit
        double stock
    }
    FoodPurchase {
        long fpId PK
        int fId FK
        double rate
        double qty
        double rQty
        double amount
        date createdDate
    }
    FoodUsage {
        long id PK
        int fId FK
        long fpId FK
        string shift
        date createdDate
        double qty
        double rate
        double amount
    }
    Supplier {
        int bId PK
        string name
        string contact
        double amount
    }
    SupplierLedger {
        long blId PK
        int bId FK
        int fId FK
        double rate
        double qty
        double amount
        date createdDate
    }
    SupplierRepayment {
        long srId PK
        int bId FK
        double amount
        date createdDate
    }
    Medical {
        long mId PK
        int bId FK
        string description
        date createdDate
        double amount
        int paymentMode
    }
```

---

## 5. Module-by-Module Feature Analysis

### 5.1 Authentication (`LoginController` / `LoginServiceImpl`)
- Username & password login form (supports `Enter` key submit).
- On screen init, checks if username `"Admin"` exists; if not, creates `"Admin"` / `"Admin"` (BCrypt-hashed).
- No multi-role permissions, no signup UI, no password change UI, no session persistence.

### 5.2 Dashboard (`DashboardController` / `DashboardServiceImpl`)
All monthly metrics default to the **current calendar month** (`1st` to `last day of month`).
1. **Food Stock Table:** Lists all `Food` items sorted by `stock ASC` (lowest stock on top).
2. **Supplier Balance Table:** Lists all `Supplier` rows (`name`, pending `amount`).
3. **Total Remaining Payable (`totalRepay`):** `SUM(Supplier.amount)` across all suppliers (all-time balance).
4. **Milk Production Summary (Current Month):**
   - Total liters for code `0599` — `MORNING` (`D0599`) & `EVENING` (`E0599`)
   - Total liters for code `0868` — `MORNING` (`D0868`) & `EVENING` (`E0868`)
5. **Profit / Loss Card (Current Month):**
   - `Income` = `SUM(Milk.amount)` for current month
   - `Food Expense` = `SUM(FoodUsage.amount)` for current month (FIFO cost of consumed feed, *not* purchase amount)
   - `Other / Medical Expense` = `SUM(Medical.amount)` for current month (includes both `CASH` and `PAYLATER`)
   - `Profit` = `Income - (Food Expense + Medical Expense)` (rounded to 2 decimal places)
6. **Cash Balance (All-Time):**
   - `Cash Balance = SUM(all Milk.amount) - (SUM(CASH Medical.amount) + SUM(all SupplierRepayment.amount))`

### 5.3 Farm Management Module

#### A. Milk Entry (`MilkController` / `MilkServiceImpl`)
- **Inputs:** Dairy Code (autocomplete: `0599`, `0868`), Date (default today), Shift (`MORNING` / `EVENING`), Liters, Fat, Rate, Amount.
  - *Legacy UI note:* Numeric inputs were split into two boxes (`integer` + `.` + `decimal`, e.g., `lt` + `ltd`, `ft` + `ftd`, `rt` + `rtd`, `at` + `atd`). In React, replace with normal decimal `<input type="number" step="0.01" />`!
- **Validation:** `liters > 0`, `fat > 0`, `rate > 0`, `amount > 0`, `shift != null`, `date != null`. Shows confirmation modal before saving.
- **Summary Cards (Current Month):** Morning Liters, Evening Liters, Avg Fat, Avg Rate, Total Amount. Updates to selected code (`0599` / `0868`) or `ALL` when invalid/empty.
- **Table:** Paginated (`10` rows/page), sorted by `createdDate DESC`. Double-clicking a row reveals the **Delete** button (confirmation modal before deleting).

#### B. Food Purchase (`FoodPurchaseController` / `FoodPurchasedServiceImpl`)
- **Inputs:** Food Name (autocomplete), Unit (auto-filled read-only on food select), Supplier Name (autocomplete), Date (default today), Rate, Qty, Amount.
- **Inline Creation Prompts:**
  - **Add New Food:** `name` (stored UPPERCASE), `unit` (stored UPPERCASE), initial `stock = 0.0`. Rejects duplicate name.
  - **Add New Supplier:** `name` (stored UPPERCASE), `contact`, initial `amount = 0.0`. Rejects duplicate name.
- **On Submit (Atomic Transaction):**
  1. `Supplier.amount += purchase.amount`
  2. Insert `SupplierLedger` row
  3. `Food.stock += purchase.qty`
  4. Insert `FoodPurchase` batch row with `rQty = qty` (remaining qty = full purchased qty)
- **Table:** Shows current month `SupplierLedger` entries, paginated (`10` rows/page), sorted by `createdDate DESC`. No delete/edit implemented.

#### C. Food Usage (`FoodUsageController` / `FoodUsageServiceImpl`)
- **Inputs:** Food Name (autocomplete), Unit (auto-filled), Qty, Shift (`MORNING` / `EVENING`), Date (default today).
- **On Submit (Atomic FIFO Transaction):**
  1. Checks `Food.stock >= qty`. If insufficient, returns warning `"Insufficient Stock"`.
  2. Deducts `Food.stock -= qty`.
  3. Fetches all `FoodPurchase` batches for that food where `rQty > 0`, ordered by **`createdDate ASC` (FIFO)**.
  4. Loops through batches:
     - If `batch.rQty >= remainingQty`: deducts `batch.rQty -= remainingQty`, creates `FoodUsage` row linked to `batch` with `rate = batch.rate` and `amount = batch.rate * remainingQty`, and breaks.
     - Else: creates `FoodUsage` row for the entire `batch.rQty`, reduces `remainingQty -= batch.rQty`, sets `batch.rQty = 0`, and continues to the next batch.
- **Summary Side Table:** Current month total `qty` used, grouped by `Food.name`.
- **Table & Delete:** Paginated (`10` rows/page), sorted by `createdDate DESC`. Double-clicking a row enables **Delete**, which restores `Food.stock += usage.qty`, restores `FoodPurchase.rQty += usage.qty`, and deletes the `FoodUsage` row.

#### D. Medicine Entry (`MadicineController` / `MedicalServiceImpl`)
- **Inputs:** Description, Supplier (autocomplete, with inline **Add New Supplier** option), Amount, Date (default today), Payment Mode (`CASH` or `PAYLATER`).
- **On Submit (Atomic Transaction):**
  1. Inserts `Medical` record.
  2. If `paymentMode == PAYLATER`, adds `Supplier.amount += amount`. (If `CASH`, supplier payable balance is unchanged, and it reduces `Cash Balance` on the dashboard.)
- **Summary Side Table:** Current month total medical amount grouped by `Supplier.name`.
- **Table:** Current month `Medical` records, paginated (`10` rows/page), sorted by `createdDate DESC`. No delete/edit implemented.

### 5.4 Supplier Module

#### A. Purchase Records (`PurchaseController` / `PurchaseServiceImpl`)
- Filters `SupplierLedger` by `fromDate`, `toDate` (default: current month), and optional `supplier` name (autocomplete).
- Displays paginated table (`10` rows/page) + total `amount` for the filtered range.

#### B. Medical Records (`Supllier_medical_record.fxml`)
- **Incomplete in legacy app!** Currently points to `PurchaseController` and shows purchase columns (`Food`, `Qty`, `Rate`) instead of medical records (`Description`, `PaymentMode`, `Amount`, `Date`).
- **For React rebuild:** Implement properly by filtering the `medical` table by `fromDate`, `toDate`, and optional `supplier` (plus optional `paymentMode` filter).

#### C. Repayment Statement (`RepaymentStatementController` / `RepaymentStatementServiceImpl`)
- Filters `SupplierRepayment` by `fromDate`, `toDate` (default: current month), and optional `supplier` name.
- Displays paginated table (`10` rows/page) + total repayment `amount` for the filtered range.

#### D. Supplier Repayment Entry (`SupplierRepaymentController` / `SupplierRepaymentServiceImpl`)
- **Inputs:** Supplier (autocomplete), auto-fetched `Old Balance` (read-only), `Repay Amount`, Date (default today).
- **On Submit (Atomic Transaction):** Confirmation modal showing `Old Balance`, `Repay Amount`, and `Remaining Amount`. Inserts `SupplierRepayment` row and deducts `Supplier.amount -= repayAmount`.
- **Table:** Current month repayments, paginated (`10` rows/page) + monthly total.

### 5.5 Reports Module

#### A. Milk Report (`MilkReportController` / `MilkReportServiceImpl`)
- **Filters:** `fromDate`, `toDate` (default: current month), optional `code` (`0599` / `0868` / empty for both), optional `shift` (`MORNING` / `EVENING` / empty for both).
- **Summary Metrics:** Morning Liters, Evening Liters, Avg Fat, Avg Rate, Total Amount.
- **CSV Export (`exportCSV()`):**
  - Legacy saved to local path `Reports/Milk Report/MilkReport_FROM_<from>_TO_<to>.csv`.
  - **Actual CSV Format** (verified from `Reports/Milk Report/MilkReport_FROM_2023-04-01_TO_2023-04-30.csv`):
    ```csv
    "",""
    "Total Liters","1981.78"
    "Morning","945.9"
    "Evening","1035.88"
    "Fat","5.95"
    "Rate","50.49"
    "Amount","105777.7"
    "",""
    "Code","Shift","Liters","Fat","Rate","Amount","Date"
    "0599","MORNING","189.18","5.9","50.54","9577.77","2023-04-19"
    ```
  - **In React:** Generate the CSV client-side and trigger a browser download (using `Blob` + `<a download>`).

#### B. Usage Report (`UsageReportController` / `UsageReportImpl`)
- **Filters:** `fromDate`, `toDate` (default: current month), optional `food` name, optional `shift` (`MORNING` / `EVENING`).
- **Table:** Paginated `FoodUsage` rows (`Food`, `Shift`, `Qty`, `Rate`, `Amount`, `Date`).
- **Summary Side Table:** Per-food total cost (`SUM(amount)` grouped by food) + grand total cost.

---

## 6. Known Bugs & Technical Debt in Legacy Project

Documenting these so you **don't carry them into React**:

| # | Location | Issue | Fix in React + Supabase |
| --- | --- | --- | --- |
| 1 | `DashboardServiceImpl`, `MilkServiceImpl`, `FoodPurchasedServiceImpl`, `FoodUsageServiceImpl`, `MedicalServiceImpl`, `SupplierRepaymentServiceImpl` | `startDate` and `endDate` are `static final` — frozen to the month when the app launched. | Always compute current month dynamically. |
| 2 | `Medical.java` & `MedicalRepository.java` | `PaymentMode` uses `@Enumerated(EnumType.ORDINAL)` (`PAYLATER` = ordinal `0`, `CASH` = ordinal `1`), while the enum constructor says `PAYLATER(1), CASH(0)`. Very confusing and fragile. | Use a PostgreSQL `TEXT` CHECK constraint or enum: `'CASH'` / `'PAYLATER'`. |
| 3 | `Supllier_medical_record.fxml` | Copy-paste of `Supllier_purchase_record.fxml` using `PurchaseController`. Medical filter screen was never finished. | Build dedicated Supplier Medical Records page with filters. |
| 4 | `MadicineController.java` | `private Label pagination;` is missing `@FXML` annotation, which causes a `NullPointerException` when rendering the table. | Proper React state & pagination component. |
| 5 | `SupplierRepaymentController.java` | `nextPage()` and `prevPage()` update `pageNo`/`from`/`to` but forget to call `getPresentMonthSupplierRepayment()`. | Proper reactive pagination hook. |
| 6 | `MilkReportController.java` | `exportCSV()` passes the current `pageNo` instead of `0` with `Integer.MAX_VALUE` — so if you're on page 2, CSV export returns nothing! Also uses `writer.flush()` without `close()`. | Query all matching rows (no pagination offset) for CSV download. |
| 7 | `PurchaseServiceImpl` / `RepaymentStatementServiceImpl` | `getTableDataCount()` ignores the `supplier` filter, showing the wrong pagination total when filtering by supplier. | Use Supabase `{ count: 'exact' }` on the filtered query. |
| 8 | `MilkServiceImpl` & `MilkReportServiceImpl` | Dairy codes `"0599"` and `"0868"` are hardcoded in multiple files. | Create a `dairy_codes` lookup table (or settings) in Supabase so new codes can be added without changing code. |
| 9 | `LoginServiceImpl` | Default hardcoded `Admin` / `Admin` credentials seeded on startup. | Use **Supabase Auth** (email + password, disable public signups if single-farm private app). |
| 10 | `application.yml` | Old ClearDB MySQL credentials left in comments, and `SQLServer2012Dialect` mistakenly listed next to `MySQL5InnoDBDialect`. | Store `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` in `.env` / Vercel Environment Variables only. |
| 11 | `FoodUsageServiceImpl` & `MilkController` | `static` pagination fields (`pageNo`, `from`, `to`) persist across page reloads/navigations in memory. | Reset pagination to page 1 whenever filters change or component mounts. |

---

## 7. Recommended Migration Architecture (React + Supabase Free + Vercel Free)

### 7.1 Target Tech Stack
- **Frontend:** React 18 + TypeScript + **Vite**
- **Styling / UI:** Tailwind CSS + `shadcn/ui` (clean responsive tables, dialogs, date pickers, comboboxes — works great on both desktop & mobile!)
- **Routing:** `react-router-dom`
- **Data Fetching / State:** `@tanstack/react-query` + `@supabase/supabase-js`
- **Charts (Optional upgrade):** `recharts` (monthly milk trend, income vs expense chart on Dashboard)
- **Icons:** `lucide-react`
- **Hosting:** **Vercel** (Free Hobby tier — connect GitHub repo, auto-deploy on push)
- **Backend / DB / Auth:** **Supabase** (Free tier — 500 MB PostgreSQL, 50K monthly active users Auth, Row Level Security, RPC functions)

### 7.2 Suggested Supabase PostgreSQL Schema

```sql
-- 1. Dairy Codes (replaces hardcoded '0599' and '0868')
create table dairy_codes (
  code text primary key,
  label text,
  is_active boolean not null default true
);
insert into dairy_codes (code, label) values ('0599', 'Dairy 0599'), ('0868', 'Dairy 0868');

-- 2. Milk Records
create table milk (
  id bigint generated always as identity primary key,
  shift text not null check (shift in ('MORNING', 'EVENING')),
  code text not null references dairy_codes(code),
  created_date date not null default current_date,
  liters numeric(10,2) not null check (liters > 0),
  fat numeric(5,2) not null check (fat > 0),
  rate numeric(10,2) not null check (rate > 0),
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

-- 3. Food Master
create table foods (
  id bigint generated always as identity primary key,
  name text not null unique,
  unit text not null,
  stock numeric(12,2) not null default 0 check (stock >= 0),
  created_at timestamptz not null default now()
);

-- 4. Suppliers
create table suppliers (
  id bigint generated always as identity primary key,
  name text not null unique,
  contact text not null,
  balance numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Food Purchases (FIFO batches)
create table food_purchases (
  id bigint generated always as identity primary key,
  food_id bigint not null references foods(id),
  supplier_id bigint not null references suppliers(id),
  rate numeric(10,2) not null check (rate > 0),
  qty numeric(12,2) not null check (qty > 0),
  remaining_qty numeric(12,2) not null check (remaining_qty >= 0),
  amount numeric(12,2) not null check (amount > 0),
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- 6. Food Usage (linked to FIFO purchase batch)
create table food_usages (
  id bigint generated always as identity primary key,
  food_id bigint not null references foods(id),
  purchase_id bigint not null references food_purchases(id),
  shift text not null check (shift in ('MORNING', 'EVENING')),
  created_date date not null default current_date,
  qty numeric(12,2) not null check (qty > 0),
  rate numeric(10,2) not null,
  amount numeric(12,2) not null,
  created_at timestamptz not null default now()
);

-- 7. Supplier Repayments
create table supplier_repayments (
  id bigint generated always as identity primary key,
  supplier_id bigint not null references suppliers(id),
  amount numeric(12,2) not null check (amount > 0),
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- 8. Medical Expenses
create table medical_records (
  id bigint generated always as identity primary key,
  supplier_id bigint not null references suppliers(id),
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_mode text not null check (payment_mode in ('CASH', 'PAYLATER')),
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);
```

> **Tip:** Notice `food_purchases` now includes `supplier_id`, which eliminates the duplicate `SupplierLedger` table from the old MySQL schema (keeping the schema cleaner and preventing sync bugs). If you ever need separate food supplier invoices vs. batches, you can keep `supplier_ledger` too.

### 7.3 Atomic PostgreSQL RPC Functions (Critical!)
In the old Spring Boot app, `@Transactional` handled multi-table updates. In Supabase, put those multi-step writes inside **PostgreSQL functions (`rpc`)** so stock and supplier balances can never go out of sync:
1. `record_food_purchase(food_id, supplier_id, rate, qty, amount, created_date)` → inserts batch, increments `foods.stock`, increments `suppliers.balance`.
2. `record_food_usage_fifo(food_id, qty, shift, created_date)` → locks & checks stock, decrements `foods.stock`, loops `food_purchases` where `remaining_qty > 0` ordered by `created_date ASC, id ASC`, creates `food_usages` rows.
3. `delete_food_usage(usage_id)` → restores `foods.stock` and `food_purchases.remaining_qty`, deletes `food_usages` row.
4. `record_medical_expense(supplier_id, description, amount, payment_mode, created_date)` → inserts `medical_records`; if `PAYLATER`, increments `suppliers.balance`.
5. `record_supplier_repayment(supplier_id, amount, created_date)` → inserts `supplier_repayments`, decrements `suppliers.balance`.

Enable **Row Level Security (RLS)** on every table so only `authenticated` users can read/write data.

### 7.4 React Route Structure
```text
/login                          -> LoginPage (Supabase Auth)
/                               -> DashboardPage (KPI cards, low stock, supplier balances, charts)
/farm/milk                      -> MilkEntryPage (form + monthly stats + paginated table)
/farm/food-purchase             -> FoodPurchasePage (form + add food/supplier modals + table)
/farm/food-usage                -> FoodUsagePage (FIFO form + monthly summary + delete w/ restore)
/farm/medicine                  -> MedicinePage (form + cash/paylater + supplier summary)
/suppliers/purchases            -> SupplierPurchasesPage (filter by date/supplier + total)
/suppliers/medical              -> SupplierMedicalPage (filter by date/supplier/mode + total)
/suppliers/repayments           -> RepaymentEntryPage (auto old balance + repay + monthly list)
/suppliers/repayment-statement  -> RepaymentStatementPage (filter by date/supplier + total)
/reports/milk                   -> MilkReportPage (filter + stats + browser CSV download)
/reports/usage                  -> UsageReportPage (filter + per-food cost summary)
```

### 7.5 Supabase & Vercel Free-Tier Gotchas
- **Supabase Free Tier pauses after 7 days of inactivity:** If the farm uses it daily, it stays awake automatically. Otherwise, just unpause from the Supabase dashboard (or schedule a lightweight weekly ping).
- **Supabase DB Backup:** Export CSV/SQL occasionally since free tier doesn't include automatic daily point-in-time recovery.
- **Vercel SPA Routing:** Add a `vercel.json` with a rewrite rule to `/index.html` so refreshing routes like `/farm/milk` doesn't return 404.
