# Implementation Plan: Inventory, Operations & Financials

Now that the Frontend Foundation and Master Data screens are stable, we are ready to build the core operational modules of the SPN TEX ERP. 

As requested, I have outlined the upcoming implementation sequence and proposed three premium color themes inspired by the textile industry.

## 🎨 Premium Textile Color Themes

The current generic blue theme serves well for prototyping, but a premium ERP should have a distinct, professional identity. Please review the following 3 themes and select your favorite. I will apply it globally to the Tailwind configuration before we continue building.

### 1. Cotton & Indigo (Recommended)
*Inspired by classic denim, raw cotton, and traditional indigo dyeing.*
- **Primary:** Deep Indigo (`#4338ca`) - Professional, trustworthy, and heavily tied to textiles.
- **Sidebar:** Midnight Navy (`#1e1b4b`) - Extremely sleek and grounds the application.
- **Background:** Soft Cotton (`#fafaf9`) - Warmer than sterile gray, reducing eye strain for daily operators.
- **Accent:** Copper/Gold (`#b45309`) - For warnings or highlights, representing brass machinery parts.

### 2. Weaver's Earth
*Inspired by natural yarns, organic dyes, and traditional handlooms.*
- **Primary:** Rich Terracotta (`#c2410c`) - Vibrant, energetic, and completely unique for an ERP.
- **Sidebar:** Deep Charcoal (`#292524`) - A warm, earthy dark mode for the navigation.
- **Background:** Linen (`#f5f5f4`) - A clean, natural off-white.
- **Accent:** Olive Green (`#4d7c0f`) - Used for success states and active elements.

### 3. Silk & Sapphire
*A highly modern, technical, and premium aesthetic fitting a fast-paced factory.*
- **Primary:** Vibrant Teal (`#0f766e`) - Sharp, modern, and highly legible.
- **Sidebar:** Slate Black (`#0f172a`) - High contrast and standard in modern SaaS.
- **Background:** Ice Blue (`#f8fafc`) - Crisp and clean.
- **Accent:** Sapphire Blue (`#0369a1`) - For secondary buttons and data grid headers.

> [!IMPORTANT]
> **User Review Required:** Please let me know which of the 3 themes you prefer (or if you want to mix elements from them). I will apply the chosen theme to `global.css` tomorrow morning.

---

## 🏗️ Upcoming Implementation Sequence

We will tackle the remaining ~60% of the frontend in the following logical order, ensuring data flows correctly from inventory to production to billing.

### Phase 1: Inventory Management
1. **Cone Stock Page**
   - **Features:** View total stock per color, Log incoming yarn, View transaction history.
   - **Components:** Top-level metrics cards (Total KGs), Stock grid, Add Stock Modal.
2. **Towel Stock Page**
   - **Features:** View finished towel stock by Type and Color.
   - **Components:** Grouped DataGrids, Manual adjustment capabilities (if supported by API).

### Phase 2: Core Operations
3. **Production Entry Page**
   - **Features:** The heart of the ERP. Operators will log daily towel production against specific Warps/Machines.
   - **Components:** Complex form with cascading dropdowns (Warp -> defaults to Worker/Machine). Will heavily utilize React Hook Form for validation.
4. **Invoice Generation**
   - **Features:** Convert completed production/stock into Sales Invoices.
   - **Components:** Multi-step or large complex form. Will include dynamic line items (Towel Type + Quantity -> auto-calculates Price based on Customer Rates). PDF download integration.

### Phase 3: Financials
5. **Customer Payments**
   - **Features:** Log incoming payments against customer balances.
   - **Components:** Payment entry modal, receipt history grid.
6. **Worker Payments**
   - **Features:** Log salary/wage payouts against accumulated piece-rate earnings.
   - **Components:** Payout modal, payment history grid.

### Phase 4: Insights & Polish
7. **Dashboard Widgets**
   - **Features:** High-level metrics (Total pending balances, active warps, today's production).
   - **Components:** Recharts integration for visual trends (e.g., 7-day production bar chart).
8. **Reports**
   - **Features:** Deep data exports.
   - **Components:** Date-range pickers, CSV/PDF export buttons.

## Verification Plan
After implementing each phase, I will:
- Verify the UI layout against the new Tailwind theme.
- Test form validation boundaries (e.g., preventing negative production entries).
- Ensure the Zustand stores and Axios interceptors gracefully handle any API errors during these complex multi-step flows.
