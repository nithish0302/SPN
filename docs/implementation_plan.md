# Towel Stock Assessment & Implementation Plan

This document assesses the current state of Towel Stock integration following the completion of Production Entry, and outlines the implementation plan for the final **Phase 3: Towel Stock** requirements.

## Assessment of Current Towel Stock

### 1. Existing Capabilities (What already works)
The `TowelStock` collection is actively managed behind the scenes by the Production module.
- **Stock Initialization:** Creating a production entry automatically initializes a new `TowelStock` document if one does not exist for the `{towelTypeId}:{colorId}` combination.
- **Stock Accrual:** Production records accurately increment `quantity` and `totalProduced`.
- **Negative Protection:** Voids and edits securely recalculate stock deltas and throw errors if the operation would result in negative physical stock.
- **Audit Trails:** Every mutation (production_in, production_reversal) is securely logged in the `movements` array with `stockBefore` and `stockAfter` snapshots.

### 2. Missing Capabilities (What is missing)
While the database state is correct, there is currently **no way to read the data**. 
- The frontend has no API to query "How many Catlook towels in Red do we have?".
- There is no API to audit the movement history of a specific towel.

### 3. Is a Separate Towel Stock Phase Still Required?
**Yes.** However, Phase 3 is completely stripped of complex business logic. Because `TowelStock` mutations are delegated strictly to `ProductionEntry` and `Invoice`, the Towel Stock module itself is **strictly a Read-Only API layer**.

---

## Phase 3 Implementation Plan

### Required APIs
We will build the following endpoints. Note that there are **no POST, PATCH, or DELETE endpoints**.

1. `GET /api/towel-stocks`
   - **Purpose:** List current inventory across all towel types and colors.
   - **Filters:** `towelTypeId`, `colorId`, `inStockOnly` (boolean).
   
2. `GET /api/towel-stocks/:id`
   - **Purpose:** Fetch a single stock aggregate by its MongoDB `_id`.

3. `GET /api/towel-stocks/:id/movements`
   - **Purpose:** Retrieve the movement history (audit ledger) for a specific stock entry, sorted by latest `movementAt`.

### Business Rules
- **Immutability:** Towel Stock is a derived collection. Direct manipulation via API is strictly forbidden.
- **Reconciliation:** The equation `quantity = totalProduced - totalInvoiced` must mathematically hold true at all times.

### Required Reports
- A formalized "Towel Stock Report" is defined in Phase 8 of the ERP Roadmap. The APIs built in this phase will serve the real-time UI dashboard, while Phase 8 will handle PDF/Excel exports and aggregate metric calculations.

### Dependencies
- **Production Entry:** Completed. Provides the `production_in` and `production_reversal` flows.
- **Invoice System:** Pending (Phase 4). Will provide the `invoice_out` and `invoice_reversal` flows.

---

## User Review Required

> [!IMPORTANT]
> - Do you agree that the Towel Stock API should remain **strictly read-only**? (i.e., no endpoint to manually "adjust" stock outside of a production/invoice record?)
> - Do you approve moving forward with implementing the `towel-stocks.routes.js`, `towel-stocks.controller.js`, and `towel-stocks.service.js` strictly as query interfaces?
