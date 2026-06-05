# SPN Text ERP — Screen Flow & Navigation Design

## 1. Document Purpose

This document defines all screens, navigation paths, and user flows for **SPN Text ERP**. It maps the business requirements to a complete application UI structure.

**Users:** Father and Mother (both have full access to all screens)  
**Platform:** Web application (desktop-first; responsive for tablet)

### 1.1 Design Goals

| Goal | Description |
|------|-------------|
| Operational clarity | Daily tasks (production, cone issue, billing) reachable in ≤ 2 clicks from Dashboard |
| Rule enforcement | UI prevents invalid actions (e.g. no manual towel stock edit, no warp transfer on completed warp) |
| Audit visibility | Created-by and timestamp shown on detail screens for financial and inventory records |
| Report accessibility | All five standard reports available from a single Reports hub |
| Color independence | Warp and cone color selectors use separate Color Master lists |
| Machine granularity | Machines are individual records; warp and production require machine number |

---

## 2. Application Shell

### 2.1 Global Layout

All authenticated screens share a common layout:

```
┌─────────────────────────────────────────────────────────────────┐
│  Header: SPN Text ERP          [Logged-in user]  [Logout]       │
├──────────────┬──────────────────────────────────────────────────┤
│              │                                                  │
│  Sidebar     │  Main Content Area                               │
│  Navigation  │  (page title, actions, tables, forms)            │
│              │                                                  │
│              │                                                  │
└──────────────┴──────────────────────────────────────────────────┘
```

### 2.2 Sidebar Navigation

| Nav Item | Route Prefix | Icon Hint |
|----------|--------------|-----------|
| Dashboard | `/` | Home |
| Color Master | `/colors` | Palette |
| Workers | `/workers` | Users |
| Customers | `/customers` | Building |
| Warp | `/warp` | Spool |
| Cone | `/cone` | Cylinder |
| Production | `/production` | Factory |
| Towel Stock | `/towel-stock` | Package |
| Billing | `/billing` | FileText |
| Payments | `/payments` | Wallet |
| Reports | `/reports` | BarChart |

### 2.3 Unauthenticated Screens

| Screen | Route | Description |
|--------|-------|-------------|
| Login | `/login` | Username and password; redirects to Dashboard on success |

---

## 3. Navigation Map

```mermaid
flowchart TD
    Login["/login"] --> Dashboard["/ Dashboard"]

    Dashboard --> Colors["/colors"]
    Dashboard --> Workers["/workers"]
    Dashboard --> Customers["/customers"]
    Dashboard --> Warp["/warp"]
    Dashboard --> Cone["/cone"]
    Dashboard --> Production["/production"]
    Dashboard --> TowelStock["/towel-stock"]
    Dashboard --> Billing["/billing"]
    Dashboard --> Payments["/payments"]
    Dashboard --> Reports["/reports"]

    Workers --> WorkerList["/workers"]
    Workers --> WorkerNew["/workers/new"]
    Workers --> WorkerDetail["/workers/:id"]
    Workers --> WorkerEdit["/workers/:id/edit"]
    Workers --> MachineNew["/workers/:id/machines/new"]
    Workers --> RateHistory["/workers/:id/rates"]

    Colors --> ColorList["/colors"]
    Colors --> ColorNew["/colors/new"]

    Customers --> CustomerList["/customers"]
    Customers --> CustomerRates["/customers/:id/rates"]
    Customers --> CustomerNew["/customers/new"]
    Customers --> CustomerDetail["/customers/:id"]

    Warp --> WarpList["/warp"]
    Warp --> WarpNew["/warp/new"]
    Warp --> WarpDetail["/warp/:id"]
    Warp --> WarpTransfer["/warp/:id/transfer"]

    Cone --> ConeStock["/cone"]
    Cone --> ConeReceipt["/cone/receipt"]
    Cone --> ConeIssue["/cone/issue"]
    Cone --> ConeDetail["/cone/:color"]

    Production --> ProductionList["/production"]
    Production --> ProductionNew["/production/new"]
    Production --> ProductionDetail["/production/:id"]

    TowelStock --> TowelStockView["/towel-stock"]
    TowelStock --> TowelMovements["/towel-stock/movements"]

    Billing --> InvoiceList["/billing"]
    Billing --> InvoiceNew["/billing/new"]
    Billing --> InvoiceDetail["/billing/:id"]
    Billing --> InvoiceEdit["/billing/:id/edit"]

    Payments --> PaymentHub["/payments"]
    PaymentHub --> CustomerPayList["/payments/customers"]
    PaymentHub --> CustomerPayNew["/payments/customers/new"]
    PaymentHub --> WorkerPayList["/payments/workers"]
    PaymentHub --> WorkerPayNew["/payments/workers/new"]

    Reports --> ReportHub["/reports"]
    ReportHub --> R1["/reports/worker-pending"]
    ReportHub --> R2["/reports/warp-status"]
    ReportHub --> R3["/reports/cone-stock"]
    ReportHub --> R4["/reports/towel-stock"]
    ReportHub --> R5["/reports/bills"]
```

---

## 4. Screen Inventory

| # | Module | Screen | Route | Type |
|---|--------|--------|-------|------|
| 1 | Auth | Login | `/login` | Form |
| 2 | Dashboard | Dashboard | `/` | Summary |
| 3 | Color Master | Color List | `/colors` | List |
| 4 | Color Master | Add Color | `/colors/new` | Form |
| 5 | Color Master | Edit Color | `/colors/:id/edit` | Form |
| 6 | Workers | Worker List | `/workers` | List |
| 7 | Workers | Add Worker | `/workers/new` | Form |
| 8 | Workers | Worker Detail | `/workers/:id` | Detail |
| 9 | Workers | Edit Worker | `/workers/:id/edit` | Form |
| 10 | Workers | Add Machine | `/workers/:id/machines/new` | Form |
| 11 | Workers | Worker Rate History | `/workers/:id/rates` | List/Form |
| 12 | Customers | Customer List | `/customers` | List |
| 13 | Customers | Add Customer | `/customers/new` | Form |
| 14 | Customers | Customer Detail | `/customers/:id` | Detail |
| 15 | Customers | Edit Customer | `/customers/:id/edit` | Form |
| 16 | Customers | Customer Rate History | `/customers/:id/rates` | List/Form |
| 17 | Warp | Warp List | `/warp` | List |
| 18 | Warp | Add Warp | `/warp/new` | Form |
| 19 | Warp | Warp Detail | `/warp/:id` | Detail |
| 20 | Warp | Transfer Warp | `/warp/:id/transfer` | Form |
| 21 | Cone | Cone Stock Overview | `/cone` | List |
| 16 | Cone | Record Receipt | `/cone/receipt` | Form |
| 17 | Cone | Issue Cone | `/cone/issue` | Form |
| 18 | Cone | Cone Detail / History | `/cone/:color` | Detail |
| 19 | Production | Production List | `/production` | List |
| 20 | Production | Record Production | `/production/new` | Form |
| 21 | Production | Production Detail | `/production/:id` | Detail |
| 22 | Towel Stock | Towel Stock Overview | `/towel-stock` | Read-only summary |
| 23 | Towel Stock | Movement History | `/towel-stock/movements` | List |
| 24 | Billing | Invoice List | `/billing` | List |
| 25 | Billing | Create Invoice | `/billing/new` | Form |
| 26 | Billing | Invoice Detail | `/billing/:id` | Detail |
| 27 | Billing | Edit Invoice | `/billing/:id/edit` | Form |
| 28 | Payments | Payments Hub | `/payments` | Hub |
| 29 | Payments | Customer Payment List | `/payments/customers` | List |
| 30 | Payments | Record Customer Payment | `/payments/customers/new` | Form |
| 31 | Payments | Customer Payment Detail | `/payments/customers/:id` | Detail |
| 32 | Payments | Worker Payment List | `/payments/workers` | List |
| 33 | Payments | Record Worker Payment | `/payments/workers/new` | Form |
| 34 | Payments | Worker Payment Detail | `/payments/workers/:id` | Detail |
| 35 | Reports | Reports Hub | `/reports` | Hub |
| 36 | Reports | Worker Pending Report | `/reports/worker-pending` | Report |
| 37 | Reports | Warp Status Report | `/reports/warp-status` | Report |
| 38 | Reports | Cone Stock Report | `/reports/cone-stock` | Report |
| 39 | Reports | Towel Stock Report | `/reports/towel-stock` | Report |
| 40 | Reports | Bill Report | `/reports/bills` | Report |

**Total screens: 46**

---

## 5. Dashboard

**Route:** `/`  
**Purpose:** At-a-glance operational and financial snapshot with quick actions.

### 5.1 Layout Sections

#### Summary Cards (top row)

| Card | Data Shown | Links To |
|------|------------|----------|
| Towel Stock | `quantityOnHand` | Towel Stock Overview |
| Active Warps | Count of active warps | Warp List (filtered: active) |
| Worker Pending | Total unpaid earnings across workers | Worker Pending Report |
| Outstanding Bills | Total customer outstanding | Bill Report (filtered: unpaid/partial) |

#### Quick Actions (button row)

| Action | Navigates To |
|--------|--------------|
| Record Production | `/production/new` |
| Issue Cone | `/cone/issue` |
| Create Invoice | `/billing/new` |
| Record Customer Payment | `/payments/customers/new` |
| Record Worker Payment | `/payments/workers/new` |

#### Recent Activity (bottom)

| Panel | Content |
|-------|---------|
| Recent Production | Last 5 production entries |
| Recent Invoices | Last 5 invoices with payment status |
| Low Cone Stock | Cone colors below configurable threshold (optional alert) |

### 5.2 Dashboard Flow

```
Login → Dashboard
         ├─ Click summary card → relevant module
         ├─ Click quick action → create form
         └─ Click recent item → detail screen
```

### 5.3 Business Rules on Screen

- Towel stock card is read-only; no edit action offered.
- Worker pending total excludes voided production and payments.
- Dashboard data refreshes on page load; no manual refresh required.

---

## 6. Color Master

**Route prefix:** `/colors`

Dynamic management of warp colors and cone colors as **independent** lists.

### 6.1 Color List

**Route:** `/colors`

| UI Element | Description |
|------------|-------------|
| Primary action | **Add Color** → `/colors/new` |
| Filters | Color type (Warp / Cone), Active / Inactive |
| Search | By color name |
| Table columns | Name, Type, Status, Used In (warp/cone modules), Actions |

| Row Action | Navigates To |
|------------|--------------|
| Edit | `/colors/:id/edit` |
| Deactivate | Toggle with confirmation if referenced |

### 6.2 Add / Edit Color

**Route:** `/colors/new`, `/colors/:id/edit`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Color Name | Text | Yes | Unique within selected type |
| Color Type | Select | Yes | `Warp` or `Cone` (immutable after create) |
| Active | Toggle | Yes | Default: active |

### 6.3 Color Master Rules on Screen

- Warp forms (warp, production, invoice lines, customer rates) show **Warp** colors only.
- Cone forms (receipt, issue) show **Cone** colors only.
- Same name may exist as both warp and cone color (separate records).
- Colors with transaction history cannot be deleted; deactivate only.

---

## 7. Workers

**Route prefix:** `/workers`

### 7.1 Worker List

**Route:** `/workers`

| UI Element | Description |
|------------|-------------|
| Page title | Workers |
| Primary action | **Add Worker** → `/workers/new` |
| Filters | Active / Inactive / All; Warp capability (Cotton, Catlook, Both) |
| Search | By worker name |
| Table columns | Name, Machine Count, Warp Capability, Current Rate, Status, Pending Balance, Actions |

| Row Action | Navigates To |
|------------|--------------|
| View | `/workers/:id` |
| Edit | `/workers/:id/edit` |
| Record Production | `/production/new?workerId=:id` |
| Pay Worker | `/payments/workers/new?workerId=:id` |

**Pending Balance column:** Derived — accrued earnings minus payouts (read-only).

### 7.2 Add Worker

**Route:** `/workers/new`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Name | Text | Yes | Unique, non-empty |
| Warp Capability | Radio/select | Yes | Cotton, Catlook, or Both |
| Initial Per-Towel Rate | Number | Yes | ≥ 0; creates first `workerRateHistory` entry |
| Notes | Textarea | No | — |

Save → Worker Detail with prompt to add first machine.

### 7.3 Worker Detail

**Route:** `/workers/:id`

| Section | Content |
|---------|---------|
| Header | Name, status badge, Edit button |
| Profile | Warp capability, current per-towel rate |
| Machines | Table of individual machines: Machine Number, Label, Status, Actions |
| Rate history link | View all historical rates |
| Financial summary | Total produced, total earnings, total paid, **pending balance** |
| Assigned warps | Active warps assigned to this worker **and machine** |
| Recent production | Last 10 production entries |
| Recent payouts | Last 10 worker payments |

| Action | Navigates To / Behavior |
|--------|-------------------------|
| Edit | `/workers/:id/edit` |
| Add Machine | `/workers/:id/machines/new` |
| Rate History | `/workers/:id/rates` |
| Record Production | `/production/new?workerId=:id` |
| Pay Worker | `/payments/workers/new?workerId=:id` |
| Deactivate / Activate | Toggle `isActive` with confirmation |

### 7.4 Add Machine

**Route:** `/workers/:id/machines/new`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Machine Number | Text | Yes | Unique within worker |
| Label | Text | No | Optional display name |
| Active | Toggle | Yes | Default: active |

Save → Worker Detail machines table.

### 7.5 Worker Rate History

**Route:** `/workers/:id/rates`

| UI Element | Description |
|------------|-------------|
| Table columns | Rate, Effective From, Effective To, Recorded By |
| Primary action | **Add Rate Change** (modal) |

**Add Rate Change modal:**

| Field | Type | Required |
|-------|------|----------|
| New Per-Towel Rate | Number | Yes (≥ 0) |
| Effective From | Date | Yes |

Closes previous rate's effective-to date automatically.

### 7.6 Edit Worker

**Route:** `/workers/:id/edit`

Edit name, warp capability, notes. Rate changes via Rate History screen only.

### 7.7 Worker Flow

```mermaid
flowchart LR
    A[Worker List] --> B[Add Worker]
    A --> C[Worker Detail]
    B --> C
    C --> D[Edit Worker]
    D --> C
    C --> E[Record Production]
    C --> F[Pay Worker]
```

### 7.8 Business Rules on Screen

- Machines are individual records with unique machine numbers per worker.
- Inactive workers/machines cannot receive warp or production.
- Rate changes go through Rate History; do not edit rate on worker profile directly.
- No advance payment option anywhere in worker screens.
- Workers cannot be deleted; only deactivated.

---

## 8. Customers

**Route prefix:** `/customers`

### 8.1 Customer List

**Route:** `/customers`

| UI Element | Description |
|------------|-------------|
| Primary action | **Add Customer** → `/customers/new` |
| Filters | Active / Inactive / All |
| Search | By name or phone |
| Table columns | Name, Phone, Address, Status, Total Outstanding, Actions |

| Row Action | Navigates To |
|------------|--------------|
| View | `/customers/:id` |
| Edit | `/customers/:id/edit` |
| Create Invoice | `/billing/new?customerId=:id` |

### 8.2 Add Customer

**Route:** `/customers/new`

| Field | Type | Required |
|-------|------|----------|
| Name | Text | Yes |
| Phone | Text | No |
| Address | Textarea | No |
| GST Number | Text | No |
| Notes | Textarea | No |

Save → Customer Detail.

### 8.3 Customer Detail

**Route:** `/customers/:id`

| Section | Content |
|---------|---------|
| Profile | Name, phone, address, GST, status |
| Financial summary | Total billed, total paid, outstanding |
| Rate history | Current billing rates by type + color |
| Invoices | All invoices with payment status |
| Payments | All customer payments |

| Action | Navigates To |
|--------|--------------|
| Edit | `/customers/:id/edit` |
| Rate History | `/customers/:id/rates` |
| Create Invoice | `/billing/new?customerId=:id` |
| Record Payment | `/payments/customers/new?customerId=:id` |

### 8.4 Customer Rate History

**Route:** `/customers/:id/rates`

| Table columns | Type, Color, Rate, Effective From, Effective To, Recorded By |
| Primary action | **Add Rate** (modal): Type, Color (warp colors), Rate, Effective From |

Rates auto-fill invoice line items when creating invoices for this customer.

### 8.5 Business Rules on Screen

- Inactive customers cannot be selected on new invoice form.
- Outstanding is auto-calculated; not editable on customer screen.

---

## 9. Warp

**Route prefix:** `/warp`

### 9.1 Warp List

**Route:** `/warp`

| UI Element | Description |
|------------|-------------|
| Primary action | **Add Warp** → `/warp/new` |
| Filters | Type (Cotton / Catlook), Status (Active / Completed), Assigned worker |
| Search | Warp number (cotton), color |
| Table columns | Type, Warp Number, Color, Weight, Length, Status, Worker, Machine #, Actions |

| Row Action | Condition | Navigates To |
|------------|-----------|--------------|
| View | Always | `/warp/:id` |
| Transfer | Status = Active | `/warp/:id/transfer` |
| Complete | Status = Active | Confirmation modal on list or detail |

### 9.2 Add Warp

**Route:** `/warp/new`

| Field | Type | Required | Condition |
|-------|------|----------|-----------|
| Type | Select | Yes | Cotton or Catlook |
| Warp Number | Text | Conditional | Required when type = Cotton; hidden when Catlook |
| Color | Select | Yes | From Warp Color Master only |
| Weight | Number | Yes | > 0 |
| Length | Number | Yes | > 0 |
| Assign to Worker | Select | No | Active workers matching warp capability |
| Machine Number | Select | Conditional | Required when worker selected; machines owned by worker |
| Notes | Textarea | No | — |

**Dynamic behavior:** Selecting Catlook hides and clears Warp Number field.

Save → Warp Detail.

### 9.3 Warp Detail

**Route:** `/warp/:id`

| Section | Content |
|---------|---------|
| Header | Type, warp number (cotton only), status badge |
| Attributes | Color, weight, length |
| Assignment | Current worker, machine number, assigned date |
| Transfer history | From/to worker and machine number per transfer |
| Audit | Created by, created at, updated at |

| Action | Condition | Behavior |
|--------|-----------|----------|
| Transfer | Active | → `/warp/:id/transfer` |
| Complete | Active | Confirmation → status = Completed, clears assignment |
| Edit attributes | Active only | Inline or modal edit for color/weight/length/notes (not warp number for cotton) |

### 9.4 Transfer Warp

**Route:** `/warp/:id/transfer`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Current Worker | Read-only | — | Shows current worker |
| Current Machine | Read-only | — | Shows current machine number |
| Transfer To Worker | Select | Yes | Active worker with matching warp capability |
| Transfer To Machine | Select | Yes | Active machine owned by destination worker |
| Notes | Textarea | No | — |

Save → Warp Detail with updated assignment and transfer history entry.

### 9.5 Warp Flow

```mermaid
flowchart TD
    A[Warp List] --> B[Add Warp]
    A --> C[Warp Detail]
    B --> C
    C --> D[Transfer Warp]
    D --> C
    C --> E[Mark Completed]
    E --> A
```

### 9.6 Business Rules on Screen

- Cotton: warp number required and shown everywhere.
- Catlook: warp number field never displayed.
- Transfer button hidden/disabled on completed warp.
- Complete action is one-way; confirmation warns it cannot be undone.
- Transfer requires both destination worker and machine number.
- Catlook rows in list show worker + machine as primary identifier when no warp number.
- Warp color selector independent from cone color selector.

---

## 10. Cone

**Route prefix:** `/cone`

### 10.1 Cone Stock Overview

**Route:** `/cone`

| UI Element | Description |
|------------|-------------|
| Primary actions | **Record Receipt** → `/cone/receipt`, **Issue Cone** → `/cone/issue` |
| Table columns | Color, Net Weight On Hand, Total Net Received, Total Net Issued, Override Count, Actions |

| Row Action | Navigates To |
|------------|--------------|
| View History | `/cone/:color` |

### 10.2 Record Receipt

**Route:** `/cone/receipt`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Color | Select | Yes | From Cone Color Master only (or add via Color Master) |
| Net Weight | Number | Yes | > 0 |
| Receipt Date | Date | Yes | Default: today |
| Notes | Textarea | No | — |

Save → Cone Stock Overview (with success message showing updated on-hand weight).

### 10.3 Issue Cone

**Route:** `/cone/issue`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Color | Select | Yes | From Cone Color Master |
| Worker | Select | Yes | Active workers only |
| Net Weight | Number | Yes | > 0 |
| Issue Date | Date | Yes | Default: today |
| Available Net Stock | Read-only | — | Shows `netWeightOnHand` for selected color |

#### Stock Validation UX

```
User enters net weight
    → If net weight ≤ available net stock → Enable Save
    → If net weight > available net stock → Block Save, show warning
         → User may check "Manual Override"
              → Reason field appears (recommended)
              → Confirm Override button enables Save
```

| Override Field | Type | Required when override |
|----------------|------|------------------------|
| Manual Override | Checkbox | — |
| Override Reason | Textarea | Recommended |
| Exceeded By | Read-only | Auto-calculated shortfall |

Save → Cone Stock Overview.

### 10.4 Cone Detail / History

**Route:** `/cone/:color`

| Section | Content |
|---------|---------|
| Summary | Cone color, net weight on hand, total net received, total net issued |
| Movement history | Table: date, type, net weight, worker (if issue), override flag, user |

| Action | Navigates To |
|--------|--------------|
| Issue Cone | `/cone/issue?color=:color` |
| Record Receipt | `/cone/receipt?color=:color` |

### 10.5 Cone Flow

```mermaid
flowchart LR
    A[Cone Overview] --> B[Record Receipt]
    A --> C[Issue Cone]
    A --> D[Cone Detail]
    B --> A
    C --> A
    D --> C
```

### 10.6 Business Rules on Screen

- Cone can be issued multiple times; no "single-use" UI constraint.
- Override checkbox only appears when stock is insufficient.
- Cone colors are independent of warp colors.
- All weight labels show "Net Weight" explicitly.
- Override events visibly flagged in movement history.

---

## 11. Production

**Route prefix:** `/production`

### 11.1 Production List

**Route:** `/production`

| UI Element | Description |
|------------|-------------|
| Primary action | **Record Production** → `/production/new` |
| Filters | Worker, date range, status (Active / Voided) |
| Table columns | Date, Machine #, Worker, Type, Color, Qty, Rate, Earnings, Status, Actions |

| Row Action | Condition | Navigates To |
|------------|-----------|--------------|
| View | Always | `/production/:id` |
| Void | Status = Active | Confirmation modal |

### 11.2 Record Production

**Route:** `/production/new`  
**Query param prefill:** `?workerId=:id` or `?machineId=:id`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Machine Number | Select | Yes | Active machines; worker shown read-only after selection |
| Type | Select | Yes | `cotton` or `catlook`; must match worker capability |
| Color | Select | Yes | From Warp Color Master |
| Quantity | Integer | Yes | ≥ 1 |
| Production Date | Date | Yes | Default: today |
| Worker | Read-only | — | Derived from machine ownership |
| Per-Towel Rate | Read-only | — | From Worker Rate History for production date |
| Earnings Preview | Read-only | — | `quantity × rate` |
| Notes | Textarea | No | — |

#### On Save — System Effects (shown in confirmation/success)

- Towel stock increased for type + color by quantity
- Worker earnings increased by earnings amount

Save → Production Detail.

### 11.3 Production Detail

**Route:** `/production/:id`

| Section | Content |
|---------|---------|
| Summary | Machine #, worker, type, color, date, quantity, rate, earnings, status |
| Stock impact | Read-only note: towels added to stock on save |
| Edit history | If quantity was edited |
| Audit | Created by, created at |

| Action | Condition | Behavior |
|--------|-----------|----------|
| Edit Quantity | Active | Modal with new quantity; recalculates earnings and stock delta |
| Void | Active | Confirmation → reverses stock and earnings |

### 11.4 Production Flow

```mermaid
flowchart TD
    A[Production List] --> B[Record Production]
    B --> C[Production Detail]
    C --> D[Edit Quantity]
    C --> E[Void Entry]
    D --> C
    E --> A
```

### 11.5 Business Rules on Screen

- No screen allows direct towel stock entry; only production quantity input.
- Production requires machine number + type + color + quantity (all mandatory).
- Catlook production tracked via machine number; no warp number on form.
- Earnings computed from rate history; not manually entered.
- Void and edit show clear warnings about stock and earnings reversal/adjustment.

---

## 12. Towel Stock

**Route prefix:** `/towel-stock`

### 12.1 Towel Stock Overview

**Route:** `/towel-stock`  
**Access:** Read-only

| UI Element | Description |
|------------|-------------|
| Stock table | Per type + color: On Hand, Produced, Invoiced |
| Totals row | Aggregate quantity on hand |
| Reconciliation | Per row: Produced − Invoiced = On Hand |
| Link | View Movement History |

**No primary actions** — no Add, Edit, or Adjust buttons.

| Informational links | Navigates To |
|--------------------|--------------|
| Record Production | `/production/new` |
| Create Invoice | `/billing/new` |

### 12.2 Movement History

**Route:** `/towel-stock/movements`

| Filters | Date range, movement type (Production In / Invoice Out / Invoice Reversal) |
| Table columns | Date, Towel Type, Color, Movement Type, Qty, Reference, Stock Before, Stock After, User |

| Row Action | Navigates To |
|------------|--------------|
| View Reference | `/production/:id` or `/billing/:id` depending on type |

### 12.3 Towel Stock Flow

```
Towel Stock Overview (read-only)
    └─ Movement History
         └─ Click reference → Production Detail or Invoice Detail
```

### 12.4 Business Rules on Screen

- **No manual stock adjustment UI anywhere in the application.**
- All stock changes are visible only through movement history.
- Overview page displays reconciliation to build user trust in system-managed stock.

---

## 13. Billing

**Route prefix:** `/billing`

### 13.1 Invoice List

**Route:** `/billing`

| UI Element | Description |
|------------|-------------|
| Primary action | **Create Invoice** → `/billing/new` |
| Filters | Customer, payment status (Unpaid / Partial / Paid), date range, status (Finalized / Voided) |
| Search | Invoice number |
| Table columns | Invoice #, Customer, Date, Total Qty, Total Amount, Paid, Outstanding, Payment Status, Actions |

| Row Action | Navigates To |
|------------|--------------|
| View | `/billing/:id` |
| Edit | `/billing/:id/edit` (finalized only) |
| Record Payment | `/payments/customers/new?invoiceId=:id` |
| Download PDF | Generates PDF from saved data |

### 13.2 Create Invoice

**Route:** `/billing/new`  
**Query param prefill:** `?customerId=:id`

| Field | Type | Required |
|-------|------|----------|
| Customer | Select | Yes (active customers) |
| Invoice Date | Date | Yes |
| Invoice Number | Text | Yes (auto-suggest next number) |
| Line Items | Repeating group | Yes (min 1) |

**Line item fields:**

| Field | Type | Required |
|-------|------|----------|
| Type | Select | Yes (`cotton` / `catlook`) |
| Color | Select | Yes (Warp Color Master) |
| Quantity | Integer | Yes (≥ 1) |
| Rate | Number | Yes (≥ 0); defaults from Customer Rate History |
| Amount | Read-only | quantity × rate |

When customer is selected, rate auto-fills from Customer Rate History for type + color on invoice date. User may override rate per line.

| Footer | Type |
|--------|------|
| Subtotal | Read-only |
| Tax Amount | Number (optional) |
| Total Amount | Read-only |

#### Pre-save Validation

- Display available towel stock per type + color for each line.
- Block save if any line quantity exceeds available stock for that type + color.

Save → Invoice Detail.

### 13.3 Invoice Detail

**Route:** `/billing/:id`

| Section | Content |
|---------|---------|
| Header | Invoice number, date, payment status badge |
| Customer | Name, address (snapshot) |
| Line items | Type, color (stored), qty, rate, amount — full per-color detail |
| PDF preview note | Explains PDF groups lines by type when rates are identical |
| Totals | Subtotal, tax, total |
| Payment summary | Amount paid, outstanding |
| Payments applied | List of customer payments |
| Edit history | If invoice was edited |
| Audit | Created by, created at |

| Action | Navigates To / Behavior |
|--------|-------------------------|
| Edit | `/billing/:id/edit` |
| Record Payment | `/payments/customers/new?invoiceId=:id` |
| Download PDF | Generate PDF; groups by type when rates match (color stored internally) |
| Preview PDF | Show grouped PDF layout before download |
| Void | Confirmation → restores towel stock, sets status voided |

### 13.4 Edit Invoice

**Route:** `/billing/:id/edit`

Same form as Create Invoice, pre-filled. Additional UI:

| Warning | Shown when |
|---------|------------|
| Stock adjustment notice | Quantity changes will adjust towel stock |
| Payment preservation notice | Existing payments remain; outstanding recalculated |

Save → Invoice Detail.

### 13.5 Billing Flow

```mermaid
flowchart TD
    A[Invoice List] --> B[Create Invoice]
    B --> C[Invoice Detail]
    C --> D[Edit Invoice]
    D --> C
    C --> E[Download PDF]
    C --> F[Record Payment]
    C --> G[Void Invoice]
    F --> H[Customer Payment Form]
```

### 13.6 Business Rules on Screen

- Invoice save reduces towel stock automatically (shown in success message).
- Each line stores type and color internally; stock deducted per type + color.
- PDF groups lines of same type with identical rate; colors merged in display only.
- PDF always available from detail screen.
- Edit available on finalized invoices; void requires confirmation with stock restoration notice.

---

## 14. Payments

**Route prefix:** `/payments`

Payments module has two sub-sections: **Customer Payments** and **Worker Payments**.

### 14.1 Payments Hub

**Route:** `/payments`

| Card | Description | Navigates To |
|------|-------------|--------------|
| Customer Payments | Money received from customers | `/payments/customers` |
| Worker Payments | Payouts to workers | `/payments/workers` |

---

### 14.2 Customer Payments

#### Customer Payment List

**Route:** `/payments/customers`

| UI Element | Description |
|------------|-------------|
| Primary action | **Record Payment** → `/payments/customers/new` |
| Filters | Customer, date range, status |
| Table columns | Date, Customer, Invoice #, Amount, Type (Full/Partial), Method, Actions |

#### Record Customer Payment

**Route:** `/payments/customers/new`  
**Query param prefill:** `?invoiceId=:id` or `?customerId=:id`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Customer | Select | Yes | — |
| Invoice | Select | Yes | Non-voided invoices for customer; shows outstanding |
| Outstanding | Read-only | — | Auto-filled from invoice |
| Amount | Number | Yes | > 0; default: full outstanding |
| Payment Date | Date | Yes | Default: today |
| Payment Method | Select | No | Cash, Bank Transfer, UPI, etc. |
| Payment Type | Read-only | — | Auto: Full or Partial based on amount vs outstanding |
| Notes | Textarea | No | — |

**Dynamic behavior:**

- Entering amount = outstanding → type shows **Full**
- Entering amount < outstanding → type shows **Partial**
- Amount > outstanding → block with error (default)

Save → Customer Payment Detail.

#### Customer Payment Detail

**Route:** `/payments/customers/:id`

| Section | Content |
|---------|---------|
| Payment info | Amount, date, method, type |
| Linked invoice | Invoice number with link to Invoice Detail |
| Customer | Name with link to Customer Detail |
| Audit | Created by, created at |

| Action | Behavior |
|--------|----------|
| Void | Confirmation → reverses effect on invoice outstanding |

---

### 14.3 Worker Payments

#### Worker Payment List

**Route:** `/payments/workers`

| UI Element | Description |
|------------|-------------|
| Primary action | **Record Payout** → `/payments/workers/new` |
| Filters | Worker, date range, status |
| Table columns | Date, Worker, Amount, Method, Actions |

#### Record Worker Payment

**Route:** `/payments/workers/new`  
**Query param prefill:** `?workerId=:id`

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| Worker | Select | Yes | Active or inactive (payout allowed if pending > 0) |
| Pending Balance | Read-only | — | Accrued earnings − prior payouts |
| Amount | Number | Yes | > 0; ≤ pending balance |
| Payment Date | Date | Yes | Default: today |
| Payment Method | Select | No | Cash, Bank Transfer, etc. |
| Notes | Textarea | No | — |

**No advance payment option** — form does not allow payout exceeding pending balance.

Save → Worker Payment Detail.

#### Worker Payment Detail

**Route:** `/payments/workers/:id`

| Section | Content |
|---------|---------|
| Payout info | Amount, date, method |
| Worker | Name with link to Worker Detail |
| Audit | Created by, created at |

| Action | Behavior |
|--------|----------|
| Void | Confirmation → restores worker pending balance |

---

### 14.4 Payments Flow

```mermaid
flowchart TD
    A[Payments Hub] --> B[Customer Payment List]
    A --> C[Worker Payment List]
    B --> D[Record Customer Payment]
    C --> E[Record Worker Payout]
    D --> F[Customer Payment Detail]
    E --> G[Worker Payment Detail]
```

### 14.5 Business Rules on Screen

- Customer outstanding is never editable on payment form.
- Worker payout form shows pending balance prominently; no advance payment checkbox or field.
- Full vs partial payment type is derived, not user-selected.

---

## 15. Reports

**Route prefix:** `/reports`

### 15.1 Reports Hub

**Route:** `/reports`

| Report Card | Navigates To |
|-------------|--------------|
| Worker Pending Report | `/reports/worker-pending` |
| Warp Status Report | `/reports/warp-status` |
| Cone Stock Report | `/reports/cone-stock` |
| Towel Stock Report | `/reports/towel-stock` |
| Bill Report | `/reports/bills` |

---

### 15.2 Worker Pending Report

**Route:** `/reports/worker-pending`

| Filters | Worker (all or specific), date range |
| Table columns | Worker, Machine Numbers, Towels Produced, Earnings Accrued, Payments Made, Pending Balance |
| Footer | Totals row |
| Export | PDF / Excel (optional) |

**Pending Balance** = Earnings Accrued − Payments Made (active records only).

---

### 15.3 Warp Status Report

**Route:** `/reports/warp-status`

| Filters | Type, status, assigned worker, color |
| Table columns | Type, Warp Number, Color, Weight, Length, Status, Worker, Machine # |
| Expandable row | Transfer history (optional detail) |
| Export | PDF / Excel (optional) |

Cotton rows show warp number; catlook rows show dash in warp number column.

---

### 15.4 Cone Stock Report

**Route:** `/reports/cone-stock`

| Filters | Color |
| Table columns | Cone Color, Net Weight On Hand, Total Net Received, Total Net Issued, Override Count |
| Drill-down link | → Cone Detail for color |
| Export | PDF / Excel (optional) |

---

### 15.5 Towel Stock Report

**Route:** `/reports/towel-stock`

| Filters | Date range (for movement period) |
| Summary | Total Produced, Total Invoiced, Current Stock (all types/colors) |
| Table columns | Type, Color, Produced, Invoiced, On Hand |
| Detail link | Movement history per type + color |
| Export | PDF / Excel (optional) |

Read-only; no adjustment actions.

---

### 15.6 Bill Report

**Route:** `/reports/bills`

| Filters | Customer, payment status, date range |
| Table columns | Invoice #, Customer, Date, Total, Paid, Outstanding, Payment Status |
| Row link | → Invoice Detail |
| Footer | Totals: billed, paid, outstanding |
| Export | PDF / Excel (optional) |

---

### 15.7 Reports Flow

```
Reports Hub
    ├─ Worker Pending Report
    ├─ Warp Status Report
    ├─ Cone Stock Report
    ├─ Towel Stock Report
    └─ Bill Report
         └─ Row links → relevant detail screens
```

---

## 16. Cross-Module User Journeys

### 15.1 Daily Production Cycle

```mermaid
sequenceDiagram
    actor User
    participant D as Dashboard
    participant W as Workers
    participant P as Production
    participant T as Towel Stock

    User->>D: Open app
    User->>W: View worker list
    User->>P: Record production
    P->>T: Stock auto-increased
    User->>T: Verify stock (read-only)
```

### 15.2 Billing and Customer Payment Cycle

```mermaid
sequenceDiagram
    actor User
    participant B as Billing
    participant T as Towel Stock
    participant Pay as Customer Payments

    User->>B: Create invoice
    B->>T: Stock auto-decreased
    User->>B: Download PDF
    User->>Pay: Record partial payment
    Pay->>B: Outstanding recalculated
    User->>Pay: Record final payment
    Pay->>B: Status = Paid
```

### 15.3 Warp Assignment Cycle

```mermaid
sequenceDiagram
    actor User
    participant Warp as Warp
    participant Workers as Workers

    User->>Warp: Add new cotton warp
    User->>Workers: Verify worker capability
    User->>Warp: Assign to worker
    User->>Warp: Transfer to another worker
    User->>Warp: Mark completed
```

### 15.4 Worker Payout Cycle

```mermaid
sequenceDiagram
    actor User
    participant P as Production
    participant R as Worker Pending Report
    participant Pay as Worker Payments

    User->>P: Record production (earnings accrue)
    User->>R: Check pending balance
    User->>Pay: Record payout (≤ pending)
```

---

## 17. UI Constraints Enforced Globally

| Business Rule | UI Enforcement |
|---------------|----------------|
| No manual towel stock edit | No edit fields on Towel Stock screens; no adjust action in nav |
| Towel stock per type + color | Stock table and validation keyed by type and color |
| Production = machine + type + color + qty | All four fields required on production form |
| Warp assignment = worker + machine | Both selectors required on warp assign/transfer |
| Warp/cone colors independent | Separate Color Master types; filtered dropdowns |
| Catlook via worker + machine | No warp number; machine number on warp and production |
| Net cone weight only | All cone labels say "Net Weight" |
| Worker/customer rate history | Rate changes via history screens; snapshotted on transactions |
| Invoice stores color per line | Line items show type + color in UI and detail |
| PDF groups by type (same rate) | PDF preview explains grouping; detail view shows full lines |
| No worker advance payments | Payout capped at pending balance |
| Outstanding auto-calculated | Read-only on invoice and payment screens |

---

## 18. Breadcrumb Pattern

All screens below level 1 show breadcrumbs:

| Screen | Breadcrumb |
|--------|------------|
| Worker Detail | Dashboard → Workers → {Name} |
| Transfer Warp | Dashboard → Warp → {Warp # or Color} → Transfer |
| Issue Cone | Dashboard → Cone → Issue |
| Production Detail | Dashboard → Production → {Date / Worker} |
| Invoice Edit | Dashboard → Billing → {Invoice #} → Edit |
| Customer Payment New | Dashboard → Payments → Customer Payments → Record |
| Worker Pending Report | Dashboard → Reports → Worker Pending |
| Color Master | Dashboard → Color Master |
| Worker Rate History | Dashboard → Workers → {Name} → Rate History |
| Customer Rate History | Dashboard → Customers → {Name} → Rate History |

---

## 19. Empty and Error States

| Screen | Empty State Message | Error State |
|--------|---------------------|-------------|
| Worker List | No workers yet. Add your first worker. | Failed to load workers |
| Warp List | No warp records. Add warp to get started. | Failed to load warp |
| Color Master | No colors defined. Add warp or cone colors. | Failed to load colors |
| Cone Overview | No cone stock. Record a receipt. | Failed to load cone stock |
| Production List | No production recorded. | Failed to load production |
| Invoice List | No invoices yet. Create first invoice. | Failed to load invoices |
| Towel Stock | No stock yet. Record production first. | Failed to load stock |
| Reports | No data for selected filters. | Failed to generate report |

Form validation errors display inline per field. Business rule violations (insufficient stock, overpayment, invalid transfer) display as blocking banner or modal.

---

## 20. Document References

- [cursor-context.md](../cursor-context.md) — condensed project context
- [business-rules.md](./business-rules.md) — full business requirements
- [database-design.md](./database-design.md) — MongoDB collection schema

---

*Version: 1.1*  
*Last updated: June 2026*
