# SPN Text ERP — Business Requirements Document

## 1. Document Purpose

This document defines the business rules and functional requirements for **SPN Text ERP**, a textile manufacturing management system. It governs how raw materials, production, inventory, billing, payments, and reports must behave.

**Business type:** Textile manufacturing  
**Primary users:** Father and Mother (both have full system access)

All requirements in this document are mandatory unless explicitly marked as optional.

---

## 2. System Scope

SPN Text ERP manages the end-to-end operational cycle of a textile manufacturing business:

1. Manage dynamic color master data (warp colors and cone colors independently)
2. Receive and track raw materials (warp and cone)
3. Assign warp to workers and specific machine numbers
4. Record towel production by machine, type, color, and quantity
5. Maintain towel stock automatically from production and invoices
6. Bill customers and track payments with per-customer rate history
7. Calculate and track worker earnings with per-worker rate history
8. Generate operational and financial reports

---

## 3. Users and Access

| User   | Role        | Access Level |
|--------|-------------|--------------|
| Father | Owner/Admin | Full access  |
| Mother | Owner/Admin | Full access  |

### 3.1 Access Rules

- Both users may perform all operations: inventory, production, billing, payments, reports, configuration, and color master management.
- No role-based restrictions are required between Father and Mother.
- All financial and inventory-impacting actions must be attributable to the user who performed them (audit trail).

---

## 4. Color Master

The Color Master is a dynamic reference list that supplies valid colors across the system. Warp colors and cone colors are **independent** — they are managed separately and must not be assumed to match.

### 4.1 Color Types

| Color Type | Used In | Independent From |
|------------|---------|------------------|
| Warp Color | Warp records, production (towel color context) | Cone Color |
| Cone Color | Cone stock, cone receipt, cone issue | Warp Color |

### 4.2 Color Master Attributes

| Attribute   | Required | Notes |
|-------------|----------|-------|
| Color name  | Yes      | Unique within its color type |
| Color type  | Yes      | `warp` or `cone` |
| Active status | Yes    | Inactive colors cannot be selected on new records |

### 4.3 Color Master Rules

1. Colors are created dynamically through Color Master management; there is no fixed hardcoded color list.
2. Warp color dropdowns pull only from active warp colors.
3. Cone color dropdowns pull only from active cone colors.
4. A warp color and cone color may share the same display name but are separate master records.
5. Colors with transaction history must not be hard-deleted; deactivate via inactive status.
6. Renaming a color in the master does not retroactively change historical transaction snapshots.

---

## 5. Inventory

Inventory in SPN Text ERP covers **raw materials** (warp and cone) and **finished goods** (towels). Inventory rules differ by material type.

### 5.1 Inventory Categories

| Category      | Items                    | Manual Adjustment Allowed |
|---------------|--------------------------|---------------------------|
| Raw Material  | Cotton Warp, Catlook Warp, Cone | Cone: override on issue only; warp: standard entry/transfer |
| Finished Good | Towels                   | **No** — system-managed only |

### 5.1.1 General Inventory Principles

- Inventory quantities must reflect real-world stock at all times.
- Every stock movement must be traceable to a business event (receipt, issue, transfer, production, invoice).
- Towel inventory is never manually edited; see [Section 10 — Towel Stock](#10-towel-stock).
- Cone inventory supports validation with manual override when stock checks fail; see [Section 7 — Cone](#7-cone).
- Warp colors and cone colors are sourced independently from Color Master; see [Section 4 — Color Master](#4-color-master).

### 5.2 Inventory Receipt

- Warp and cone may be recorded when received into the business.
- Receipts must capture sufficient attributes to identify and track each material (see Warp and Cone sections).
- Receipt increases available stock for the respective material type.

### 5.3 Inventory Issue

- Warp is issued or assigned to workers for production use.
- Cone is issued to workers; a single cone lot may be issued multiple times over its usable life.
- Issues must validate available stock before completion.
- Cone issues that fail stock validation may proceed only with explicit **manual override** by an authorized user.

### 5.4 Inventory Visibility

- Users must be able to view current stock levels for cone and towels at any time.
- Warp visibility is status-based (Active/Completed) rather than a simple quantity ledger; see [Section 6 — Warp](#6-warp).
- Cone stock is tracked by **net weight** per cone color; see [Section 7 — Cone](#7-cone).
- Historical movements must be available for audit and reporting.

---

## 6. Warp

Warp is a primary raw material used in textile production. The system supports two warp types with different identification rules.

### 6.1 Warp Types

| Type         | Warp Number | Attributes              | Status Options      |
|--------------|-------------|-------------------------|---------------------|
| Cotton Warp  | **Required**| Color, weight, length   | Active, Completed   |
| Catlook Warp | **Not used**| Color, weight, length   | Active, Completed   |

### 6.2 Warp Attributes

Every warp record must store:

- **Type:** Cotton or Catlook
- **Color** (from Warp Color Master)
- **Weight**
- **Length**
- **Status:** Active or Completed
- **Warp number:** Required for Cotton only; must be unique per cotton warp
- **Current assignment:** Worker + Machine Number (when Active and assigned)

### 6.3 Warp Status Rules

#### Active

- Warp is in use or available for assignment to a worker.
- Active warp may be transferred between workers.
- Only Active warp may be associated with ongoing production.

#### Completed

- Warp is fully consumed or no longer in production use.
- Completed warp cannot be reactivated.
- Completed warp cannot be transferred.
- Completed warp remains in the system for historical reference and reporting.

### 6.4 Warp Assignment and Transfer

- Warp assignment requires **both** a worker and a **machine number** owned by that worker.
- Warp may only be assigned to a worker who supports the corresponding warp type (Cotton, Catlook, or both).
- The selected machine must belong to the assigned worker and must be active.
- **Transfer between workers** is supported for Active warp; transfer may also change machine number.
- Each transfer must record:
  - Source worker and machine number
  - Destination worker and machine number
  - Date/time of transfer
  - User who performed the transfer
- Transfer does not change warp attributes (color, weight, length) or warp number.
- Transfer updates the current worker and machine assignment.

### 6.5 Catlook Tracking

- Catlook warp has **no warp number**.
- Catlook production and status are tracked through **Worker + Machine Number** assignment.
- A catlook warp assigned to Worker A / Machine 3 is identified operationally by that worker–machine pair, not by a warp number.
- Warp Status Report for catlook must show assigned worker and machine number instead of warp number.

### 6.6 Warp Business Rules

1. Cotton warp must have a warp number at creation; it cannot be blank or duplicated.
2. Catlook warp must not have a warp number field populated.
3. A warp must have exactly one status at any time: Active or Completed.
4. Completing a warp is a one-way operation.
5. Warp transfers apply only to Active warp.
6. A worker receiving warp must be capable of working that warp type.
7. Assignment must always include worker **and** machine number.
8. Warp color must be selected from Warp Color Master; it is independent of cone colors.

---

## 7. Cone

Cone is a supplementary raw material tracked by cone color and **net weight**. Unlike warp, cone is managed as stock that can be issued repeatedly. Cone colors are independent of warp colors.

### 7.1 Cone Attributes

| Attribute | Required | Notes |
|-----------|----------|-------|
| Color     | Yes      | From Cone Color Master; primary stock grouping key |
| Net Weight | Yes     | Usable cone weight tracked per receipt, issue, and on hand |

### 7.2 Net Cone Weight

- All cone stock quantities use **net weight** (not gross weight).
- `Net Weight On Hand` = cumulative net receipts − cumulative net issues per cone color.
- Cone receipts record gross weight, cardboard weight, and the derived net weight.
- Cone issues record net weight only.
- Reports display net weight figures.

### 7.3 Cone Receipt

- When receiving cone stock, the user enters the **Gross Weight**.
- The user selects the **Cardboard Weight** (options: 30g, 50g, or Custom).
- The system automatically calculates: `Net Weight = Gross Weight - Cardboard Weight`.
- The system stores `grossWeight`, `cardboardWeight`, and `netWeight`.
- Only the `netWeight` affects the available cone stock.

### 7.4 Cone Stock

- Cone stock is maintained per cone color with net weight balances.
- Stock increases on receipt using the net weight.
- Stock decreases on each issue to a worker.
- Full movement history must be preserved.

### 7.5 Cone Issuance

- Cone may be issued to workers **multiple times** from the same stock pool.
- Each issue must record:
  - Worker receiving the cone
  - Cone color (from Cone Color Master)
  - Net weight issued
  - Date/time
  - User who performed the issue
- Stock is reduced using net weight only.
- Cone color may differ from warp color.
- Issues are independent events; the system does not treat a cone lot as single-use.

### 7.5 Stock Validation and Manual Override

- Before an issue is saved, the system must validate that sufficient **net cone weight** exists for the requested color.
- If validation fails, the issue must be blocked by default.
- An authorized user may apply a **manual override** to proceed despite insufficient recorded stock.
- Manual overrides must be logged with:
  - Reason or note (recommended)
  - User who authorized the override
  - Timestamp
  - Quantity that exceeded available stock

### 7.6 Cone Business Rules

1. Cone is always tracked by cone color and net weight.
2. Cone color is independent of warp color; selections come from Cone Color Master only.
3. The same cone stock may be issued multiple times through separate issue transactions.
4. Stock validation is mandatory on every issue unless manual override is applied.
5. Manual override is an explicit user action, not automatic.
6. All cone movements must appear in the Cone Stock Report with net weight values.

---

## 8. Workers

Workers are production staff who operate machines and return finished towels.

### 8.1 Worker Attributes

| Attribute        | Required | Notes                                      |
|------------------|----------|--------------------------------------------|
| Name             | Yes      | Unique identifier for the worker           |
| Warp capability  | Yes      | Cotton, Catlook, or Both                   |
| Current per-towel rate | Yes | Latest rate; historical rates in Worker Rate History |
| Active status    | Yes      | Inactive workers cannot receive new work   |

### 8.2 Machine Ownership

- Workers **own machines**; each machine is stored as an **individual record**.
- A worker may have one or more machines; each machine has a unique **machine number** within that worker.
- Machine numbers are used for warp assignment, catlook tracking, and production entry.
- Machines may be activated or deactivated; deactivated machines cannot receive new warp or production.
- Machine details appear on the Worker Pending Report and production screens.

### 8.3 Warp Capability

Each worker is configured to support one of:

- **Cotton only** — may receive cotton warp only
- **Catlook only** — may receive catlook warp only
- **Both** — may receive either warp type

The system must enforce capability when assigning or transferring warp.

### 8.4 Worker Assignment Rules

- Warp may only be assigned to workers with matching capability **and** a valid machine number.
- Cone may be issued to any active worker regardless of warp capability.
- Production entries are keyed by machine number; worker is derived from the machine.

### 8.5 Worker Rate History

- Worker pay rates change over time; the system maintains a full **Worker Rate History**.
- Each rate change records: worker, per-towel rate, effective from date, effective to date (null if current).
- Production entries snapshot the applicable rate at time of recording.
- Earnings on production use the rate effective on the production date.
- Rate history is auditable and visible on the Worker Detail screen.

### 8.6 Worker Business Rules

1. A worker must have at least one active machine recorded.
2. Machines are individual records, not a simple list of names on the worker profile.
3. Warp type capability cannot be bypassed during assignment or transfer.
4. Worker records required for production, payments, and pending reports must not be hard-deleted; deactivation is preferred.
5. Workers are paid per towel produced; see [Section 13 — Worker Payments](#13-worker-payments).
6. Rate changes append to Worker Rate History; they do not alter historical production earnings.

---

## 9. Production

Production is the process by which workers return finished towels. It is the **only** source of towel stock increase.

### 9.1 Production Entry

A production record must capture:

| Field | Required | Notes |
|-------|----------|-------|
| Machine Number | Yes | Select from active machines; identifies worker |
| Type | Yes | `cotton` or `catlook` |
| Color | Yes | From Warp Color Master (towel/warp color context) |
| Quantity | Yes | Positive whole number of towels returned |
| Production Date | Yes | Date towels were returned |
| Worker | Derived | Resolved from selected machine number |
| Per-towel rate | Snapshot | From Worker Rate History effective on production date |
| User | Yes | User who recorded the entry |

### 9.2 Production Effects

When a production entry is saved, the system must **automatically**:

1. **Increase towel stock** for the matching type + color by the returned quantity
2. **Increase worker earnings** by the applicable per-towel rate × quantity

No manual confirmation step should be required for these updates once production is recorded.

### 9.3 Production Validation

- Quantity must be a positive whole number (towels).
- Machine must be active and belong to an active worker.
- Type must match worker warp capability.
- For catlook production, tracking is through machine number and worker (no warp number).
- Production cannot be recorded for inactive workers or inactive machines.

### 9.4 Production Corrections

- If a production entry is edited or voided, towel stock and worker earnings must be recalculated to reflect the correction.
- Corrections must maintain a full audit trail of original and revised values.

### 9.5 Production Business Rules

1. Every production entry requires machine number, type, color, and quantity.
2. Towel stock increases **only** through production entries, tracked by type + color.
3. Worker earnings increase **only** through production entries (per-towel model).
4. Production and stock/earnings updates occur in a single atomic business transaction.
5. Production history must be retained for reporting and dispute resolution.
6. Catlook production is tracked via worker + machine number; cotton may additionally reference assigned warp.

---

## 10. Towel Stock

Towel stock represents finished goods inventory. It is fully system-managed with strict movement rules.

### 10.1 Stock Principles

| Rule | Description |
|------|-------------|
| No manual updates | Users cannot directly add, remove, or adjust towel stock |
| Stock in | Towel stock increases **only** from production |
| Stock out | Towel stock decreases **only** from invoices (billing) |

### 10.2 Stock Increase (Production)

- Each production entry increases available towel stock for the recorded **type + color** by the returned quantity.
- Stock must be available immediately after production is saved.

### 10.3 Stock Decrease (Billing)

- Each invoice line that bills towels reduces towel stock for the matching **type + color** by the invoiced quantity.
- Stock reduction occurs automatically when the invoice is saved.
- If an invoice is edited, stock must be adjusted to match the revised quantities (net effect of changes).
- If an invoice is voided or cancelled, previously deducted stock must be restored.

### 10.4 Stock Validation on Invoice

- The system must validate that sufficient towel stock exists before an invoice is finalized.
- Invoicing quantity greater than available stock must be blocked or require explicit handling per business policy (default: block).

### 10.5 Towel Stock Business Rules

1. Manual towel stock adjustment is **never** permitted.
2. Production is the sole stock-in mechanism.
3. Invoicing is the sole stock-out mechanism.
4. Stock levels per type + color must always equal: total production − total invoiced quantities (adjusted for edits/voids).
5. Towel stock must be visible in the Towel Stock Report at all times, broken down by type and color.

---

## 11. Customer Rate History

Customer billing rates vary by customer, type, and color over time. The system maintains **Customer Rate History**.

### 11.1 Rate History Attributes

| Attribute | Required | Notes |
|-----------|----------|-------|
| Customer  | Yes      | Reference to customer |
| Type      | Yes      | `cotton` or `catlook` |
| Color     | Yes      | From Warp Color Master |
| Rate      | Yes      | Per-towel billing rate |
| Effective from | Yes | Start date of rate |
| Effective to   | No  | End date; null if current rate |

### 11.2 Customer Rate History Rules

1. Invoice line rates default from Customer Rate History matching customer + type + color on invoice date.
2. Users may override rate on individual invoice lines; overridden values are stored on the invoice.
3. Rate changes append history; they do not alter finalized invoice line rates.
4. Customer Detail screen shows current and historical rates.

---

## 12. Billing

Billing covers customer invoices for towel sales. Invoices drive towel stock reduction and customer payment tracking.

### 12.1 Invoice Attributes

An invoice must support at minimum:

- Customer reference
- Invoice date
- Line items: **type**, **color**, quantity, rate, amount (color stored on every line internally)
- Subtotal, taxes (if applicable), and total amount
- Payment status (unpaid, partially paid, fully paid)
- Saved data sufficient to regenerate a PDF at any time

### 12.2 Invoice Line Item Rules

- Each line item stores `type`, `color`, `quantity`, `rate`, and `amount` independently.
- Color is always persisted on the invoice line even if the PDF groups lines for display.
- Rate defaults from Customer Rate History; may be manually overridden per line.

### 12.3 Invoice Creation

- Creating an invoice must automatically **reduce towel stock** by the invoiced quantities.
- Invoice totals must be calculated from line items.
- Invoice number or unique identifier must be assigned.

### 12.4 Invoice Editing

- Invoices **may be edited** after creation.
- Editing an invoice must:
  - Recalculate totals
  - Adjust towel stock to reflect quantity changes (restore old quantities, deduct new quantities)
  - Preserve payment records already applied
  - Recalculate outstanding balance
- Edit history should be auditable.

### 12.5 Invoice PDF

- A PDF may be **generated at any time** from saved invoice data.
- PDF generation does not require re-entry of data.
- Regenerated PDF must reflect the current saved state of the invoice (including edits).
- **PDF display grouping:** Line items are stored with full type + color detail internally. When generating the PDF, lines with the same **type** and identical **rate** are **grouped together** for display (quantities and amounts summed). Color detail is preserved in stored data but collapsed in the PDF when grouping applies.
- Lines with the same type but different rates appear as separate PDF rows.
- Lines with the same type and rate but different colors are merged into one PDF row with combined quantity and amount.

### 12.6 Invoice and Payment Relationship

- An invoice may have zero, one, or multiple payments applied.
- Outstanding balance = invoice total − sum of applied payments.
- Payment details are covered in [Section 13 — Customer Payments](#13-customer-payments).

### 12.7 Billing Business Rules

1. Every finalized invoice reduces towel stock automatically by type + color per line.
2. Invoices are editable; stock and balances must stay consistent after edits.
3. PDF output is always available from persisted invoice data.
4. PDF groups lines by type when rates are identical; internal storage always retains color per line.
5. An invoice cannot be deleted in a way that leaves stock or payments inconsistent; void/cancel with stock restoration is required.
6. Billing data must appear in the Bill Report.

---

## 13. Customer Payments

Customer payments record money received against invoices.

### 13.1 Payment Types

| Type    | Description                                      |
|---------|--------------------------------------------------|
| Full    | Payment covers the entire invoice outstanding amount |
| Partial | Payment covers less than the full outstanding amount |

Both types are fully supported.

### 13.2 Payment Entry

A payment record must capture:

- Customer / invoice reference
- Payment amount
- Payment date
- Payment method (if applicable)
- User who recorded the payment

### 11.3 Outstanding Balance

- Outstanding balance is **calculated automatically** by the system.
- Formula: `Outstanding = Invoice Total − Sum of Applied Payments`
- Outstanding must update immediately when a payment is recorded, edited, or removed.
- An invoice is **fully paid** when outstanding balance reaches zero.
- An invoice is **partially paid** when outstanding is greater than zero but less than the invoice total.

### 13.4 Payment Application Rules

- Payments must be linked to one or more invoices.
- Overpayment handling (credit balance) should be defined at implementation; default: block payment exceeding outstanding unless user confirms credit.
- Payment edits must recalculate outstanding balance.

### 13.5 Customer Payment Business Rules

1. Full and partial payments are both supported.
2. Outstanding balance is never manually set; it is always derived.
3. Payment history must be retained per invoice and per customer.
4. Payment status on invoices must reflect current outstanding balance.

---

## 14. Worker Payments

Worker payments track amounts owed to workers based on production. This is distinct from customer payments.

### 14.1 Payment Model

- Workers are paid **per towel produced**.
- Each production entry adds to the worker's accrued earnings: `Earnings += Quantity × Per-Towel Rate`
- The per-towel rate is resolved from **Worker Rate History** effective on the production date and snapshotted on the production entry.

### 14.2 No Advance Payments

- **Advance payments are not supported.**
- Workers cannot receive payment recorded against future or expected production.
- All worker payment liability must originate from recorded production only.

### 14.3 Earnings Tracking

- The system must maintain a running total of earnings per worker based on production.
- Earnings increase automatically when production is recorded; see [Section 8 — Production](#8-production).
- Earnings decrease when a worker payment (payout/settlement) is recorded against accrued earnings.

### 14.4 Worker Payout

- When the business pays a worker, a payout record must be created.
- Payout reduces the worker's outstanding (pending) earnings balance.
- Payout cannot exceed accrued unpaid earnings unless business policy explicitly allows adjustments (default: block overpayment).

### 14.5 Worker Payment Business Rules

1. Earnings accrue only from production — one towel produced equals one unit of pay.
2. No advance payment workflow exists in the system.
3. Production entry automatically updates worker earnings; no separate manual earnings entry.
4. Worker pending (unpaid) balance must be visible in the Worker Pending Report.
5. Corrections to production must correct worker earnings accordingly.

---

## 15. Reports

The system must provide the following standard reports. All reports must support filtering by date range where applicable and reflect real-time data from underlying transactions.

### 15.1 Worker Pending Report

**Purpose:** Show amounts owed to workers based on production not yet paid out.

| Data Element           | Description                                |
|------------------------|--------------------------------------------|
| Worker name            | Worker identifier                          |
| Machine(s)             | Individual machine numbers owned by the worker |
| Towels produced        | Total towels recorded in the period        |
| Earnings accrued       | Total per-towel earnings from production   |
| Payments made          | Total payouts to the worker                |
| Pending balance        | Accrued earnings minus payments            |

**Business rules:**

- Pending balance = accrued earnings − payouts.
- Must include only production-based earnings (no advances).
- Must support filtering by worker and date range.

### 15.2 Warp Status Report

**Purpose:** Show the current and historical state of all warp.

| Data Element    | Description                                      |
|-----------------|--------------------------------------------------|
| Warp type       | Cotton or Catlook                                |
| Warp number     | Shown for cotton only                            |
| Color           | Warp color                                       |
| Weight          | Warp weight                                      |
| Length          | Warp length                                      |
| Status          | Active or Completed                              |
| Assigned worker | Current worker (Active warp)                     |
| Assigned machine | Machine number (Active warp)                  |
| Transfer history| Transfers between worker + machine pairs         |

**Business rules:**

- Active and Completed warp must both be reportable.
- Cotton warp must display warp number; catlook must not.
- Catlook rows must show worker + machine number as primary tracking identifier.
- Report must reflect latest assignment after transfers.

### 15.3 Cone Stock Report

**Purpose:** Show current cone inventory and movement summary.

| Data Element      | Description                              |
|-------------------|------------------------------------------|
| Color             | Cone color (from Cone Color Master)      |
| Net weight on hand | Current available net stock by color  |
| Total received    | Cumulative net receipts                  |
| Total issued      | Cumulative net issues to workers         |
| Override count    | Issues that used manual stock override   |

**Business rules:**

- Stock must reconcile: received − issued = on hand (per color/weight tracking rules).
- Override events must be identifiable in the report or a related detail view.

### 15.4 Towel Stock Report

**Purpose:** Show finished towel inventory derived from production and invoices.

| Data Element        | Description                              |
|---------------------|------------------------------------------|
| Type                | Cotton or Catlook                        |
| Color               | Towel color                              |
| Total produced      | Cumulative production quantity           |
| Total invoiced      | Cumulative quantity billed               |
| Current stock       | Produced − invoiced (adjusted for edits) |

**Business rules:**

- Stock figures must match system-enforced rules: no manual adjustments.
- Report must reconcile with production and billing records.

### 15.5 Bill Report

**Purpose:** Show invoice and billing activity.

| Data Element       | Description                               |
|--------------------|-------------------------------------------|
| Invoice number     | Unique invoice identifier                 |
| Customer           | Billed customer                           |
| Invoice date       | Date of invoice                           |
| Total amount       | Invoice total                             |
| Amount paid        | Sum of customer payments                  |
| Outstanding        | Auto-calculated balance                   |
| Payment status     | Unpaid, partial, or fully paid            |

**Business rules:**

- Outstanding must match Customer Payments rules.
- Report must include edited invoices in their current state.
- Must support filtering by customer, date range, and payment status.

---

## 16. Cross-Module Business Rules

The following rules apply across multiple modules and must be enforced consistently.

| # | Rule |
|---|------|
| 1 | Towel stock is system-managed: production increases, invoices decrease, manual edits are forbidden. |
| 2 | Cotton warp requires a unique warp number; catlook warp has no warp number. |
| 3 | Warp assignment requires worker **and** machine number; catlook is tracked via worker + machine. |
| 4 | Warp colors and cone colors are independent; each comes from its own Color Master type. |
| 5 | Active warp may be transferred between capable workers (and machines); completed warp may not. |
| 6 | Cone uses net weight; may be issued multiple times; stock validation with manual override on failure. |
| 7 | Production requires machine number + type + color + quantity; updates stock and earnings atomically. |
| 8 | Worker and customer rates are versioned in rate history; transactions snapshot applicable rates. |
| 9 | Worker pay is per towel with no advance payments. |
| 10 | Invoices store color per line; PDF groups by type when rates are identical. |
| 11 | Invoices reduce towel stock automatically and remain editable with consistent stock and balance updates. |
| 12 | Customer outstanding balance is always auto-calculated from payments. |
| 13 | Father and Mother both have full access to all functions. |

---

## 17. Process Flows

### 17.1 Production-to-Stock Flow

```
Worker returns towels on a machine
    → Production entry recorded (machine + type + color + quantity)
        → Towel stock increased for type + color
        → Worker earnings increased at historical rate
```

### 17.2 Billing-to-Stock Flow

```
Invoice created or edited (lines store type + color internally)
    → Towel stock decreased per type + color (or adjusted)
    → Customer outstanding balance updated
    → PDF generated with type grouping when rates match
```

### 17.3 Customer Payment Flow

```
Payment recorded (full or partial)
    → Applied to invoice(s)
    → Outstanding balance recalculated automatically
    → Invoice payment status updated
```

### 17.4 Worker Payment Flow

```
Production recorded
    → Worker earnings accrued (per towel)
        → Payout recorded
            → Worker pending balance reduced
```

### 17.5 Warp Transfer Flow

```
Active warp assigned to Worker A / Machine 1
    → Transfer initiated to Worker B / Machine 2
        → Capability and machine ownership validated
        → Assignment updated to Worker B / Machine 2
        → Transfer logged
```

### 17.6 Catlook Tracking Flow

```
Catlook warp created (no warp number)
    → Assigned to Worker + Machine Number
        → Production recorded against same machine + type catlook
        → Status visible by worker + machine in Warp Status Report
```

---

## 18. Glossary

| Term        | Definition |
|-------------|------------|
| Color Master | Dynamic list of valid colors; warp and cone types are independent |
| Warp Color  | Color from Warp Color Master used on warp and production |
| Cone Color  | Color from Cone Color Master used on cone stock; independent of warp color |
| Machine Number | Unique identifier for a worker's machine; used in warp assignment and production |
| Warp        | Raw yarn material (cotton or catlook) used on looms; tracked by attributes and status |
| Cone        | Supplementary raw material tracked by cone color and net weight; issuable multiple times |
| Net Cone Weight | Usable cone weight after deductions; sole weight measure for cone stock |
| Production  | Towel return recorded by machine number + type + color + quantity; sole source of towel stock |
| Towel Stock | Finished goods inventory by type + color; system-managed, never manually adjusted |
| Worker Rate History | Time-versioned per-towel pay rates for each worker |
| Customer Rate History | Time-versioned billing rates per customer, type, and color |
| Invoice     | Customer bill for towels; stores color per line; sole mechanism for towel stock reduction |
| PDF Grouping | PDF display rule merging lines of same type and rate; color stored but collapsed in PDF |
| Outstanding | Remaining amount due on an invoice after payments |
| Pending     | Unpaid worker earnings accrued from production |
| Manual Override | Authorized bypass of cone stock validation on issue |
| Active (Warp) | Warp currently in use or assignable to worker + machine |
| Completed (Warp) | Warp fully used; no further assignment or transfer |

---

## 19. Document References

- [cursor-context.md](../cursor-context.md) — condensed project context for development sessions
- [database-design.md](./database-design.md) — MongoDB collection schema
- [screen-flow.md](./screen-flow.md) — screen and navigation design

---

*Version: 1.1*  
*Last updated: June 2026*
