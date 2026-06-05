# SPN Text ERP — Project Context

## Overview

**Project Name:** SPN Text ERP  
**Business Type:** Textile Manufacturing

## Users

| User   | Access        |
|--------|---------------|
| Father | Full access   |
| Mother | Full access   |

## Raw Materials

### Cotton Warp

- Has a **warp number**
- Contains: color, weight, length
- Status: **Active** or **Completed**
- Supports transfer between workers

### Catlook Warp

- Has **no warp number**
- Contains: color, weight, length
- Status: **Active** or **Completed**
- Supports transfer between workers

### Cone

- Tracked by **color** and **weight**
- Can be issued **multiple times**
- Stock validation must support **manual override**

## Workers

- Workers **own machines**
- Workers can support **Cotton**, **Catlook**, or **both**
- Workers are paid **per towel produced**
- **No advance payments**

## Production

- Workers **return towels**
- Production **automatically updates stock**
- Production **automatically updates worker earnings**

## Stock

### Towel Stock

- **Never** manually update towel stock
- Towel stock **enters only** from production
- Towel stock **leaves only** through invoices

### Cone Stock

- See Cone rules under Raw Materials (manual override supported for validation)

## Billing

- Invoice **reduces stock automatically**
- Invoice **can be edited**
- PDF **can be generated anytime** from saved data

## Customer Payments

- **Full payment** supported
- **Partial payment** supported
- **Outstanding balance** calculated automatically

## Reports

| Report                  | Description                          |
|-------------------------|--------------------------------------|
| Worker Pending Report   | Pending worker-related data          |
| Warp Status Report      | Active/completed warp status         |
| Cone Stock Report       | Cone inventory by color and weight   |
| Towel Stock Report      | Towel inventory (production-driven)  |
| Bill Report             | Billing and invoice data             |

## Key Business Rules (Summary)

1. Warp transfers between workers are supported; cotton warp is numbered, catlook warp is not.
2. Towel stock is system-managed — production in, invoices out; no manual towel stock edits.
3. Worker pay is per towel, with no advances; earnings update on production.
4. Cone issuance is repeatable; stock checks allow manual override when needed.
5. Invoices drive stock reduction and support edits; PDFs are always regenerable from stored data.
6. Customer payments support partial settlement with automatic outstanding balance.
