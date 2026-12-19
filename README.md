# Stockwise — Multi-User Cloud Stock Management System

A production-grade, enterprise-ready Stock Management System built with **React, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, and Google Cloud Firebase (Authentication & Cloud Firestore)**.

---

## 🎨 Design System & Visual Palette

Strict adherence to the corporate design specifications:
- **Primary Dark Navy**: `#071B2B` (Sidebar, titles, primary badges)
- **Teal**: `#167D8D` (Primary action buttons, active navigation indicators, key metrics)
- **Light Cyan**: `#B9E4E8` (Card highlights, information callouts, focus rings)
- **Light Background**: `#EEEEEE` (Clean, distraction-free neutral canvas)
- **Currency**: Pakistani Rupee (`₨` / `PKR`) by default
- **Timezone**: `Asia/Karachi` (GMT+5)

---

## 🚀 Key Modules & Capabilities

### 1. Persistent 13-Item Navigation Sidebar
1. **Overview / Dashboard**: 8 real-time KPI metrics, daily sales timeline chart, category revenue breakdown, low-stock alerts, and recent sales feed.
2. **Products**: Complete catalog with SKU, barcode, unit cost, selling price, profit-per-unit, stock status badges, add/edit modal, search, and CSV export.
3. **Categories**: Category manager with item count tracking and safe deletion protection (prevents deleting categories still referenced by active products).
4. **Inventory**: Stock valuation metrics, manual adjustments with mandatory reason logging, damaged stock recording, and complete audit movement history.
5. **Sales**: Invoice register, payment status badges (Paid, Partial, Unpaid), invoice view modal with line-item snapshots, and CSV export.
6. **Purchases (Procurement)**: Vendor purchase order creation, automatic line-item cost tracking, and single-click "Receive Goods" atomic inventory increment.
7. **Returns**: Sales return management, reason tracking, refund calculation, and optional automatic inventory restock.
8. **Customers Directory**: Client contact profiles, delivery addresses, purchase history tracking, and direct CRM notes.
9. **Suppliers Directory**: Wholesaler and distributor directory with contact persons, terms, and active status toggling.
10. **Expenses**: Operating expenses tracking (rent, electricity, salaries, transport, marketing) with category breakdown.
11. **Reports (P&L & Analytics)**: Statement of Profit & Loss (Gross Sales, COGS, Gross Profit, Expenses, Net Profit, Gross Margin %), interactive Recharts visualizations, date-range filters (Today, 7D, 30D, Month, Custom), and printable statements.
12. **Team Members**: Role-based access control (`owner`, `admin`, `manager`, `staff`, `viewer`) with Firebase UID invitation and instant permission assignment.
13. **Settings & Governance**: Business metadata (currency, timezone, alert threshold), immutable audit log viewer, and cloud architecture telemetry.

### 2. Built-in Speed POS Terminal
- Instant keyboard shortcut and floating header button.
- Real-time barcode/name filtering.
- Quick product selection with stock count verification.
- Flexible payment methods (Cash, Card, Bank Transfer, EasyPaisa, JazzCash).
- Real-time customer assignment and discount/tax calculations.
- Printable thermal receipt modal.

### 3. Concurrency-Safe Atomic Transactions
- **Oversell Prevention**: Sales utilize Firestore `runTransaction` to verify on-hand quantity before deducting stock.
- **Stock Movement Ledger**: Every addition, deduction, return, adjustment, and damage logs a permanent record in `businesses/{id}/stockMovements`.
- **Historical Snapshots**: Sales and purchase order line items capture product name, SKU, and unit costs at time of sale to maintain tamper-proof historical reporting.

---

## 🗄️ Cloud Firestore Schema Architecture

```
users/{userId}
  ├── fullName, email, phone, photoURL, activeBusinessId, createdAt, updatedAt

businesses/{businessId}
  ├── name, ownerId, currency ("PKR"), timezone ("Asia/Karachi"), address, phone, lowStockThreshold
  │
  ├── members/{userId}          (role: owner | admin | manager | staff | viewer, permissions, status)
  ├── categories/{categoryId}   (name, description, isActive)
  ├── products/{productId}       (name, sku, barcode, costPrice, sellingPrice, quantity, lowStockThreshold, unit)
  ├── stockMovements/{moveId}   (productId, type, quantityChange, quantityBefore, quantityAfter, unitCost, reason)
  ├── sales/{saleId}            (saleNumber, customerId, subtotal, discount, tax, total, amountPaid, balanceDue)
  │    └── items/{itemId}       (productId, productName, sku, quantity, unitPrice, unitCost, lineTotal)
  ├── payments/{paymentId}      (saleId, amount, method, receivedBy, paidAt)
  ├── purchases/{purchaseId}    (purchaseNumber, supplierId, subtotal, total, amountPaid, status: pending | received)
  │    └── items/{itemId}       (productId, productName, sku, quantity, unitCost, lineTotal)
  ├── returns/{returnId}        (returnNumber, saleId, reason, refundAmount, status)
  │    └── items/{itemId}       (productId, quantity, refundAmount, restock)
  ├── customers/{customerId}    (name, phone, email, address, totalPurchases, totalSpent)
  ├── suppliers/{supplierId}    (name, phone, email, address, notes, isActive)
  ├── expenses/{expenseId}      (title, category, amount, paymentMethod, expenseDate)
  └── auditLogs/{logId}         (actorId, actorName, action, entityType, entityId, summary, createdAt)
```

---

## ⚙️ Setup & Configuration

### 1. Environment Configuration
Create a `.env` file in the root directory (based on `.env.example`):
```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project-id.appspot.com"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
```

### 2. Install Dependencies & Run Development Server
```powershell
npm.cmd install
npm.cmd run dev
```

### 3. Run Automated Tests
```powershell
npm.cmd test
```

### 4. Deploying Firestore Security Rules & Composite Indexes
The repository includes production-ready security rules (`firestore.rules`) with complete role-based permission checks and composite indexes (`firestore.indexes.json`):
```powershell
firebase deploy --only firestore:rules,firestore:indexes
```

---

## 🛡️ Role-Based Access Control (RBAC) Matrix

| Permission / Action | Owner | Admin | Manager | Staff / Cashier | Viewer |
|:-------------------|:-----:|:-----:|:-------:|:---------------:|:------:|
| Manage Business & Settings | ✅ | ✅ | ❌ | ❌ | ❌ |
| Invite & Manage Team Members | ✅ | ✅ | ❌ | ❌ | ❌ |
| View Financial P&L Reports | ✅ | ✅ | ✅ | ❌ | ❌ |
| Product & Inventory Management | ✅ | ✅ | ✅ | Read Only | Read Only |
| Record Purchases & Goods Inward | ✅ | ✅ | ✅ | ❌ | ❌ |
| Point-of-Sale (Create Sales) | ✅ | ✅ | ✅ | ✅ | ❌ |
| Record Expenses | ✅ | ✅ | ✅ | ❌ | ❌ |
| Process Returns & Refunds | ✅ | ✅ | ✅ | ❌ | ❌ |
