# SPN Text ERP — MongoDB Database Design

## 1. Document Purpose

This document defines the MongoDB collection schema for **SPN Text ERP**. It covers fields, relationships, indexes, validation rules, and business rules for each collection.

**Database:** MongoDB  
**Naming convention:** camelCase collection names, camelCase field names  
**Primary key:** `_id` (ObjectId) on all collections unless noted

### 1.1 Design Principles

| Principle | Description |
|-----------|-------------|
| Referential integrity | Enforced at application layer; use ObjectId references between collections |
| Audit trail | All inventory- and finance-impacting writes record `createdBy` / `updatedBy` |
| Denormalization | Snapshot fields (rates, names) stored on transactions for historical accuracy |
| Atomic updates | Production, invoicing, and stock changes must use MongoDB transactions |
| Soft delete | Workers and customers use `isActive`; financial records are never hard-deleted |
| Derived fields | `outstanding`, `paymentStatus`, and stock balances may be stored denormalized but must always be recalculable from source transactions |
| Color independence | Warp colors and cone colors are separate `colors` records by `colorType` |
| Rate history | Worker and customer rates live in `workerRates` and `customerRates`; production rows snapshot rates |
| Multi-row production | One `productionEntries` document may contain multiple production rows in a single save |
| Master data first | `towelTypes` and `settings` are defined before transactional schemas are generated |

### 1.2 Common Fields

All collections include these fields unless explicitly excluded:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | Yes | Primary key |
| `createdAt` | Date | Yes | Record creation timestamp |
| `updatedAt` | Date | Yes | Last update timestamp |
| `createdBy` | ObjectId | Yes | Reference to `users._id` |
| `updatedBy` | ObjectId | No | Reference to `users._id` |

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    colors ||--o{ warps : "warp color"
    colors ||--o{ coneStocks : "cone color"
    colors ||--o{ productionEntries : "row color"
    colors ||--o{ invoices : "line color"

    users ||--o{ warps : "creates / transfers"
    users ||--o{ coneStocks : "receipts / issues"
    users ||--o{ productionEntries : "records"
    users ||--o{ invoices : "creates / edits"

    workers ||--o{ machines : "owns"
    machines ||--o{ warps : "assigned machineNumber"
    machines ||--o{ productionEntries : "machineNumber"

    workers ||--o{ workerRates : "rate versions"
    customers ||--o{ customerRates : "rate versions"

    workers ||--o{ workerPayments : "receives payout"
    customers ||--o{ invoices : "billed"

    productionEntries ||--|| towelStocks : "increases type+color+qty"
    invoices ||--|| towelStocks : "decreases type+color+qty"

    warps {
        ObjectId _id
        string assignedMachineNumber
        ObjectId assignedWorkerId
    }

    productionEntries {
        ObjectId _id
        string machineNumber
        array rows
    }

    towelStocks {
        ObjectId _id
        string type
        ObjectId colorId
        int quantity
    }

    towelTypes {
        ObjectId _id
        string name
        boolean isActive
    }

    settings {
        ObjectId _id
        string companyName
        boolean isActive
    }
```

### 2.1 Relationship Summary

| From Collection | To Collection | Cardinality | Relationship |
|-----------------|---------------|-------------|--------------|
| `colors` | `warps`, `productionEntries`, `invoices` | 1:N | Warp-color master records |
| `colors` | `coneStocks` | 1:N | Cone-color master records (independent) |
| `workers` | `machines` | 1:N | Each worker owns individual machine records |
| `warps` | `workers` + `machineNumber` | N:1 | Active warp assigned to worker **and** machine number |
| `warps` | `users` | N:1 | Transfer and status changes attributed to user |
| `coneStocks` | `workers` | N:M | Issues link cone color to receiving worker via movements |
| `productionEntries` | `machines` | N:1 | Entry header keyed by `machineNumber` |
| `productionEntries` | `workers` | N:1 | Worker derived from machine |
| `productionEntries.rows` | `towelStocks` | N:M | Each row increases stock for type + color + quantity |
| `workerRates` | `workers` | N:1 | Versioned pay rates per worker |
| `customerRates` | `customers` | N:1 | Versioned billing rates per customer/type/color |
| `invoices` | `customers` | N:1 | Each invoice bills one customer |
| `invoices` | `towelStocks` | N:1 | Each finalized invoice decreases stock per line type + color |
| `customerPayments` | `customers` | N:1 | Payment belongs to one customer |
| `customerPayments` | `invoices` | N:1 | Payment applied to invoice |
| `workerPayments` | `workers` | N:1 | Payout belongs to one worker |
| `towelTypes` | — | — | Towel type master data (standalone) |
| `settings` | `invoices` | 1:N | Company profile used for invoice PDF output |

---

## 3. Collection: `colors`

Dynamic color definitions. Warp colors and cone colors are **independent** master records.

### 3.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `name` | String | Yes | — | Display color name |
| `colorType` | String | Yes | — | `warp` or `cone` |
| `isActive` | Boolean | Yes | `true` | Inactive colors hidden from new selections |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 3.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `name_colorType_unique` | `{ name: 1, colorType: 1 }` | Unique | Unique name per color type |
| `colorType_isActive_idx` | `{ colorType: 1, isActive: 1 }` | Standard | Dropdown queries |

### 3.3 Validation Rules

| Field | Rule |
|-------|------|
| `name` | Non-empty string, max 100 characters |
| `colorType` | Enum: `warp`, `cone` |
| `isActive` | Boolean |

### 3.4 Business Rules

1. Warp color selectors query `colorType: warp` only.
2. Cone color selectors query `colorType: cone` only.
3. Same display name may exist as both warp and cone color (separate records).
4. Colors with references in transactions must not be hard-deleted.

### 3.5 Relationships

| Referenced by | Description |
|---------------|-------------|
| `warps.colorId` | Warp color |
| `coneStocks.colorId` | Cone stock color |
| `productionEntries.rows[].colorId` | Production row color |
| `invoices.lineItems[].colorId` | Invoice line color |
| `customerRates.colorId` | Customer billing rate color |

---

## 4. Collection: `users`

System operators with full access (Father and Mother).

### 4.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `name` | String | Yes | — | Display name (e.g. "Father", "Mother") |
| `username` | String | Yes | — | Unique login identifier |
| `passwordHash` | String | Yes | — | Hashed password (never store plain text) |
| `role` | String | Yes | `admin` | `admin` — both users have full access |
| `isActive` | Boolean | Yes | `true` | Inactive users cannot log in |
| `lastLoginAt` | Date | No | — | Last successful login |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |

> `createdBy` is omitted on `users`; the first user is seeded. Subsequent user changes record `updatedBy`.

### 4.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `username_unique` | `{ username: 1 }` | Unique | Login lookup |
| `isActive_idx` | `{ isActive: 1 }` | Standard | Filter active users |

### 4.3 Validation Rules

| Field | Rule |
|-------|------|
| `name` | Non-empty string, max 100 characters |
| `username` | Non-empty, lowercase alphanumeric, unique |
| `passwordHash` | Non-empty string |
| `role` | Must be `admin` |
| `isActive` | Boolean |

### 4.4 Business Rules

1. Only Father and Mother require accounts; both have identical full access.
2. No role-based permission differentiation between users.
3. Every transactional collection references `users._id` for audit attribution.
4. User accounts must not be hard-deleted if referenced in audit trails.

---

## 5. Collection: `workers`

Production staff who own machines and return towels.

### 5.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `name` | String | Yes | — | Unique worker name |
| `warpCapability` | String | Yes | — | `cotton`, `catlook`, or `both` |
| `isActive` | Boolean | Yes | `true` | Inactive workers cannot receive warp, cone, or production |
| `notes` | String | No | — | Optional remarks |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

> Machines are stored in the separate `machines` collection, not as an array on the worker document.

### 5.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `name_unique` | `{ name: 1 }` | Unique | Worker lookup and report grouping |
| `isActive_idx` | `{ isActive: 1 }` | Standard | Filter active workers |
| `warpCapability_idx` | `{ warpCapability: 1, isActive: 1 }` | Standard | Warp assignment eligibility queries |

### 5.3 Validation Rules

| Field | Rule |
|-------|------|
| `name` | Non-empty string, unique, max 150 characters |
| `warpCapability` | Enum: `cotton`, `catlook`, `both` |
| `isActive` | Boolean |

### 5.4 Business Rules

1. Every worker must have at least one active machine in `machines` collection.
2. Warp assignment and transfer must validate `warpCapability` against warp type.
3. Cone may be issued to any active worker regardless of `warpCapability`.
4. Production entries are keyed by machine; worker is derived from machine ownership.
5. Pay rates are stored only in `workerRates`; **no rate field on `workers`**.
6. Production rows snapshot applicable rate from `workerRates` at save time.
7. Workers must not be hard-deleted; deactivate via `isActive: false`.
8. Pending earnings: `SUM(productionEntries.totalEarningsAmount) − SUM(workerPayments.amount)` per worker.

### 5.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `createdBy` | `users._id` | User who created the worker |
| Referenced by | `machines.workerId` | Machines owned by worker |
| Referenced by | `warps.assignedWorkerId` | Current warp assignment |
| Referenced by | `productionEntries.workerId` | Derived from machine |
| Referenced by | `workerRates.workerId` | Rate versions |
| Referenced by | `workerPayments.workerId` | Payouts |

---

## 6. Collection: `machines`

Individual machine records owned by workers. Used for warp assignment, catlook tracking, and production entry.

### 6.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `workerId` | ObjectId | Yes | — | Reference to `workers._id` |
| `machineNumber` | String | Yes | — | Machine number unique within worker |
| `label` | String | No | — | Optional display label |
| `isActive` | Boolean | Yes | `true` | Inactive machines cannot receive warp or production |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 6.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `workerId_machineNumber_unique` | `{ workerId: 1, machineNumber: 1 }` | Unique | Unique machine number per worker |
| `workerId_isActive_idx` | `{ workerId: 1, isActive: 1 }` | Standard | Active machines for worker |
| `machineNumber_idx` | `{ machineNumber: 1 }` | Standard | Production entry lookup |

### 6.3 Validation Rules

| Field | Rule |
|-------|------|
| `workerId` | Valid ObjectId referencing `workers._id` |
| `machineNumber` | Non-empty string; unique per `workerId` |
| `isActive` | Boolean |

### 6.4 Business Rules

1. Each machine is an individual document linked to exactly one worker.
2. Warp assignment requires both `assignedWorkerId` and `assignedMachineId`.
3. Catlook tracking uses worker + machine number as operational identifier.
4. Production entry selects machine number; worker and capability validated from machine ownership.
5. Machines with warp or production history must not be hard-deleted; deactivate instead.

### 6.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `workerId` | `workers._id` | Owning worker |
| Referenced by | `warps.assignedMachineId` | Warp assignment |
| Referenced by | `productionEntries.machineId` | Production on machine |

---

## 7. Collection: `workerRates`

Time-versioned per-towel pay rates for workers.

### 7.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `workerId` | ObjectId | Yes | — | Reference to `workers._id` |
| `perTowelRate` | Decimal128 | Yes | — | Pay rate per towel |
| `effectiveFrom` | Date | Yes | — | Rate effective start date |
| `effectiveTo` | Date | No | `null` | End date; null means current rate |
| `createdAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |

### 7.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `workerId_effectiveFrom_idx` | `{ workerId: 1, effectiveFrom: -1 }` | Standard | Resolve rate for production date |
| `workerId_effectiveTo_idx` | `{ workerId: 1, effectiveTo: 1 }` | Standard (sparse) | Find current rate (`effectiveTo: null`) |

### 7.3 Validation Rules

| Field | Rule |
|-------|------|
| `workerId` | Valid ObjectId referencing `workers._id` |
| `perTowelRate` | Number ≥ 0 |
| `effectiveFrom` | Valid date |
| `effectiveTo` | Null or date ≥ `effectiveFrom` |
| Overlap | No overlapping effective date ranges per worker |

### 7.4 Business Rules

1. New rate appends a history record and closes the previous record's `effectiveTo`.
2. Production entry rows snapshot the rate effective on `productionDate` into `rows[].rateSnapshot`.
3. Historical production earnings are not recalculated when rates change.
4. Only one record per worker may have `effectiveTo: null` at a time.
5. Current worker rate is resolved by querying `workerRates` where `effectiveTo: null`.

### 7.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `workerId` | `workers._id` | Worker whose rate changed |
| `createdBy` | `users._id` | User who recorded rate change |

---

## 8. Collection: `customers`

Buyers who receive invoices and make payments.

### 8.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `name` | String | Yes | — | Customer name |
| `phone` | String | No | — | Contact phone |
| `address` | String | No | — | Billing/delivery address |
| `gstNumber` | String | No | — | Tax identifier (if applicable) |
| `isActive` | Boolean | Yes | `true` | Inactive customers cannot receive new invoices |
| `notes` | String | No | — | Optional remarks |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 8.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `name_idx` | `{ name: 1 }` | Standard | Customer search |
| `isActive_idx` | `{ isActive: 1 }` | Standard | Filter active customers |
| `phone_idx` | `{ phone: 1 }` | Standard (sparse) | Lookup by phone |

### 8.3 Validation Rules

| Field | Rule |
|-------|------|
| `name` | Non-empty string, max 200 characters |
| `phone` | Optional; valid format if provided |
| `isActive` | Boolean |

### 8.4 Business Rules

1. Invoices must reference an active customer at time of creation.
2. Customer payments must reference the same customer as the linked invoice.
3. Customers with invoice or payment history must not be hard-deleted.
4. Customer name is snapshotted on invoices for PDF regeneration if customer is later renamed.
5. Invoice line rates default from `customerRates` for matching customer + type + color.

### 8.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| Referenced by | `invoices.customerId` | Billed customer |
| Referenced by | `customerPayments.customerId` | Paying customer |
| Referenced by | `customerRates.customerId` | Billing rate versions |

---

## 9. Collection: `customerRates`

Time-versioned billing rates per customer, type, and color.

### 9.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `customerId` | ObjectId | Yes | — | Reference to `customers._id` |
| `type` | String | Yes | — | `cotton` or `catlook` |
| `colorId` | ObjectId | Yes | — | Reference to `colors._id` where `colorType: warp` |
| `colorName` | String | Yes | — | Snapshot of color name |
| `rate` | Decimal128 | Yes | — | Per-towel billing rate |
| `effectiveFrom` | Date | Yes | — | Rate effective start date |
| `effectiveTo` | Date | No | `null` | End date; null means current rate |
| `createdAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |

### 9.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `customer_type_color_effective_idx` | `{ customerId: 1, type: 1, colorId: 1, effectiveFrom: -1 }` | Standard | Resolve rate on invoice date |
| `customerId_effectiveTo_idx` | `{ customerId: 1, effectiveTo: 1 }` | Standard (sparse) | Current rates per customer |

### 9.3 Validation Rules

| Field | Rule |
|-------|------|
| `customerId` | Valid ObjectId referencing `customers._id` |
| `type` | Enum: `cotton`, `catlook` |
| `colorId` | Must reference active `colors` with `colorType: warp` |
| `rate` | Number ≥ 0 |
| Overlap | No overlapping effective ranges for same customer + type + colorId |

### 9.4 Business Rules

1. Invoice lines default rate from history matching customer, type, color on invoice date.
2. Users may override rate on individual invoice lines; override stored on invoice, not history.
3. Rate changes append history; finalized invoice lines are not retroactively updated.
4. Color comes from Warp Color Master (independent of cone colors).

### 9.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `customerId` | `customers._id` | Customer |
| `colorId` | `colors._id` | Warp color for billing |
| `createdBy` | `users._id` | User who recorded rate |

---

## 10. Collection: `warps`

Cotton and catlook warp materials tracked by attributes, status, and worker + machine assignment.

### 10.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `type` | String | Yes | — | `cotton` or `catlook` |
| `warpNumber` | String | Conditional | — | Required and unique for `cotton`; must be null/absent for `catlook` |
| `colorId` | ObjectId | Yes | — | Reference to `colors._id` where `colorType: warp` |
| `colorName` | String | Yes | — | Snapshot of warp color name |
| `weight` | Decimal128 | Yes | — | Warp weight |
| `length` | Decimal128 | Yes | — | Warp length |
| `status` | String | Yes | `active` | `active` or `completed` |
| `assignedWorkerId` | ObjectId | No | `null` | Current worker assignment |
| `assignedMachineId` | ObjectId | No | `null` | Current machine assignment |
| `assignedMachineNumber` | String | No | — | Denormalized machine number for reports |
| `assignedAt` | Date | No | — | When current assignment was made |
| `completedAt` | Date | No | — | When warp was marked completed |
| `transferHistory` | Array\<Object\> | Yes | `[]` | Log of worker + machine transfers |
| `transferHistory[].fromWorkerId` | ObjectId | Yes | — | Source worker |
| `transferHistory[].fromMachineId` | ObjectId | Yes | — | Source machine |
| `transferHistory[].fromMachineNumber` | String | Yes | — | Snapshot of source machine number |
| `transferHistory[].toWorkerId` | ObjectId | Yes | — | Destination worker |
| `transferHistory[].toMachineId` | ObjectId | Yes | — | Destination machine |
| `transferHistory[].toMachineNumber` | String | Yes | — | Snapshot of destination machine number |
| `transferHistory[].transferredAt` | Date | Yes | — | Transfer timestamp |
| `transferHistory[].transferredBy` | ObjectId | Yes | — | Reference to `users._id` |
| `notes` | String | No | — | Optional remarks |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 10.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `warpNumber_unique` | `{ warpNumber: 1 }` | Unique (partial) | Unique cotton warp numbers; `partialFilterExpression: { type: "cotton" }` |
| `status_type_idx` | `{ status: 1, type: 1 }` | Standard | Warp Status Report |
| `assignedWorker_machine_idx` | `{ assignedWorkerId: 1, assignedMachineId: 1, status: 1 }` | Standard | Assignment and catlook tracking |
| `colorId_idx` | `{ colorId: 1 }` | Standard | Filter by warp color |

### 10.3 Validation Rules

| Field | Rule |
|-------|------|
| `type` | Enum: `cotton`, `catlook` |
| `warpNumber` | Required, non-empty, unique when `type` is `cotton`; null/omitted when `type` is `catlook` |
| `colorId` | Must reference `colors` with `colorType: warp` |
| `weight` | Number > 0 |
| `length` | Number > 0 |
| `status` | Enum: `active`, `completed` |
| `assignedWorkerId` + `assignedMachineId` + `assignedMachineNumber` | All required when assigned; machine must belong to worker |
| `assignedMachineNumber` | Must match `machines.machineNumber` for `assignedMachineId` |
| `assignedWorkerId` / `assignedMachineId` / `assignedMachineNumber` | Must be null when `status` is `completed` |
| `transferHistory` | Append-only |

### 10.4 Business Rules

1. Cotton warp must have a unique `warpNumber`; catlook warp must not have `warpNumber`.
2. Assignment requires **worker + machine number**; `assignedMachineId` and `assignedMachineNumber` stored on warp record.
3. Catlook is tracked operationally via assigned worker + machine (no warp number).
4. Completing a warp is one-way; clears worker and machine assignment.
5. Only `active` warp may be assigned or transferred.
6. Transfer destination worker must support warp `type`; machine must belong to destination worker.
7. Each transfer appends to `transferHistory` with from/to worker and machine.
8. Warp color is from Warp Color Master; independent of cone colors.

### 10.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `colorId` | `colors._id` | Warp color |
| `assignedWorkerId` | `workers._id` | Assigned worker |
| `assignedMachineId` | `machines._id` | Assigned machine |
| `transferHistory[].fromMachineId` / `toMachineId` | `machines._id` | Transfer machines |
| `transferHistory[].transferredBy` | `users._id` | User who performed transfer |

---

## 11. Collection: `coneStocks`

Cone inventory tracked by cone color with **net weight** and receipt/issue movement history. Cone colors are independent of warp colors.

### 11.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `colorId` | ObjectId | Yes | — | Reference to `colors._id` where `colorType: cone` |
| `colorName` | String | Yes | — | Snapshot of cone color name |
| `netWeightOnHand` | Decimal128 | Yes | `0` | Current available net weight |
| `totalNetReceived` | Decimal128 | Yes | `0` | Cumulative net weight received |
| `totalNetIssued` | Decimal128 | Yes | `0` | Cumulative net weight issued |
| `movements` | Array\<Object\> | Yes | `[]` | Receipt and issue ledger |
| `movements[].type` | String | Yes | — | `receipt` or `issue` |
| `movements[].grossWeight` | Decimal128 | Conditional | — | Required when `type` is `receipt` |
| `movements[].cardboardWeight` | Decimal128 | Conditional | — | Required when `type` is `receipt` |
| `movements[].netWeight` | Decimal128 | Yes | — | Net weight moved; for receipts: `grossWeight − cardboardWeight` |
| `movements[].workerId` | ObjectId | Conditional | — | Required when `type` is `issue` |
| `movements[].stockBefore` | Decimal128 | Yes | — | `netWeightOnHand` before movement |
| `movements[].stockAfter` | Decimal128 | Yes | — | `netWeightOnHand` after movement |
| `movements[].override` | Object | No | — | Present only when manual override used |
| `movements[].override.used` | Boolean | Yes | — | `true` when override applied |
| `movements[].override.exceededBy` | Decimal128 | Yes | — | Shortfall amount at time of issue |
| `movements[].override.reason` | String | No | — | Override justification |
| `movements[].override.authorizedBy` | ObjectId | Yes | — | Reference to `users._id` |
| `movements[].movementAt` | Date | Yes | — | Movement timestamp |
| `movements[].createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 11.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `colorId_unique` | `{ colorId: 1 }` | Unique | One stock record per cone color |
| `netWeightOnHand_idx` | `{ netWeightOnHand: 1 }` | Standard | Low-stock queries |
| `movements_movementAt_idx` | `{ "movements.movementAt": -1 }` | Standard | Movement history by date |

### 11.3 Validation Rules

| Field | Rule |
|-------|------|
| `colorId` | Must reference `colors` with `colorType: cone`; unique per collection |
| `netWeightOnHand` | Number ≥ 0 |
| `totalNetReceived` | Number ≥ 0 |
| `totalNetIssued` | Number ≥ 0 |
| `movements[].type` | Enum: `receipt`, `issue` |
| `movements[].grossWeight` | Required when type is `receipt`; number > 0 |
| `movements[].cardboardWeight` | Required when type is `receipt`; number ≥ 0 |
| `movements[].netWeight` | Number > 0; must equal `grossWeight − cardboardWeight` for receipts |
| `movements[].workerId` | Required when type is `issue` |
| `movements[].override` | Required when issue exceeds `netWeightOnHand` without override |
| Reconciliation | `netWeightOnHand` = `totalNetReceived − totalNetIssued` |

### 11.4 Business Rules

1. One `coneStocks` document per cone color from `colors` where `colorType: cone`.
2. **Receipt** movements store `grossWeight`, `cardboardWeight`, and derived `netWeight`.
3. **Issue** movements store `netWeight` only.
4. `netWeightOnHand` is maintained from net receipt and net issue totals.
5. Cone color is independent of warp color.
6. Cone may be issued multiple times; each issue decrements `netWeightOnHand`.
7. Stock validation before issue; manual override with audit when insufficient net weight.
8. Movements are append-only.

### 11.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `colorId` | `colors._id` | Cone color |
| `movements[].workerId` | `workers._id` | Worker receiving issue |
| `movements[].override.authorizedBy` | `users._id` | Override authorizer |

---

## 12. Collection: `productionEntries`

Worker towel returns for a single machine and date. Each document supports **multiple production rows** in one entry. Sole source of towel stock increase and worker earnings.

### 12.1 Document Structure

A production entry has a **header** (machine, worker, date) and one or more **rows** (type, color, quantity, rate snapshot).

### 12.2 Header Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `machineId` | ObjectId | Yes | — | Reference to `machines._id` |
| `machineNumber` | String | Yes | — | Snapshot of machine number |
| `workerId` | ObjectId | Yes | — | Derived from machine ownership |
| `workerName` | String | Yes | — | Snapshot of worker name |
| `productionDate` | Date | Yes | — | Date towels were returned |
| `rows` | Array\<Object\> | Yes | — | Production rows (min 1) |
| `totalQuantity` | Int | Yes | — | Sum of `rows[].quantity` |
| `totalEarningsAmount` | Decimal128 | Yes | — | Sum of `rows[].earningsAmount` |
| `status` | String | Yes | `active` | `active` or `voided` |
| `voidedAt` | Date | No | — | When entry was voided |
| `voidedBy` | ObjectId | No | — | Reference to `users._id` |
| `voidReason` | String | No | — | Reason for void |
| `editHistory` | Array\<Object\> | Yes | `[]` | Audit trail for entry edits |
| `notes` | String | No | — | Optional remarks |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 12.3 Row Fields (`rows[]`)

Each row represents one type + color + quantity combination within the entry.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `rows[].type` | String | Yes | `cotton` or `catlook` |
| `rows[].colorId` | ObjectId | Yes | Reference to `colors._id` where `colorType: warp` |
| `rows[].colorName` | String | Yes | Snapshot of color name |
| `rows[].quantity` | Int | Yes | Towels returned (≥ 1) |
| `rows[].rateSnapshot` | Object | Yes | Frozen pay rate at time of save |
| `rows[].rateSnapshot.perTowelRate` | Decimal128 | Yes | Rate applied to this row |
| `rows[].rateSnapshot.workerRateId` | ObjectId | Yes | Reference to `workerRates._id` used |
| `rows[].rateSnapshot.effectiveFrom` | Date | Yes | Start date of snapshotted rate |
| `rows[].earningsAmount` | Decimal128 | Yes | `quantity × rateSnapshot.perTowelRate` |

### 12.4 Edit History (`editHistory[]`)

| Field | Type | Description |
|-------|------|-------------|
| `editHistory[].previousRows` | Array | Full row set before edit |
| `editHistory[].newRows` | Array | Full row set after edit |
| `editHistory[].previousTotalQuantity` | Int | Total quantity before edit |
| `editHistory[].newTotalQuantity` | Int | Total quantity after edit |
| `editHistory[].previousTotalEarnings` | Decimal128 | Total earnings before edit |
| `editHistory[].newTotalEarnings` | Decimal128 | Total earnings after edit |
| `editHistory[].editedAt` | Date | Edit timestamp |
| `editHistory[].editedBy` | ObjectId | Reference to `users._id` |

### 12.5 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `machineNumber_productionDate_idx` | `{ machineNumber: 1, productionDate: -1 }` | Standard | Machine production history |
| `machineId_productionDate_idx` | `{ machineId: 1, productionDate: -1 }` | Standard | Machine lookup |
| `workerId_productionDate_idx` | `{ workerId: 1, productionDate: -1 }` | Standard | Worker Pending Report |
| `rows_type_color_idx` | `{ "rows.type": 1, "rows.colorId": 1, productionDate: -1 }` | Standard | Towel stock reconciliation |
| `status_idx` | `{ status: 1 }` | Standard | Exclude voided entries |

### 12.6 Validation Rules

| Field | Rule |
|-------|------|
| `machineId` / `machineNumber` | Must reference active `machines` belonging to active worker; numbers must match |
| `rows` | Array with at least one row |
| `rows[].type` | Enum: `cotton`, `catlook`; must match worker `warpCapability` |
| `rows[].colorId` | Must reference `colors` with `colorType: warp` |
| `rows[].quantity` | Integer ≥ 1 |
| `rows[].rateSnapshot` | Required; resolved from `workerRates` effective on `productionDate` |
| `rows[].earningsAmount` | Must equal `rows[].quantity × rows[].rateSnapshot.perTowelRate` |
| `totalQuantity` | Must equal sum of `rows[].quantity` |
| `totalEarningsAmount` | Must equal sum of `rows[].earningsAmount` |
| `status` | Enum: `active`, `voided` |

### 12.7 Business Rules

1. One production entry = one `machineNumber` + one `productionDate` + **one or more rows**.
2. Each row must include **type + color + quantity**; machine number is on the entry header.
3. Worker is derived from machine; not independently selectable.
4. Catlook rows tracked via `machineNumber` + worker (no warp number on production).
5. Saving atomically increases `towelStocks.quantity` for each row's type + color by row quantity.
6. **Rate snapshot** is stored inside each row at save time; `workerRates` changes do not alter saved rows.
7. Void reverses all row stock and earnings effects; edit adjusts by row-level deltas with full `editHistory`.
8. Multiple rows in one entry may share the same type/color (quantities summed for stock) or differ by type/color.

### 12.8 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `machineId` | `machines._id` | Machine where towels produced |
| `workerId` | `workers._id` | Owner of machine |
| `rows[].colorId` | `colors._id` | Row color |
| `rows[].rateSnapshot.workerRateId` | `workerRates._id` | Snapshotted rate record |
| Side effect | `towelStocks` | Stock increased per row by type + color + quantity |

---

## 13. Collection: `towelStocks`

System-managed finished goods inventory maintained by **type**, **color**, and **quantity**. Never manually adjusted.

### 13.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `stockKey` | String | Yes | — | Composite key: `{type}:{colorId}` e.g. `cotton:64a1...` |
| `type` | String | Yes | — | `cotton` or `catlook` — stock dimension 1 |
| `colorId` | ObjectId | Yes | — | Reference to `colors._id` where `colorType: warp` — stock dimension 2 |
| `colorName` | String | Yes | — | Snapshot of color name |
| `quantity` | Int | Yes | `0` | Current on-hand towel count — stock dimension 3 |
| `totalProduced` | Int | Yes | `0` | Cumulative quantity from production |
| `totalInvoiced` | Int | Yes | `0` | Cumulative quantity from invoices |
| `movements` | Array\<Object\> | Yes | `[]` | Stock movement audit ledger |
| `movements[].type` | String | Yes | — | `production_in`, `invoice_out`, `invoice_reversal` |
| `movements[].quantity` | Int | Yes | — | Units moved (always positive) |
| `movements[].referenceId` | ObjectId | Yes | — | `productionEntries._id` or `invoices._id` |
| `movements[].referenceType` | String | Yes | — | `productionEntry` or `invoice` |
| `movements[].stockBefore` | Int | Yes | — | `quantity` before movement |
| `movements[].stockAfter` | Int | Yes | — | `quantity` after movement |
| `movements[].movementAt` | Date | Yes | — | Movement timestamp |
| `movements[].createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |

> `towelStocks` is updated only by the application layer in response to `productionEntries` and `invoices`. Direct user writes are prohibited.

### 13.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `stockKey_unique` | `{ stockKey: 1 }` | Unique | One record per type + color |
| `type_colorId_unique` | `{ type: 1, colorId: 1 }` | Unique | Alternate lookup |
| `quantity_idx` | `{ quantity: 1 }` | Standard | Stock checks before invoicing |
| `movements_movementAt_idx` | `{ "movements.movementAt": -1 }` | Standard | Towel Stock Report history |

### 13.3 Validation Rules

| Field | Rule |
|-------|------|
| `stockKey` | Non-empty string, unique |
| `type` | Enum: `cotton`, `catlook` |
| `colorId` | Must reference warp `colors` |
| `quantity` | Integer ≥ 0 |
| Reconciliation | `quantity` = `totalProduced − totalInvoiced` per `type` + `colorId` |
| `movements[].type` | Enum: `production_in`, `invoice_out`, `invoice_reversal` |
| `movements[].quantity` | Integer ≥ 1 |
| API guard | No endpoint may update `quantity` without a linked `productionEntries` or `invoices` event |

### 13.4 Business Rules

1. Towel stock is **never** manually updated.
2. Stock is maintained by three dimensions: **type**, **color**, and **quantity**.
3. One `towelStocks` document exists per unique `type` + `colorId` pair.
4. Stock increases via `productionEntries.rows`; decreases via `invoices.lineItems` matching type + color.
5. Invoice void/edit triggers reversal movements per affected `stockKey`.
6. Every stock change appends to `movements` with `stockBefore` and `stockAfter`.

### 13.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `movements[].referenceId` | `productionEntries._id` or `invoices._id` | Source transaction |
| `movements[].createdBy` | `users._id` | User who triggered the parent transaction |

---

## 14. Collection: `invoices`

Customer bills for towels. Line items store type and color internally; PDF groups by type when rates are identical.

### 14.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `invoiceNumber` | String | Yes | — | Unique human-readable invoice identifier |
| `customerId` | ObjectId | Yes | — | Reference to `customers._id` |
| `customerName` | String | Yes | — | Snapshot of customer name for PDF |
| `customerAddress` | String | No | — | Snapshot of address for PDF |
| `invoiceDate` | Date | Yes | — | Invoice date |
| `lineItems` | Array\<Object\> | Yes | — | Billed items (min 1); color stored on every line |
| `lineItems[].type` | String | Yes | — | `cotton` or `catlook` |
| `lineItems[].colorId` | ObjectId | Yes | — | Reference to warp `colors` |
| `lineItems[].colorName` | String | Yes | — | Snapshot of color name |
| `lineItems[].quantity` | Int | Yes | — | Towels billed |
| `lineItems[].rate` | Decimal128 | Yes | — | Unit rate (defaults from `customerRates`) |
| `lineItems[].amount` | Decimal128 | Yes | — | `quantity × rate` |
| `lineItems[].rateOverridden` | Boolean | No | `false` | `true` if user overrode default customer rate |
| `subtotal` | Decimal128 | Yes | — | Sum of line item amounts |
| `taxAmount` | Decimal128 | No | `0` | Tax if applicable |
| `totalAmount` | Decimal128 | Yes | — | `subtotal + taxAmount` |
| `totalQuantity` | Int | Yes | — | Sum of line item quantities (towels deducted from stock) |
| `amountPaid` | Decimal128 | Yes | `0` | Sum of applied `customerPayments` |
| `outstanding` | Decimal128 | Yes | — | `totalAmount − amountPaid` (auto-calculated) |
| `paymentStatus` | String | Yes | `unpaid` | `unpaid`, `partial`, `paid` |
| `status` | String | Yes | `finalized` | `draft`, `finalized`, `voided` |
| `voidedAt` | Date | No | — | When invoice was voided |
| `voidedBy` | ObjectId | No | — | Reference to `users._id` |
| `editHistory` | Array\<Object\> | Yes | `[]` | Audit trail for invoice edits |
| `editHistory[].previousTotalQuantity` | Int | Yes | — | Towel qty before edit |
| `editHistory[].newTotalQuantity` | Int | Yes | — | Towel qty after edit |
| `editHistory[].previousTotalAmount` | Decimal128 | Yes | — | Total before edit |
| `editHistory[].newTotalAmount` | Decimal128 | Yes | — | Total after edit |
| `editHistory[].editedAt` | Date | Yes | — | Edit timestamp |
| `editHistory[].editedBy` | ObjectId | Yes | — | Reference to `users._id` |
| `notes` | String | No | — | Optional remarks |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 14.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `invoiceNumber_unique` | `{ invoiceNumber: 1 }` | Unique | Invoice lookup and Bill Report |
| `customerId_invoiceDate_idx` | `{ customerId: 1, invoiceDate: -1 }` | Standard | Customer billing history |
| `paymentStatus_idx` | `{ paymentStatus: 1, invoiceDate: -1 }` | Standard | Bill Report filters |
| `status_idx` | `{ status: 1 }` | Standard | Exclude voided from active totals |

### 14.3 Validation Rules

| Field | Rule |
|-------|------|
| `invoiceNumber` | Non-empty string, unique |
| `customerId` | Valid ObjectId referencing `customers._id` |
| `lineItems` | Array with at least one item |
| `lineItems[].type` | Enum: `cotton`, `catlook` |
| `lineItems[].colorId` | Valid warp color reference |
| `lineItems[].quantity` | Integer ≥ 1 |
| `lineItems[].rate` | Number ≥ 0 |
| `lineItems[].amount` | Must equal `quantity × rate` |
| `totalAmount` | Must equal `subtotal + taxAmount` |
| `totalQuantity` | Must equal sum of `lineItems[].quantity` |
| `outstanding` | Must equal `totalAmount − amountPaid` |
| `paymentStatus` | Enum: `unpaid`, `partial`, `paid`; derived from `outstanding` |
| `status` | Enum: `draft`, `finalized`, `voided` |

### 14.4 Payment Status Derivation

| Condition | `paymentStatus` |
|-----------|-----------------|
| `amountPaid` = 0 | `unpaid` |
| 0 < `outstanding` < `totalAmount` | `partial` |
| `outstanding` = 0 | `paid` |

### 14.5 PDF Grouping Rules

Stored data (internal):

- Every line item retains `type`, `colorId`, `colorName`, `quantity`, `rate`, `amount` independently.

PDF display (derived at generation):

- Group line items by `type` where `rate` is identical.
- Sum `quantity` and `amount` within each group.
- Color is **not shown as separate PDF rows** when grouped; full color detail remains in stored `lineItems`.
- Lines with same type but different rates → separate PDF rows.
- Example: Cotton Red @ 10 and Cotton Blue @ 10 → one PDF row "Cotton" qty combined; stored as two lines.

### 14.6 Business Rules

1. Finalizing decreases `towelStocks` per line `type` + `colorId` by line quantity.
2. Line rates default from `customerRates`; override flagged with `rateOverridden`.
3. PDF groups by type when rates match; internal storage always per-color.
4. Invoices editable; stock and balances stay consistent after edits.
5. `draft` invoices do not affect towel stock until finalized.

### 14.7 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `customerId` | `customers._id` | Billed customer |
| `createdBy` | `users._id` | User who created invoice |
| Referenced by | `customerPayments.invoiceId` | Payments applied |
| Side effect | `towelStocks` | Stock decreased on finalize |

---

## 15. Collection: `customerPayments`

Payments received from customers against invoices.

### 15.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `customerId` | ObjectId | Yes | — | Reference to `customers._id` |
| `invoiceId` | ObjectId | Yes | — | Reference to `invoices._id` |
| `amount` | Decimal128 | Yes | — | Payment amount (> 0) |
| `paymentDate` | Date | Yes | — | Date payment received |
| `paymentMethod` | String | No | — | e.g. `cash`, `bank_transfer`, `upi` |
| `paymentType` | String | Yes | — | `full` or `partial` (derived at save time) |
| `notes` | String | No | — | Optional remarks |
| `status` | String | Yes | `active` | `active` or `voided` |
| `voidedAt` | Date | No | — | When payment was voided |
| `voidedBy` | ObjectId | No | — | Reference to `users._id` |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 15.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `invoiceId_idx` | `{ invoiceId: 1 }` | Standard | Payments per invoice |
| `customerId_paymentDate_idx` | `{ customerId: 1, paymentDate: -1 }` | Standard | Customer payment history |
| `status_idx` | `{ status: 1 }` | Standard | Exclude voided payments from totals |

### 15.3 Validation Rules

| Field | Rule |
|-------|------|
| `customerId` | Must match `invoices.customerId` for linked invoice |
| `invoiceId` | Valid ObjectId referencing non-voided `invoices._id` |
| `amount` | Number > 0 |
| `paymentDate` | Valid date |
| `paymentType` | Enum: `full`, `partial` |
| `status` | Enum: `active`, `voided` |
| Overpayment | Default: reject if `amount` > invoice `outstanding` at time of payment |

### 15.4 Payment Type Derivation

| Condition | `paymentType` |
|-----------|---------------|
| Payment covers entire outstanding | `full` |
| Payment covers less than outstanding | `partial` |

### 15.5 Business Rules

1. Full and partial payments are both supported.
2. Saving a payment atomically:
   - Inserts `customerPayments` record
   - Increases `invoices.amountPaid`
   - Recalculates `invoices.outstanding` and `invoices.paymentStatus`
3. `outstanding` on the invoice is always derived, never manually overridden.
4. Voiding a payment reverses its effect on `invoices.amountPaid` and recalculates outstanding.
5. Payment history is retained per invoice and customer for Bill Report.
6. An invoice may have multiple partial payments until fully paid.

### 15.6 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `customerId` | `customers._id` | Paying customer |
| `invoiceId` | `invoices._id` | Invoice being settled |
| `createdBy` | `users._id` | User who recorded payment |

---

## 16. Collection: `workerPayments`

Payouts to workers against accrued production earnings. No advance payments.

### 16.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `workerId` | ObjectId | Yes | — | Reference to `workers._id` |
| `workerName` | String | Yes | — | Snapshot of worker name at payout time |
| `amount` | Decimal128 | Yes | — | Payout amount (> 0) |
| `paymentDate` | Date | Yes | — | Date payout was made |
| `paymentMethod` | String | No | — | e.g. `cash`, `bank_transfer` |
| `notes` | String | No | — | Optional remarks |
| `status` | String | Yes | `active` | `active` or `voided` |
| `voidedAt` | Date | No | — | When payout was voided |
| `voidedBy` | ObjectId | No | — | Reference to `users._id` |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 16.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `workerId_paymentDate_idx` | `{ workerId: 1, paymentDate: -1 }` | Standard | Worker Pending Report |
| `status_idx` | `{ status: 1 }` | Standard | Exclude voided payouts from totals |

### 16.3 Validation Rules

| Field | Rule |
|-------|------|
| `workerId` | Valid ObjectId referencing `workers._id` |
| `amount` | Number > 0 |
| `paymentDate` | Valid date |
| `status` | Enum: `active`, `voided` |
| Overpayment | Default: reject if `amount` > worker pending balance at time of payout |
| Advance | `amount` must not reference future production; no `productionEntryId` linkage required |

### 16.4 Business Rules

1. Worker payments are payouts only — **no advance payments**.
2. Payout amount must not exceed accrued unpaid earnings:
   - Pending = `SUM(active productionEntries.totalEarningsAmount) − SUM(active workerPayments.amount)` per worker
3. Earnings accrue only from `productionEntries`; payouts do not create earnings.
4. Voiding a payout restores the worker's pending balance.
5. Worker Pending Report uses `productionEntries` and `workerPayments` filtered by `status: active`.
6. Production corrections automatically affect pending balance; no payout adjustment record is needed beyond void/reissue.

### 16.5 Relationships

| Field | References | Description |
|-------|------------|-------------|
| `workerId` | `workers._id` | Worker receiving payout |
| `createdBy` | `users._id` | User who recorded payout |

---

## 17. Collection: `towelTypes`

Master list of towel product types used across production, stock, and billing selectors.

### 17.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `name` | String | Yes | — | Towel type name (e.g. `cotton`, `catlook`) |
| `isActive` | Boolean | Yes | `true` | Inactive types hidden from new selections |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 17.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `name_unique` | `{ name: 1 }` | Unique | Prevent duplicate type names |
| `isActive_idx` | `{ isActive: 1 }` | Standard | Filter active types in dropdowns |

### 17.3 Validation Rules

| Field | Rule |
|-------|------|
| `name` | Non-empty string, unique, max 100 characters |
| `isActive` | Boolean |

### 17.4 Business Rules

1. Towel types are managed dynamically; not hardcoded in application enums.
2. Only active towel types appear in production, stock, and invoice type selectors.
3. Types referenced in `productionEntries`, `towelStocks`, or `invoices` must not be hard-deleted; deactivate via `isActive: false`.
4. Type `name` is snapshotted on transactional records where applicable for historical accuracy.
5. Default seed data may include `cotton` and `catlook` as initial active types.

### 17.5 Relationships

| Referenced by | Description |
|---------------|-------------|
| `productionEntries.rows[].type` | Production row type (by name or future `towelTypeId`) |
| `towelStocks.type` | Stock grouping dimension |
| `invoices.lineItems[].type` | Invoice line type |
| `customerRates.type` | Customer billing rate type |

---

## 18. Collection: `settings`

Company profile and branding used on invoices and PDF output. Typically a **singleton** document (one active record).

### 18.1 Fields

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `_id` | ObjectId | Yes | auto | Primary key |
| `companyName` | String | Yes | — | Legal or trading name on invoices |
| `address` | String | No | — | Company address for invoice header |
| `phone` | String | No | — | Company contact phone |
| `gstNumber` | String | No | — | Company GST/tax registration number |
| `bankDetails` | Object | No | — | Bank account information for invoice footer |
| `bankDetails.accountName` | String | No | — | Account holder name |
| `bankDetails.accountNumber` | String | No | — | Bank account number |
| `bankDetails.bankName` | String | No | — | Bank name |
| `bankDetails.ifsc` | String | No | — | IFSC or routing code |
| `logo` | String | No | — | Logo file path or URL for PDF/header |
| `isActive` | Boolean | Yes | `true` | Only one active settings record used by the app |
| `createdAt` | Date | Yes | — | — |
| `updatedAt` | Date | Yes | — | — |
| `createdBy` | ObjectId | Yes | — | Reference to `users._id` |
| `updatedBy` | ObjectId | No | — | Reference to `users._id` |

### 18.2 Indexes

| Index Name | Fields | Type | Purpose |
|------------|--------|------|---------|
| `isActive_idx` | `{ isActive: 1 }` | Standard | Resolve active company profile |

### 18.3 Validation Rules

| Field | Rule |
|-------|------|
| `companyName` | Non-empty string, max 200 characters |
| `address` | Optional string, max 500 characters |
| `phone` | Optional string; valid format if provided |
| `gstNumber` | Optional string, max 50 characters |
| `bankDetails` | Optional object; subfields optional when object is present |
| `logo` | Optional string (URL or storage path) |
| `isActive` | Boolean |
| Singleton | At most one document with `isActive: true` at a time |

### 18.4 Business Rules

1. Invoice PDF generation reads company details from the active `settings` document.
2. Editing settings updates all future PDF output; previously saved invoices retain customer snapshots only.
3. Deactivating a settings record requires another active record before PDF generation can proceed.
4. `bankDetails` and `logo` are optional but recommended for complete invoice presentation.
5. Father and Mother both have full access to view and edit settings.

### 18.5 Relationships

| Consumer | Description |
|----------|-------------|
| Invoice PDF generation | Reads `companyName`, `address`, `phone`, `gstNumber`, `bankDetails`, `logo` |
| Application shell | May display `companyName` in header |

---

## 19. Transaction Boundaries

Operations that must execute within a single MongoDB multi-document transaction:

| Operation | Collections Affected |
|-----------|-------------------|
| Record production | `productionEntries` (multi-row), `towelStocks` (per type + color + quantity) |
| Change worker rate | `workerRates` |
| Change customer rate | `customerRates` |
| Assign warp | `warps` (worker + machineNumber) |
| Record cone receipt | `coneStocks` (gross/cardboard/net) |
| Finalize invoice | `invoices`, `towelStocks` |
| Edit invoice quantities | `invoices`, `towelStocks` |
| Void invoice | `invoices`, `towelStocks` |
| Record customer payment | `customerPayments`, `invoices` |
| Void customer payment | `customerPayments`, `invoices` |
| Issue cone | `coneStocks` |
| Transfer warp | `warps` |
| Void production entry | `productionEntries`, `towelStocks` |

---

## 20. Report Query Mapping

| Report | Primary Collections | Key Fields / Aggregations |
|--------|-------------------|---------------------------|
| Worker Pending Report | `workers`, `machines`, `productionEntries`, `workerPayments` | Group by `workerId`; sum `totalEarningsAmount` − payouts |
| Warp Status Report | `warps`, `workers`, `machines` | Cotton: warp number; Catlook: worker + machine number |
| Cone Stock Report | `coneStocks`, `colors` | `colorName`, `netWeightOnHand`, `totalNetReceived`, `totalNetIssued` |
| Towel Stock Report | `towelStocks`, `productionEntries`, `invoices` | Per `type` + `colorId`: `quantity`, `totalProduced`, `totalInvoiced` |
| Bill Report | `invoices`, `customers`, `customerPayments` | `invoiceNumber`, totals, outstanding, payment status |

---

## 21. Collection Summary

| Collection | Documents Represent | Writable By User |
|------------|--------------------|--------------------|
| `colors` | Dynamic warp and cone colors | Yes |
| `towelTypes` | Towel product type master (`name`, `isActive`) | Yes |
| `settings` | Company profile for invoices and PDFs | Yes |
| `users` | Father, Mother accounts | Yes (admin setup) |
| `workers` | Production workers (no embedded rate) | Yes |
| `machines` | Individual worker machines | Yes |
| `workerRates` | Versioned worker pay rates | Yes |
| `customers` | Buyers | Yes |
| `customerRates` | Versioned customer billing rates | Yes |
| `warps` | Warp with worker + machineNumber assignment | Yes |
| `coneStocks` | Cone stock with receipt gross/cardboard/net history | Yes (via receipt/issue only) |
| `productionEntries` | Multi-row production per machineNumber + date | Yes |
| `towelStocks` | Inventory by type + color + quantity | **No** — application only |
| `invoices` | Customer bills (color per line) | Yes |
| `workerPayments` | Worker payouts | Yes |
| `customerPayments` | Customer settlements | Yes |

---

## 22. Document References

- [cursor-context.md](../cursor-context.md) — condensed project context
- [business-rules.md](./business-rules.md) — full business requirements
- [screen-flow.md](./screen-flow.md) — screen and navigation design

---

*Version: 1.3*  
*Last updated: June 2026*
