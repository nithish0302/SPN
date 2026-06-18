# SPN TEX ERP — Project Understanding Report & Implementation Roadmap

**Prepared by:** Senior Software Architect Review  
**Date:** June 2026  
**Codebase:** `d:\spn-text-erp`  
**Status:** Active development — backend partial, frontend untouched

---

## Part A — Project Understanding

### A.1 Business Summary

SPN TEX is a **textile/towel manufacturing business** run by two owners (Father and Mother, both with full system access). The ERP manages:

- Raw material intake: warp (cotton/catlook) and cone stock
- Production: workers return towels per machine, earning per-towel pay
- Finished goods stock: entirely system-managed, no manual edits
- Customer billing: invoices reduce stock, support full/partial payments
- Worker payouts: from accrued earnings only, no advances
- Reports: 5 standard reports covering workers, warp, cone, stock, and billing

### A.2 Architecture Overview

| Layer | Technology | Status |
|-------|-----------|--------|
| Backend runtime | Node.js + Express v5 | ✅ Running |
| Database | MongoDB via Mongoose v9 | ✅ Connected |
| Auth | JWT + bcryptjs (installed, not wired) | ⚠️ Not implemented |
| Auth guard | `x-user-id` header (temporary) | ⚠️ Insecure stub |
| Frontend | React + Vite | ❌ Stock Vite scaffold only |
| Frontend state | Not yet determined | ❌ Not started |
| PDF generation | Not installed | ❌ Not started |

**Backend pattern:** Routes → Controller → Service → Model (clean 4-layer separation)

**Transaction usage:** MongoDB sessions used in `worker.service.js` and `customer.service.js` for multi-collection writes. ✅

**Validation pattern:** Custom validator objects returning `{ valid, value/errors }` — consistent across all implemented modules. ✅

---

## Part B — Implemented Modules

### B.1 Backend — Fully Implemented Modules

#### 1. Settings (`/api/settings`)
- **Routes:** GET (active settings), POST (create/upsert), PATCH (update)
- **Model:** `Setting.js` — company name, address, phone, GST, bank details, logo, isActive
- **Service:** `setting.service.js` — singleton-pattern enforcement
- **Validator:** `setting.validator.js`

#### 2. Colors (`/api/colors`)
- **Routes:** GET list, GET by ID, POST create, PATCH update, PATCH status toggle
- **Model:** `Color.js` — name, colorType (`warp`|`cone`), isActive
- **Unique index:** `{ name, colorType }` — same name can exist for both types
- **Service:** `color.service.js`
- **Validator:** `color.validator.js`

#### 3. Towel Types (`/api/towel-types`)
- **Routes:** GET list, GET by ID, POST create, PATCH update, PATCH status toggle
- **Model:** `TowelType.js` — name, requiresWarpNumber, isActive
- **Note:** The system is towel-type-aware, NOT hardcoded to cotton/catlook. Dynamic, extensible.
- **Utility:** `towelTypeRules.js` — resolves `requiresWarpNumber` and `requiresBeamNumber` by type name

#### 4. Workers (`/api/workers`)
- **Routes:** GET list (with filters), GET by ID, POST create, PATCH update, PATCH status
- **Sub-routes:** GET/POST machines, PATCH machine, GET/POST rates
- **Model:** `Worker.js` — name, `capableTowelTypeIds[]` (ObjectId array), isActive, notes
- **Sub-models:** `Machine.js` (workerId, machineNumber, label, isActive), `WorkerRate.js` (workerId, perTowelRate, effectiveFrom, effectiveTo)
- **Service:** Includes `getPendingBalance()` aggregate, `getCurrentRate()`, `enrichWorker()` helper
- **Transactions:** Worker + initial rate created atomically; rate changes use session
- **Validator:** `worker.validator.js` — full validation including ObjectId arrays

#### 5. Customers (`/api/customers`)
- **Routes:** GET list, GET by ID, POST create, PATCH update, PATCH status, GET/POST rates
- **Model:** `Customer.js` — name, phone, address, gstNumber, isActive, notes
- **Sub-model:** `CustomerRate.js` — customerId, towelTypeId, towelTypeName, colorId, colorName, rate, effectiveFrom, effectiveTo
- **Service:** Includes `getInvoiceFinancials()` aggregate, `enrichCustomer()`, rate history management with session

#### 6. Warp (`/api/warps`)
- **Routes:** GET list (with filters), GET by ID, POST create, POST assign, POST transfer, POST complete
- **Model:** `Warp.js` — towelTypeId, warpNumber (conditional), beamNumber (conditional), colorId, weight, length, status, assignedWorkerId, assignedMachineId, assignedMachineNumber, assignedAt, completedAt, assignmentHistory[], transferHistory[]
- **Key behaviors:**
  - `beamNumber` field exists (not in original business-rules.md — **important divergence**, see Part E)
  - Machine availability enforced before assignment (one active warp per machine)
  - Worker capability validated against towel type
  - `assignmentHistory[]` tracks all assignment events (unique to this implementation)
  - `transferHistory[]` tracks from/to worker+machine per transfer

### B.2 Backend — Models Implemented but No Routes Yet

The following models are **fully defined** in code but have **no routes, controllers, or services**:

| Model | File | Status |
|-------|------|--------|
| `ConeStock` | `ConeStock.js` | Model complete, no API |
| `ProductionEntry` | `ProductionEntry.js` | Model complete, no API |
| `TowelStock` | `TowelStock.js` | Model complete, no API |
| `Invoice` | `Invoice.js` | Model complete, no API |
| `CustomerPayment` | `CustomerPayment.js` | Model complete, no API |
| `WorkerPayment` | `WorkerPayment.js` | Model complete, no API |
| `User` | `User.js` | Model complete, no auth routes |

### B.3 Frontend Status

**Frontend is essentially a blank Vite+React scaffold.** `App.jsx` is the stock Vite demo page (counter, React/Vite logos). No application screens, routing, components, or API integration exist.

---

## Part C — Missing Modules

### C.1 Backend — Missing Routes/Services

| Module | Collections | Priority |
|--------|-------------|----------|
| Cone Stock (receipt + issue) | `coneStocks` | Phase 1 |
| Production Entry (create, void, edit) | `productionEntries`, `towelStocks` | Phase 2 |
| Towel Stock (read-only view) | `towelStocks` | Phase 3 |
| Invoice (create, edit, void, PDF) | `invoices`, `towelStocks` | Phase 4 |
| Customer Payments | `customerPayments`, `invoices` | Phase 5 |
| Worker Payments | `workerPayments` | Phase 6 |
| Dashboard data API | aggregates across all | Phase 7 |
| Reports (5 reports) | all collections | Phase 8 |
| Authentication (login, JWT) | `users` | Phase 9 |

### C.2 Frontend — Everything Missing

All 46 screens defined in `screen-flow.md` are unbuilt:

- Login, Dashboard
- Color Master (list, add, edit)
- Workers (list, detail, add, edit, machines, rate history)
- Customers (list, detail, add, edit, rate history)
- Warp (list, detail, add, transfer)
- Cone (overview, receipt, issue, detail)
- Production (list, detail, record)
- Towel Stock (overview, movements)
- Billing (list, create, detail, edit)
- Payments (hub, customer list/create/detail, worker list/create/detail)
- Reports (hub + 5 report screens)

---

## Part D — Identified Risks

### D.1 Critical Risks

| # | Risk | Severity | Description |
|---|------|----------|-------------|
| 1 | **No authentication** | 🔴 Critical | Auth uses `x-user-id` header — any request can impersonate any user. JWT is installed but unwired. All write operations are unprotected. |
| 2 | **Frontend completely unstarted** | 🔴 Critical | 46 screens need to be built from scratch. No routing, no state management, no component library chosen. |
| 3 | **No MongoDB transactions on production/invoice** | 🔴 Critical | `ProductionEntry` saves must atomically update `TowelStock`. `Invoice` saves must atomically update `TowelStock`. These services don't exist yet; they MUST use MongoDB transactions when built. |
| 4 | **No cone API exists** | 🔴 Critical | Cone stock is a core daily operation (issue cone to workers). No routes, no service, no controller exists. |

### D.2 High Risks

| # | Risk | Severity | Description |
|---|------|----------|-------------|
| 5 | **`beamNumber` not in business docs** | 🟠 High | The `Warp` model and `warp.service.js` require `beamNumber` for cotton warp, but `business-rules.md` only mentions `warpNumber`. This is an undocumented business requirement — must be clarified. |
| 6 | **No warp edit route** | 🟠 High | `warp.routes.js` has no PATCH/PUT for warp attributes (color, weight, length, notes). Screen flow spec shows edit is allowed on active warp. |
| 7 | **No warp listing update endpoint** | 🟠 High | The Warp List UI requires filters by `type` (cotton/catlook), but the `warp.service.js` filter uses `towelTypeId` — frontend will need to resolve towelTypeId from name before filtering. |
| 8 | **TowelStock uses towelTypeId, not type string** | 🟠 High | `TowelStock.js` uses `towelTypeRefFields` (ObjectId-based), meaning `stockKey` is `{towelTypeId}:{colorId}` not `cotton:{colorId}`. The database-design.md specifies `{type}:{colorId}` as the composite key. Minor mismatch. |
| 9 | **growthPath for movements in ConeStock** | 🟠 High | `coneStocks.movements[]` is an embedded array. If a color has very high transaction volume, this document will grow unboundedly. Consider a movement ledger collection for high-volume colors. |
| 10 | **CustomerRate allows null colorId** | 🟠 High | `CustomerRate.js` has `colorId: { default: null }`. Business rules say rates are per type + color. Null colorId creates a "wildcard rate" scenario that needs clarification — intentional or bug? |

### D.3 Medium Risks

| # | Risk | Severity | Description |
|---|------|----------|-------------|
| 11 | **No invoice number auto-generation** | 🟡 Medium | Invoice model has `invoiceNumber` as a required unique string. No service to auto-generate sequential numbers exists. |
| 12 | **No PDF library installed** | 🟡 Medium | PDF generation is a business requirement. No PDF library (pdfkit, puppeteer, etc.) is in `package.json`. |
| 13 | **No seed data / initial users** | 🟡 Medium | The system requires Father+Mother user accounts. No seed script exists. Without seeding, `createdBy` required fields will fail on all writes. |
| 14 | **requireUser middleware is incomplete auth** | 🟡 Medium | `requireUser` reads `x-user-id` from header and looks up user by ID — no token validation, no expiry, no signature. It is an audit stub, not real authentication. |
| 15 | **No index on `productionEntries.rows.type/color`** | 🟡 Medium | The current index is `{ "rows.towelTypeId": 1, "rows.colorId": 1 }` — querying by `type` string won't use this index. |
| 16 | **Frontend state management undefined** | 🟡 Medium | No decision made on React state management (Redux, Zustand, React Query, etc.). This must be decided before frontend work begins. |

### D.4 Low Risks

| # | Risk | Severity | Description |
|---|------|----------|-------------|
| 17 | **No API versioning** | 🟢 Low | All routes are under `/api/` with no version prefix. Adding `/api/v1/` now is cleaner than doing it post-launch. |
| 18 | **Express v5 alpha** | 🟢 Low | `express@^5.2.1` is used. Express v5 is generally stable but has some breaking changes vs v4. Monitor for issues. |
| 19 | **No rate limiting or request throttling** | 🟢 Low | No protection against brute-force on routes. Acceptable for internal ERP but should be addressed before production. |

---

## Part E — Business Rule Mismatches

### E.1 `beamNumber` — Undocumented Requirement

**Finding:** The `Warp.js` model and `warp.service.js` require a `beamNumber` field for cotton warp, in addition to `warpNumber`.

**Business docs say:** Cotton warp requires `warpNumber` only.  
**Code enforces:** Both `warpNumber` AND `beamNumber` are required for cotton.

**Resolution needed:** Confirm with business owners if beam number is a real operational requirement. If yes, update `business-rules.md` and `database-design.md`. If no, remove `beamNumber` from the model.

### E.2 Worker Model — `capableTowelTypeIds` vs `warpCapability`

**Finding:** `business-rules.md` Section 8.1 defines `warpCapability` as a string enum (`cotton`, `catlook`, `both`). The code uses `capableTowelTypeIds: [ObjectId]` — an array of references to the `towelTypes` collection.

**Assessment:** The code implementation is **architecturally superior** — it is dynamic (supports future towel types) and avoids hardcoded enum values. However:
- The validator and UI will need to handle multi-selection of TowelTypes rather than a simple 3-option radio button.
- The Worker List filter is by `towelTypeId`, not by the enum string `warpCapability`.
- The screen flow shows `warpCapability` as a radio button — the frontend must adapt to the ObjectId-based model.

**Resolution:** Accept the code approach (it's better). Update `business-rules.md` to reflect the `capableTowelTypeIds` array model instead of the enum string.

### E.3 CustomerRate — `colorId` is Optional (Nullable)

**Finding:** `CustomerRate.js` allows `colorId: null`. `business-rules.md` Section 11.1 states color is required.

**Possible intent:** A null colorId might mean "rate applies to all colors of this type" (a catch-all rate). This is not documented.

**Resolution:** Clarify intent. If null is intentional as a fallback rate, document it. If not, add validation to require colorId on customer rates.

### E.4 `TowelStock.stockKey` Format

**Finding:** `database-design.md` defines `stockKey` as `{type}:{colorId}` (e.g., `cotton:64a1...`). But `TowelStock.js` uses `towelTypeRefFields` which stores `towelTypeId` as an ObjectId, so the key would actually need to be `{towelTypeId}:{colorId}`.

**Assessment:** Minor mismatch between documentation and implementation design. The composite unique index `{ towelTypeId: 1, colorId: 1 }` is correct. The `stockKey` string format just needs to be standardized in the service layer when it's built.

### E.5 `assignmentHistory[]` — Undocumented Field

**Finding:** `Warp.js` has `assignmentHistory[]` (records each assignment and transfer action with action type `assigned`|`transferred`). `database-design.md` only defines `transferHistory[]`.

**Assessment:** `assignmentHistory` is an enhancement beyond the spec — it provides a more granular audit trail. Not a problem, but should be documented.

### E.6 Cone Receipt — No `grossWeight`/`cardboardWeight` in Screen Flow

**Finding:** `screen-flow.md` Section 10.2 says the Cone Receipt form only has "Net Weight" as input. But `ConeStock.js` stores `grossWeight` and `cardboardWeight` for receipts.

**Assessment:** The business rules explicitly say cardboard weight must be deducted and standard weights (30g, 50g, custom) are supported. The model is correct. The screen flow is **incomplete** — the receipt form must include gross weight and cardboard weight fields.

---

## Part F — Architecture Verification

### F.1 Structural Assessment

| Aspect | Rating | Notes |
|--------|--------|-------|
| Separation of concerns | ✅ Excellent | Routes → Controllers → Services → Models is clean and consistent |
| Error handling | ✅ Good | `AppError` + `asyncHandler` + `errorHandler` middleware |
| Validation | ✅ Good | Custom validator functions, consistent pattern |
| Audit trail | ✅ Good | `createdBy`/`updatedBy` on all write operations via `requireUser` |
| MongoDB transactions | ✅ Used correctly | Mongo sessions used where multi-collection writes occur |
| Model pre-validate hooks | ✅ Used | Business rules enforced at schema level (not just service) |
| Index design | ✅ Good | Composite and partial indexes correctly defined |
| Soft deletes | ✅ Correct | `isActive` pattern on workers, customers, machines |
| Denormalization | ✅ Correct | Name/rate snapshots on transactions (colorName, workerName, etc.) |

### F.2 Pattern Consistency

All implemented modules follow the same pattern — **any future developer can orient quickly**. The pattern is:

```
routes/foo.routes.js
  → controllers/foo.controller.js
  → services/foo.service.js
  → models/Foo.js (+ validators/foo.validator.js)
```

### F.3 What's Missing from the Architecture

| Missing | Impact |
|---------|--------|
| Auth middleware (JWT) | All mutations are unprotected |
| Service layer for ConeStock, Production, Invoice, Payments | Core business logic doesn't exist yet |
| Transaction boundaries for Production → TowelStock | Critical — must be atomic |
| Transaction boundaries for Invoice → TowelStock | Critical — must be atomic |
| PDF generation service | Required for billing |
| Database seed script | Required before any testing |

---

## Part G — Implementation Roadmap

---

### Phase 0 — Stabilization Audit

**Purpose:** Fix existing gaps and security holes before building new features. Make the backend production-safe for the implemented modules.

**Work Items:**

1. **Resolve `beamNumber` ambiguity** — confirm with business owners
2. **Create database seed script** — create Father + Mother user accounts with hashed passwords
3. **Fix missing warp PATCH route** — add edit endpoint for warp attributes (color, weight, length, notes)
4. **Clarify `CustomerRate.colorId` null behavior** — decide and document
5. **Update documentation** — sync `business-rules.md` and `database-design.md` with actual code divergences
6. **Verify MongoDB transactions** — confirm replica set or MongoDB Atlas (transactions require replica set)
7. **Add `beamNumber` to docs or remove from code**

**Dependencies:** None — this is the entry point  
**Risk:** If transactions aren't tested with a replica set, all session-based code will silently fail

---

### Phase 1 — Cone Stock Management

**Purpose:** Enable recording of cone receipts and issues to workers, with stock validation and manual override.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/cone-stocks` | List all cone stock records with on-hand weight |
| GET | `/api/cone-stocks/:colorId` | Single cone stock detail + movement history |
| POST | `/api/cone-stocks/:colorId/receipt` | Record cone receipt (grossWeight, cardboardWeight → auto netWeight) |
| POST | `/api/cone-stocks/:colorId/issue` | Issue cone to worker (with stock validation + override support) |

**Collections:**
- `coneStocks` — upsert one document per cone color

**Business Rules to Enforce:**
1. Receipt: `netWeight = grossWeight − cardboardWeight` (validated at model + service level)
2. Receipt: Support standard cardboard weights: 30g, 50g, custom (UI concern; API accepts any number)
3. Issue: Validate `netWeightOnHand >= requestedNetWeight` before allowing issue
4. Issue with override: Require explicit `override.used = true`, record `exceededBy`, `reason`, `authorizedBy`
5. Update `netWeightOnHand`, `totalNetReceived`, `totalNetIssued` on every movement
6. Append to `movements[]` array (append-only)
7. Cone color must exist in `colors` collection with `colorType: cone`

**Key Service Functions:**
- `recordReceipt(colorId, { grossWeight, cardboardWeight }, userId)`
- `issueConeTo(colorId, { workerId, netWeight, override? }, userId)`
- `getConeStock(colorId)`
- `listConeStocks()`

**Dependencies:** Colors (cone type), Workers (for issue)  
**Risk:** Unbounded `movements[]` array growth if high-frequency. Monitor document size.

---

### Phase 2 — Production Entry

**Purpose:** Record towel production per machine, automatically update towel stock and worker earnings in a single atomic transaction.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/production` | List production entries (filters: worker, date range, status) |
| GET | `/api/production/:id` | Single production entry detail |
| POST | `/api/production` | Record new production (multi-row per machine) |
| POST | `/api/production/:id/void` | Void entry — reverse stock and earnings |
| PATCH | `/api/production/:id` | Edit entry rows — adjust stock and earnings by delta |

**Collections:**
- `productionEntries` — primary record
- `towelStocks` — automatically updated (upsert by `towelTypeId + colorId`)

**Business Rules to Enforce:**
1. Machine must be active and belong to an active worker
2. Each row's `towelTypeId` must be in worker's `capableTowelTypeIds`
3. Resolve `workerRates` effective on `productionDate` → snapshot into `rows[].rateSnapshot`
4. `earningsAmount = quantity × rateSnapshot.perTowelRate` (validated at model)
5. `totalQuantity = sum of rows[].quantity`
6. `totalEarningsAmount = sum of rows[].earningsAmount`
7. On save (atomic transaction):
   - Insert `productionEntries` document
   - For each row: upsert `towelStocks` by `{towelTypeId, colorId}`, increment `quantity` and `totalProduced`, append movement
8. On void (atomic transaction): decrement `towelStocks`, set `productionEntries.status = voided`
9. On edit (atomic transaction): apply row-level delta to `towelStocks`, append to `editHistory[]`

**Key Service Functions:**
- `createProductionEntry({ machineId, productionDate, rows[] }, userId)` — with session
- `voidProductionEntry(id, { reason }, userId)` — with session
- `editProductionEntry(id, { rows[] }, userId)` — with session
- `resolveWorkerRate(workerId, productionDate)` — helper

**Dependencies:** Workers, Machines, WorkerRates, Colors, TowelTypes, TowelStocks  
**Risk:** This is the most complex atomic transaction in the system. Test extensively.

---

### Phase 3 — Automatic Towel Stock (Read-Only)

**Purpose:** Expose towel stock as a read-only API. Stock is managed only by production and invoices — never direct writes.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/towel-stocks` | List all towel stocks (type + color + quantity) |
| GET | `/api/towel-stocks/:id` | Single stock record with movement history |
| GET | `/api/towel-stocks/movements` | Movement history across all stocks (filterable) |

**Collections:**
- `towelStocks` — read-only from API perspective

**Business Rules to Enforce:**
1. No POST/PATCH/DELETE endpoints on towel-stocks
2. API guard: document that `quantity` can only change via productionEntries or invoices
3. `quantity = totalProduced − totalInvoiced` (reconcilable)

**Dependencies:** Phase 2 (production must populate towelStocks first)  
**Risk:** Low — this is a read layer over existing data

---

### Phase 4 — Invoice System

**Purpose:** Customer billing. Invoices reduce towel stock atomically, support editing, voiding, and PDF generation.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/invoices` | List invoices (filters: customer, status, payment status, date) |
| GET | `/api/invoices/:id` | Invoice detail with line items |
| POST | `/api/invoices` | Create invoice — reduces towel stock |
| PATCH | `/api/invoices/:id` | Edit invoice — adjusts towel stock by delta |
| POST | `/api/invoices/:id/void` | Void invoice — restores towel stock |
| GET | `/api/invoices/:id/pdf` | Generate and return PDF |
| GET | `/api/invoices/next-number` | Suggest next invoice number |

**Collections:**
- `invoices` — primary record
- `towelStocks` — decremented on finalize, restored on void/edit

**Business Rules to Enforce:**
1. Validate towel stock availability per line before finalizing (block if insufficient)
2. Rate defaults from `customerRates` (customer + towelTypeId + colorId on invoice date)
3. Rate override allowed per line (`rateOverridden = true`)
4. Customer name/address snapshotted on invoice for PDF
5. On finalize (atomic): decrement `towelStocks` per line by `type + colorId + quantity`, append movements
6. On void (atomic): restore `towelStocks`, set invoice status = voided
7. On edit (atomic): restore old stock, deduct new stock, update `editHistory[]`, recalculate outstanding
8. Invoice number must be unique and human-readable (e.g., `SPN-2026-001`)
9. PDF grouping rule: lines with same type + same rate → merged in PDF display, separate in storage

**PDF Generation:**
- Library options: `pdfkit`, `puppeteer`, `react-pdf` (server-side). Recommend `pdfkit` (lightweight, no headless browser).
- PDF must be regenerable at any time from saved invoice data
- Company details pulled from active `settings` document

**Dependencies:** Customers, CustomerRates, TowelStocks (Phase 3), Colors, TowelTypes  
**Risk:** Invoice editing with stock adjustment is complex. Stock restoration must be per-line delta, not full reversal.

---

### Phase 5 — Customer Payments

**Purpose:** Record payments against invoices, update outstanding balance and payment status automatically.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/customer-payments` | List all payments (filters: customer, date, status) |
| GET | `/api/customer-payments/:id` | Payment detail |
| POST | `/api/customer-payments` | Record payment — updates invoice outstanding |
| POST | `/api/customer-payments/:id/void` | Void payment — restores outstanding |

**Collections:**
- `customerPayments` — primary record
- `invoices` — `amountPaid`, `outstanding`, `paymentStatus` updated atomically

**Business Rules to Enforce:**
1. Payment amount must be > 0
2. Default: block `amount > invoice.outstanding` (overpayment protection)
3. `paymentType` derived: full if amount equals outstanding, partial otherwise
4. On save (atomic session):
   - Insert `customerPayments`
   - Increment `invoices.amountPaid`
   - Recalculate `invoices.outstanding = totalAmount − amountPaid`
   - Derive and update `invoices.paymentStatus`
5. On void: decrement `invoices.amountPaid`, recalculate outstanding, restore payment status
6. Customer on payment must match customer on invoice

**Dependencies:** Invoices (Phase 4), Customers  
**Risk:** Race condition if two payments submitted simultaneously for same invoice. Use MongoDB session with `findOneAndUpdate` for atomic balance updates.

---

### Phase 6 — Worker Payments

**Purpose:** Record worker payouts against accrued earnings. No advance payments allowed.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/worker-payments` | List all payouts (filters: worker, date, status) |
| GET | `/api/worker-payments/:id` | Payout detail |
| POST | `/api/worker-payments` | Record payout — validates against pending balance |
| POST | `/api/worker-payments/:id/void` | Void payout — restores pending balance |

**Collections:**
- `workerPayments` — primary record
- No direct update to other collections needed (pending balance is calculated, not stored)

**Business Rules to Enforce:**
1. Payout amount > 0
2. Payout amount ≤ pending balance (`SUM(active productionEntries.totalEarningsAmount) − SUM(active workerPayments.amount)`)
3. No advance payment: pending balance must be > 0 before payout is allowed
4. `workerName` snapshotted at payout time
5. On void: `workerPayments.status = voided` — pending balance restored automatically (no other writes needed)

**Note:** Pending balance is always recalculated from production entries and payments — it is not stored as a field anywhere. This is already implemented in `worker.service.js` (`getPendingBalance()`).

**Dependencies:** Workers, ProductionEntries (Phase 2)  
**Risk:** Low — simpler than customer payments (no invoice update needed)

---

### Phase 7 — Dashboard

**Purpose:** Provide at-a-glance operational and financial summary for daily use.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/dashboard` | Combined dashboard summary |

**Dashboard API Response:**

```json
{
  "towelStockSummary": { "totalOnHand": 0 },
  "activeWarpCount": 0,
  "workerPendingTotal": 0,
  "outstandingBillsTotal": 0,
  "recentProduction": [...last 5],
  "recentInvoices": [...last 5 with paymentStatus],
  "lowConeStock": [...colors below threshold]
}
```

**Collections Queried:**
- `towelStocks` — SUM quantity
- `warps` — COUNT status=active
- `productionEntries` + `workerPayments` — SUM pending balance
- `invoices` — SUM outstanding (non-voided, non-paid)
- `productionEntries` — last 5
- `invoices` — last 5
- `coneStocks` — filter netWeightOnHand below threshold

**Dependencies:** All previous phases  
**Risk:** Dashboard query performance. Use MongoDB `$facet` to run all aggregations in one round trip.

---

### Phase 8 — Reports

**Purpose:** Five standard reports with date range filters, exportable to PDF/Excel.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/reports/worker-pending` | Worker pending report |
| GET | `/api/reports/warp-status` | Warp status report |
| GET | `/api/reports/cone-stock` | Cone stock report |
| GET | `/api/reports/towel-stock` | Towel stock report |
| GET | `/api/reports/bills` | Bill report |

#### 8.1 Worker Pending Report
**Collections:** `workers`, `machines`, `productionEntries`, `workerPayments`  
**Aggregation:** Group by `workerId`, SUM earnings from active production, SUM payouts, calculate pending balance  
**Filters:** worker, date range  

#### 8.2 Warp Status Report
**Collections:** `warps`, `workers`, `machines`  
**Cotton rows:** show `warpNumber`  
**Catlook rows:** show worker + machine number (no warp number)  
**Filters:** type, status, worker, color  

#### 8.3 Cone Stock Report
**Collections:** `coneStocks`, `colors`  
**Data:** colorName, netWeightOnHand, totalNetReceived, totalNetIssued, override count  
**Override count:** COUNT movements where `movements.override.used = true`  

#### 8.4 Towel Stock Report
**Collections:** `towelStocks`  
**Data:** type, color, totalProduced, totalInvoiced, quantity (on hand)  
**Reconciliation:** quantity = totalProduced − totalInvoiced (always verifiable)  

#### 8.5 Bill Report
**Collections:** `invoices`, `customers`, `customerPayments`  
**Data:** invoiceNumber, customer, date, totalAmount, amountPaid, outstanding, paymentStatus  
**Filters:** customer, payment status, date range  

**Dependencies:** All previous phases  
**Risk:** Complex aggregations. Ensure proper indexes exist before running reports against production data.

---

### Phase 9 — Authentication

**Purpose:** Secure the entire application with proper JWT-based authentication. Replace the insecure `x-user-id` header stub.

**APIs to Build:**

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/login` | Verify credentials, return JWT |
| POST | `/api/auth/logout` | Invalidate token (stateless or token blacklist) |
| GET | `/api/auth/me` | Return current user from token |
| POST | `/api/auth/change-password` | Change password (requires old password) |

**Collections:**
- `users` — `username`, `passwordHash` (bcryptjs), `isActive`, `lastLoginAt`

**Changes to `requireUser` Middleware:**
- Replace `x-user-id` header lookup with JWT Bearer token verification
- Extract `userId` from verified token payload
- Maintain same `req.user` interface so all existing routes continue working

**JWT Design:**
- Sign with `JWT_SECRET` from `.env`
- Include: `{ userId, username, role }`
- Expiry: 8 hours (configurable)
- No refresh token needed for a 2-user internal ERP

**Seed Script (required):**
```
node scripts/seed-users.js
# Creates Father and Mother accounts with initial passwords
```

**Frontend impact:** Login screen redirects to dashboard on success. All API calls include `Authorization: Bearer <token>` header.

**Dependencies:** All previous phases (auth wraps everything)  
**Risk:** Rolling auth into an existing API requires testing all routes post-migration to ensure no endpoints are accidentally left unprotected or broken.

---

## Summary Table

| Phase | Module | Backend APIs | Frontend Screens | Complexity |
|-------|--------|-------------|-----------------|-----------|
| 0 | Stabilization | Fixes only | — | Low |
| 1 | Cone Stock | 4 APIs | 4 screens | Medium |
| 2 | Production Entry | 5 APIs | 3 screens | **High** |
| 3 | Towel Stock (read) | 3 APIs | 2 screens | Low |
| 4 | Invoice System | 7 APIs | 4 screens | **High** |
| 5 | Customer Payments | 4 APIs | 4 screens | Medium |
| 6 | Worker Payments | 4 APIs | 4 screens | Low |
| 7 | Dashboard | 1 API | 1 screen | Medium |
| 8 | Reports | 5 APIs | 6 screens | Medium |
| 9 | Authentication | 4 APIs | 1 screen | Medium |

**Total new backend APIs:** ~37  
**Total frontend screens remaining:** 46 (all)  
**Estimated complexity order:** Phase 2 > Phase 4 > Phase 5 > Phases 1, 8, 9 > Phases 3, 6, 7

---

## Key Architectural Decisions Needed Before Phase 1

1. **Confirm `beamNumber` requirement** with business owners
2. **Choose frontend state management library** (React Query for server state + Zustand/Context for UI state recommended)
3. **Choose PDF library** (pdfkit recommended for server-side generation)
4. **Confirm MongoDB is running in replica set mode** (required for transactions)
5. **Choose invoice numbering scheme** (e.g., `SPN-2026-001`, auto-increment)
6. **Decide `CustomerRate.colorId = null` behavior** (catch-all vs. error)

---

*Report version: 1.0 | Based on codebase as of June 18, 2026*
