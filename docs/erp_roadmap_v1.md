# SPN TEX ERP: Roadmap to Version 1 Release

This document outlines the complete sequence of events from the finalized Backend (Phase 7) to the official V1 Production Release.

---

## 1. Remaining Backend Work
While the core business logic is feature-complete, a few operational and insight APIs are required before frontend consumption.

- **Dashboard APIs:** Need dedicated endpoints for KPI aggregations (e.g., Today's Production Qty, Total Pending Receivables, Active Worker Count, Low Cone Stock Alerts).
- **Reporting APIs:** Complex date-range queries for exportable tables (e.g., GST Sales Report, Worker Wage History, Machine Yields).
- **Audit Logging API:** A global `GET /api/audit-logs` endpoint to track all `void` and `edit` operations across the ERP chronologically.
- **Concurrency Hardening (OCC):** Fixing the write-skew risk on `Invoice` and `Worker` schemas by enabling Optimistic Concurrency Control (`versionKey`).
- **Backup Strategy:** Implementing automated daily MongoDB cron dumps.

---

## 2. Frontend Development Plan

**Tech Stack:** React 18 (via Vite), React Router v6, Axios, Zustand (State Management), and Vanilla CSS (Modern, dynamic aesthetics per instructions).

- **Architecture:** Component-driven, feature-based folder structure (`/features/production`, `/features/invoices`).
- **Routing:** Deeply nested routes wrapped in a global `<ProtectedRoute>` guarding against missing JWTs.
- **Authentication Flow:** 
  - Centralized Auth Provider (Zustand).
  - `/login` acts as the gateway. Token stored securely.
  - Axios Interceptors automatically attach `Authorization: Bearer <token>` to every outgoing request.
- **Layout Structure:** High-end aesthetic utilizing a persistent left-hand Sidebar, a top header (for User Profile & global search), and dynamic breadcrumbs.
- **Dashboard:** Interactive charts and KPI widgets.
- **Masters:** Standardized Data Grid layouts with "Add New" modals for Setup (Colors, Types, Machines).
- **Production:** High-speed data-entry forms optimized for keyboard navigation.
- **Inventory:** Filterable, read-only ledgers for Towels; CRUD tables for Cone stock.
- **Sales:** Complex multi-step form for generating Invoices, resolving prices, and displaying the PDF blob stream.
- **Payments:** Specialized forms supporting 1-to-N invoice allocation and strict pending balance limits.
- **Reports:** Date-picker driven tables with "Export to Excel/PDF" utility.
- **Settings:** Simple toggle and input forms for global configs.

---

## 3. Frontend Implementation Order
The frontend must be built sequentially to resolve data dependencies (you cannot build Invoices without Customers and Towels).

1. **Sprint 1: Foundation & Auth** (Vite setup, CSS Tokens, Router, Login Page, JWT Storage).
2. **Sprint 2: App Shell & Masters** (Sidebar Layout, Data Grids for Colors, Towel Types, Customers, Workers, Machines).
3. **Sprint 3: Inventory & Core Operations** (Cone Stock Receipts/Issues, Towel Stock Viewer).
4. **Sprint 4: Heavy Operations** (Production Entry Form, Invoice Generation Form + PDF rendering).
5. **Sprint 5: Financials** (Customer Allocations Payment Form, Worker Payment Form).
6. **Sprint 6: Insights** (Dashboard Widgets, Reports, Settings).

---

## 4. API Integration Order
Parallel to the Frontend Sprints, the Axios client will consume APIs in this order:
1. `POST /api/auth/login` & `GET /api/auth/me`
2. `GET/POST /api/users`, `.../colors`, `.../workers`, `.../towel-types`
3. `POST /api/production` (Requires Worker Rates, Towel Types, Machines)
4. `POST /api/invoices` (Requires Customers, Customer Rates, Towel Stock)
5. `POST /api/customer-payments`, `.../worker-payments`
6. `GET /api/dashboard`, `GET /api/reports`

---

## 5. Testing Strategy
- **Unit Testing (Backend):** Jest for critical mathematical functions (Payment allocation math, overpayment protection).
- **API Testing:** Automated execution of the existing Postman Collections.
- **E2E Testing (Frontend):** Cypress/Playwright scripts executing the "Golden Path" (Login -> Add Production -> Generate Invoice -> Receive Payment).
- **UAT (User Acceptance Testing):** Sandbox environment deployment for Nithish, Father, and Mother to manually test usability, edge cases, and PDF invoice accuracy.

---

## 6. Deployment Strategy
- **Database:** MongoDB Atlas (Dedicated Production Cluster with Automated Backups).
- **Backend (Node.js):** Render, Heroku, or AWS Elastic Beanstalk. Configured with environment variables (`JWT_SECRET`, `MONGO_URI`, `PORT`).
- **Frontend (React):** Vercel or Netlify. Highly cached CDN delivery with automatic deployments from the GitHub `main` branch.
- **CI/CD:** GitHub Actions pipeline to enforce code linting and run tests before allowing merges to `main`.

---

## 7. Production Readiness Checklist

### Infrastructure
- [ ] MongoDB Atlas cluster provisioned and secured via IP Whitelisting.
- [ ] Environment variables configured securely in Production.
- [ ] SSL/TLS Certificates generated (HTTPS enforced globally).
- [ ] Daily Database Snapshots configured.

### Backend Hardening
- [ ] Optimistic Concurrency Control (OCC) implemented on Invoices and Workers.
- [ ] Rate limiting (DDoS protection) installed on `/api/auth/login`.

### Application
- [ ] All Postman/E2E golden paths pass 100%.
- [ ] Production Invoice PDFs verified against actual print constraints (margins, paper size).
- [ ] Admin passwords rotated from default (`password123`).

### Launch
- [ ] Soft Launch / Dry Run with real-world historical data for 1 week.
- [ ] Official "Go Live".
