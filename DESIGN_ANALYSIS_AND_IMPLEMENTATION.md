# Stockwise — Design Analysis & Main Screens Architecture

## Executive Summary

Based on the Product Design Specification (`stock_management_system_design.md`), **Stockwise** has been engineered as a high-precision, calm, and practical web application for multi-user inventory and sales management. The design rejects decorative gimmicks (oversized gradients, glassmorphism, decorative charts, artificial complexity) in favor of clear business numbers, dependable tables, fast workflows, and transparent audit trails.

The application has been implemented in `E:\SMS` with three core production files:
1. **`index.html`** — Accessible semantic markup containing all main screens, navigation bars, modals, drawers, and print templates.
2. **`styles.css`** — CSS architecture implementing the four core brand color tokens, typography scales, responsive layouts (desktop, tablet, mobile), and print stylesheets.
3. **`app.js`** — Client-side reactive state management with localStorage persistence, automated stock deduction, atomic sale transactions, audit logs, dynamic SVG line charts, POS speed terminal, and CSV export.

---

## 1. Color Palette & Typography Implementation

The color system strictly follows Section 3 of the design specification:

| Token | Hex Value | Implemented Application |
|---|---|---|
| **Primary / Deep Navy** | `#071B2B` | Left persistent sidebar, top-level headings, primary text, high-contrast modal backdrops, chart tooltips |
| **Brand Teal** | `#167D8D` | Primary action buttons (`Record Sale`, `Stock In`, `Save`), active navigation indicators, key KPI figures, chart series lines |
| **Pale Aqua** | `#B9E4E8` | Selected state highlights, subtle badge fills, chart area gradient fills, informational callouts |
| **Light Neutral** | `#EEEEEE` | Application background base, table header backgrounds, subtle separators, input backings |
| **Content Cards** | `#FFFFFF` | Crisp white cards with `1px solid #E2E8F0` border and `8px` corner radius |

### Typography Scale (Section 4)
- **Font Family**: Inter, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif
- **Page Titles**: 24px–28px semibold (`#071B2B`, letter-spacing: `-0.02em`)
- **Card/Section Titles**: 16px–18px semibold
- **Body Text**: 14px–15px (`#475569`)
- **Table Text**: 14px regular (`#475569`), numbers right-aligned
- **Controls & Inputs**: 40px–44px height for comfortable touch targets on tablet and mobile

---

## 2. Main Screens Architecture & Features

### Screen 1: Overview Dashboard (Section 6.2)
- **4 Key KPI Summary Cards**:
  1. *Sales Today*: Real-time revenue with day-over-day percentage comparison (`+$1,420.50`, `+12.4%`).
  2. *Orders Today*: Count of completed checkouts (`18 orders`).
  3. *Gross Profit*: Revenue minus direct cost of goods sold (`$495.20`, `34.8% margin`).
  4. *Low-Stock Items*: Items needing immediate reorder (`4 items`, alert styling).
- **Quick Action Strip**: Immediate access to `Add Product`, `Record Sale`, `Stock In`, `Stock Adjustment`, and `View Reports`.
- **Sales Trend Line Chart**: Clean SVG line chart with Daily (7d), Weekly (4w), and Monthly (6m) view toggles, grid lines, readable axis labels, interactive hover tooltips, and period total summaries.
- **Low-Stock Reminders List**: Real-time table displaying item thumbnail, name, SKU, available stock badge, reorder threshold, and direct one-click "Stock In" trigger.
- **Recent Sales List**: Displays receipt ID, time, items count, total, and payment method badge.

### Screen 2: Products Catalog (Section 6.3 & 6.4)
- **Search & Multi-Filters**: Instant live search (name, SKU, barcode), category dropdown, stock status filter (*In Stock*, *Low Stock*, *Out of Stock*, *Inactive*), and supplier filter with one-click "Clear Filters".
- **Data Table**: Displays product image initial, name, supplier, SKU code, category, cost price, selling price, available units, status badge with color dot + text, and action buttons (*Details*, *Edit*, *+ Stock*).
- **Column Sorting**: Sortable by Name, Cost Price, Selling Price, and Stock level.
- **CSV Data Exchange**: Includes **Export Products CSV** and **Import CSV** buttons.
- **Add / Edit Product Modal**: Full form with Name, Category, SKU, Supplier, Cost Price, Selling Price (with real-time gross margin calculation helper), Opening Stock, Low-stock Alert Threshold, and Description.

### Screen 3: Product Details Drawer (Section 6.5)
- Slides out smoothly from the right on product selection without navigating away from context.
- Summarizes Available Stock, Total Stock Value ($Qty × Cost), Cost vs Selling Price, and Gross Margin %.
- Displays audit log of recent stock movements specifically for this item.
- Shows previous sales receipts containing this product.
- Direct actions: *Stock In*, *Adjust Count*, and *Edit Details*.

### Screen 4: Inventory & Movements Audit Trail (Section 6.6)
- **Inventory Valuation Cards**: Total Stock Units (1,248), Total Stock Cost Value ($24,180.00), Total Retail Potential ($39,450.00), and Attention Required (4 items).
- **Distinct Operations**:
  - **Stock In**: Receive shipments from suppliers with reference # and quantity.
  - **Stock Adjustment**: Physical audit correction with **mandatory reason** (Physical Count Correction, Damaged/Expired, Loss/Theft, Supplier Return).
  - **Stock Out**: Non-sale removal with mandatory notes.
- **Comprehensive Audit Table**: Logs timestamp, product name, movement type, quantity change (+/-), remaining stock balance, audit reason, reference number, and user who performed the operation.
- **Negative Stock Prevention**: Prevents stock from becoming negative when the store rule is activated.

### Screen 5: Speed-Optimized POS / Record a Sale (Section 6.7)
- Dual-pane layout engineered for speed:
  - **Catalog Pane**: Instant search input (auto-focused), category pills, and click-to-add product cards showing live available stock.
  - **Cart & Tender Pane**: Selected customer (Walk-in or registered), line items list with +/- quantity adjustments, live stock limit validation, line totals, and instant remove.
- **Calculations**: Live Subtotal, Discount input ($), Tax calculation (configurable %), and prominent Grand Total.
- **Payment Method Selection**: Cash, Card, Bank Transfer.
- **Atomic Transaction**: Deducts stock, writes audit movement entries, links customer purchase records, and triggers printable receipt.
- **Printable Receipt Modal**: Courier-style clean receipt layout with store header, receipt #, date/time, cashier, customer, line items, breakdown, tax, and print button (`@media print` optimized).

### Screen 6: Sales History & Returns (Section 6.8)
- Searchable transaction history table by receipt ID or customer name.
- Filters by payment method and order status (*Completed*, *Returned*).
- **Process Return Modal**: Supports full or partial line-item returns, required return reason (*Customer Changed Mind*, *Defective/Damaged*, *Wrong Item Sold*), refund amount calculation, and an optional checkbox to *Restore item to sellable inventory*.

### Screen 7: Purchases & Suppliers (Section 6.9)
- **Suppliers Directory**: Tracks vendor company name, primary contact person, phone number, email, address, and delivery notes.
- **Purchase Orders**: Tracks purchase order number, date, vendor, items summary, total purchase cost, and receiving status (*Received* vs *Pending*).
- **New Purchase Modal**: Dynamic multi-line item creator with auto-receive option that increments inventory automatically upon creation.

### Screen 8: Operating Expenses (Section 6.10)
- Financial balance strip comparing Sales Revenue vs COGS vs Operating Expenses vs Estimated Net Profit.
- Operating expense logging across categories: *Logistics & Delivery*, *Packaging & Bags*, *Rent & Utilities*, *Advertising & Marketing*, and *Office & Maintenance*.
- Full audit log of business costs.

### Screen 9: Reports & Analytics (Section 6.11)
- **Date Presets**: *Today*, *Yesterday*, *This Week*, *Last Week*, *This Month*, *Last Month*.
- **Executive Metrics**: Total Sales Revenue, Completed Transactions Count, Average Sale Value, and Gross Margin %.
- **Top Products Performance**: Horizontal bar chart visualizing top revenue-generating and highest-volume products.
- **Payment Methods Distribution**: Breakdown of revenue across Cash, Card, and Bank Transfer.
- **Formal Profit & Loss Statement**: Structured P&L table showing Gross Sales, COGS, Gross Profit, Operating Expenses, and Estimated Net Profit.
- Print-friendly layout and CSV export.

### Screen 10: Store Settings & Data Isolation (Section 6.12)
- Store profile configuration: Store name, business type, currency selector (`USD $`, `EUR €`, `GBP £`, `PKR ₨`, `INR ₹`, `CAD $`, `AUD $`), and timezone.
- Tax rules: Tax calculation toggle and default tax percentage rate.
- Inventory rules: Prevent negative stock enforcement toggle.
- Team access & roles: Owner and Cashier/Staff management.
- Complete data backup: Download entire store database in JSON format and demo data reset option.

---

## 3. How to Launch and Test

1. **Directly in Browser**:
   Open `E:\SMS\index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari).
2. **Via Local HTTP Server**:
   Run in terminal:
   ```powershell
   python -m http.server 8080
   ```
   Then open `http://localhost:8080` in your web browser.

All data changes (adding products, recording sales, adjusting stock, logging expenses) persist instantly in your browser's `localStorage`.
