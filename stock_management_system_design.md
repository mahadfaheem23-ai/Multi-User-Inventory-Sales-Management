# Stockwise --- Stock & Sales Management

## Product Design Specification

**Document type:** UI/UX design brief for a web application\
**Product:** Multi-user online inventory and sales management system\
**Design principle:** Practical, calm, clear, and fast to learn\
**Primary users:** Small shop owners, online sellers, wholesalers, and
small teams

------------------------------------------------------------------------

## 1. Product vision

Build a straightforward web app where each user creates an account,
manages their own products and stock, records sales and expenses, and
understands business performance through useful reports.

The interface should feel like a reliable business tool---not a flashy
startup landing page. Prefer clear labels, familiar tables, restrained
color, readable numbers, and short workflows. Avoid oversized gradients,
glass effects, decorative charts, unnecessary animations, and generic
AI-style dashboard layouts.

## 2. Design goals

-   Make common tasks---adding stock, recording a sale, and checking low
    stock---quick to find.
-   Show important business numbers without forcing users to interpret
    complicated charts.
-   Keep product and transaction records searchable and easy to edit.
-   Give each account private data, with room for future staff roles.
-   Work well on desktop, tablet, and mobile.
-   Use plain language and explain empty states with a useful next
    action.

## 3. Color system

Use only the supplied palette as the core brand palette. Neutrals may be
used for borders, surfaces, and text where necessary.

  -----------------------------------------------------------------------
  Token                   Hex                     Intended use
  ----------------------- ----------------------- -----------------------
  Primary / deep navy     `#071B2B`               Sidebar, page titles,
                                                  primary text,
                                                  high-contrast areas

  Brand teal              `#167D8D`               Primary buttons, active
                                                  navigation, links,
                                                  chart series

  Pale aqua               `#B9E4E8`               Selected states, subtle
                                                  highlights, secondary
                                                  chart fills

  Light neutral           `#EEEEEE`               App background, table
                                                  header backgrounds,
                                                  separators
  -----------------------------------------------------------------------

### Usage rules

-   Main app background: `#EEEEEE` or a very light neutral surface.
-   Main content cards: white, with a thin neutral border.
-   Sidebar: `#071B2B`; active item can use a restrained teal indicator
    or teal-tinted background.
-   Primary action: `#167D8D` with white text.
-   Soft information areas: pale aqua used sparingly.
-   Do not use pale aqua for small text on a light background.
-   Use semantic success, warning, and error colors only when needed for
    status; do not replace the core palette with a rainbow.
-   Maintain accessible text contrast. Never communicate status by color
    alone; pair it with a label or icon.

## 4. Visual direction

**Overall feel:** compact, orderly, familiar, and dependable.

-   Typography: use a legible sans-serif such as Inter, system UI, or a
    similar available font.
-   Page title: 24--28 px, semibold.
-   Section title: 16--18 px, semibold.
-   Body: 14--16 px.
-   Table text: 14 px; avoid making dense tables too small.
-   Buttons and inputs: 40--44 px high for comfortable use.
-   Card corners: 8--10 px; avoid pill-shaped containers everywhere.
-   Borders: subtle 1 px neutral borders.
-   Shadows: minimal or none; use borders and spacing to separate
    content.
-   Icons: consistent simple line icons, always paired with text where
    the meaning may be unclear.
-   Motion: brief transitions only for menus, dialogs, and feedback. No
    animation for decoration.
-   Numbers: align amounts and quantities consistently; format currency
    based on the account's selected currency.

## 5. Information architecture

### Main navigation

1.  **Overview** --- key numbers, sales trend, low-stock reminders,
    recent activity.
2.  **Products** --- product list, product details, categories, stock
    levels.
3.  **Inventory** --- stock in, stock adjustments, movement history,
    low-stock list.
4.  **Sales** --- record sale, sales list, order/receipt details,
    returns.
5.  **Purchases** --- suppliers, stock purchases, purchase history.
6.  **Expenses** --- operating expenses and expense categories.
7.  **Reports** --- daily, weekly, monthly, custom date range, product
    and inventory reports.
8.  **Customers** --- optional customer records and purchase history.
9.  **Settings** --- profile, business details, currency, tax
    preferences, team access, data export.

Use a left sidebar on desktop. On small screens, use a compact top bar
and a clearly labeled menu. Keep the **Add Product** and **Record Sale**
actions easy to reach.

## 6. Main screens

### 6.1 Sign up, login, and onboarding

**Sign up fields** - Full name - Email or phone - Password - Confirm
password

**Login** - Email or phone - Password - Show/hide password - Forgot
password - Clear error messages

**First-time setup** 1. Enter business/store name. 2. Choose business
type (optional). 3. Choose currency and timezone. 4. Add the first
product or import products from CSV. 5. Show a short checklist that can
be completed later.

Do not ask for every setting during sign-up. Let the user reach the app
quickly.

### 6.2 Overview dashboard

Start with the information an owner needs to act on today.

**Top bar** - Current page title - Date range selector - Search -
Notifications - Profile menu

**Summary cards** - Sales today - Orders/sales today - Gross profit
(only if cost prices are available) - Products low in stock

Each card should show a clear value, a short label, and a comparison
only when the comparison period is valid. Never show invented example
metrics as real account data.

**Sales chart** - Line chart for sales amount over time. - Period
options: Daily, Weekly, Monthly, Custom. - Clear axes, readable date
labels, and a tooltip with date, sales amount, and number of sales. -
Add a small total for the selected period. - Provide an empty state when
there is no sales history.

**Below the chart** - Low-stock items with current quantity and reorder
level. - Recent sales with date, receipt/order number, item count, and
total. - Quick actions: Add Product, Record Sale, Stock In, View
Reports.

Avoid filling the page with many cards. Prioritize actions and
exceptions over decoration.

### 6.3 Products list

**Page header** - Title: Products - Search by product name, SKU, or
barcode - Filters: category, stock status, supplier - Primary button:
Add Product - Secondary action: Import CSV / Export

**Table columns** - Product (thumbnail + name) - SKU / barcode -
Category - Cost price - Selling price - Available stock - Stock status -
Actions

Allow sorting by name, stock, and price. Keep filters visible when
active and provide a one-click clear option. On mobile, convert each row
into a compact product card or allow horizontal scrolling with the
product name kept visible.

**Stock statuses** - In stock - Low stock - Out of stock - Inactive

Do not rely on color alone for these statuses.

### 6.4 Add / edit product

Keep the form in a single clear page or a well-sized side panel.

**Fields** - Product name (required) - SKU or barcode (optional; support
unique values) - Category - Description (optional) - Cost price -
Selling price - Opening stock / current stock - Low-stock threshold -
Supplier (optional) - Product image (optional) - Variants (optional:
size, color, etc.)

Show field-level validation beside the field. Explain the difference
between cost price and selling price. If a product has variants, track
stock per variant rather than only at product level.

### 6.5 Product details

Show: - Product name, SKU, category, and current status - Available
stock - Cost and selling price - Estimated stock value (quantity × cost
price) - Reorder threshold - Recent stock movements - Recent sales
containing this product

Actions: Edit Product, Stock In, Adjust Stock, Deactivate Product.

Confirm destructive actions and explain their impact. Never silently
delete a product used in past sales; archive/deactivate it instead.

### 6.6 Inventory and stock movement

Provide separate, clearly named actions:

-   **Stock In:** add quantities received from a supplier.
-   **Stock Adjustment:** correct a count after a physical stock check,
    with a required reason.
-   **Stock Out:** record non-sale stock leaving inventory, with a
    reason.
-   **Movement History:** view date, product, quantity change, reason,
    reference, and user.

Each movement should retain an audit record. A normal sale should reduce
stock automatically. Prevent stock from becoming negative by default,
while allowing an owner-controlled setting if the business needs it.

### 6.7 Record a sale

Optimize this screen for speed.

1.  Search or select a product.
2.  Enter quantity.
3.  Add another product if needed.
4.  Review subtotal, discount, tax (if enabled), and final total.
5.  Choose payment method: cash, bank transfer, card, or other.
6.  Optionally select a customer.
7.  Confirm sale and show a receipt.

Show available stock before confirmation. Warn if the requested quantity
exceeds available stock. Make the final total prominent and easy to
verify.

**After saving** - Reduce stock in one transaction. - Save a unique
receipt number and timestamp. - Show a success state with View Receipt
and Record Another Sale actions. - Do not create duplicate sales if the
user double-clicks or retries after a slow connection.

### 6.8 Sales history and returns

**Sales table** - Receipt/order number - Date and time - Customer (if
any) - Items - Payment method - Total - Status - Actions

Filters: date range, payment method, status, and product. Search by
receipt number.

Support full or partial returns with a reason. A return should restore
stock only when the item is actually returned to sellable inventory.
Keep the original sale and return linked for accurate reports.

### 6.9 Purchases and suppliers

Supplier fields: - Supplier/business name - Contact person (optional) -
Phone/email (optional) - Address/notes (optional)

A purchase record should include supplier, date, items, quantities, unit
cost, and total. Confirming received stock should increase inventory.
Keep purchase history so users can review where stock came from and how
costs changed.

### 6.10 Expenses

Record business expenses such as delivery, packaging, rent, utilities,
advertising, or other costs.

Fields: - Expense title - Category - Amount - Date - Payment method
(optional) - Notes or attachment (optional)

Clearly distinguish sales revenue, gross profit, and net profit. Net
profit should account for recorded expenses and should be labeled as an
estimate if some costs are not entered.

### 6.11 Reports and analytics

All reports should use the same date range and timezone rules.

**Date presets** - Today - Yesterday - This week - Last week - This
month - Last month - Custom range

**Report types** 1. Sales summary: sales amount, number of sales,
average sale value. 2. Sales trend: daily/weekly/monthly line chart. 3.
Product performance: quantity sold and sales amount by product. 4.
Inventory report: current quantity, stock value, low/out-of-stock items.
5. Profit report: revenue, cost of goods sold, gross profit, recorded
expenses, estimated net profit. 6. Payment report: totals grouped by
payment method. 7. Returns report: returned items and value.

**Report controls** - Date range selector - Optional product/category
filter - Chart/table toggle where useful - Export CSV; PDF export can be
added if needed - Print-friendly layout

**Chart guidance** - Use a line chart for trends over time. - Use
horizontal bars for top-selling products. - Use a simple table for exact
figures. - Do not use pie charts for many categories. - Include units
and currency in labels and tooltips. - Handle days with no sales
consistently, and distinguish zero sales from missing data.

### 6.12 Profile and settings

-   Personal profile and password
-   Business name and logo
-   Currency and timezone
-   Tax settings (optional and configurable)
-   Low-stock notifications
-   Data export
-   Team members and roles (for plans that support teams)
-   Account deletion and data-retention information

Changing currency should not silently reinterpret historic transactions.
Store the currency used on each transaction.

## 7. Useful features to include

### Essential for the first release

-   Search, sort, filters, and pagination
-   SKU/barcode field
-   Low-stock and out-of-stock alerts
-   CSV product import and export
-   Printable/shareable receipt
-   Sales returns and stock adjustments
-   Supplier and purchase records
-   Daily, weekly, monthly, and custom reports
-   Automatic stock updates from sales and received purchases
-   Secure account separation so users see only their own business data
-   Clear empty, loading, success, and error states

### Good later additions

-   Barcode scanner support using a phone camera or compatible scanner
-   Multiple stores/warehouses
-   Staff accounts with permissions
-   Customer purchase history
-   Product variants and bundles
-   Recurring expenses
-   Scheduled report emails
-   Offline draft sale with safe synchronization
-   Optional data backup and restore

Do not add all advanced features to the first screen. Keep advanced
settings out of the main daily workflow.

## 8. Core user journeys

### Add a product

Products → Add Product → Enter name, price, and stock → Save → Product
appears in the list.

### Receive stock

Inventory → Stock In → Select product → Enter quantity and cost →
Confirm → Stock increases and movement is recorded.

### Record a sale

Sales → Record Sale → Add products and quantities → Review total →
Confirm → Stock decreases → Receipt appears.

### Check monthly performance

Reports → This Month → Review sales trend and summary → Compare with
previous month (if enabled) → Export report.

### Reorder low stock

Overview or Inventory → Low Stock → Open product → Check recent movement
→ Stock In or create a purchase record.

## 9. UX rules and microcopy

-   Use action labels such as **Add Product**, **Record Sale**, **Stock
    In**, and **Export CSV**.
-   Avoid vague labels such as "Manage," "Proceed," or "Submit" when a
    specific action is possible.
-   Put errors next to the field that needs correction.
-   Confirm only actions that are destructive or financially
    consequential.
-   Use undo where safe, especially for accidental stock adjustments.
-   Show the last updated time where data may take time to sync.
-   Provide useful empty states, e.g. "No sales for this period. Record
    a sale to start your report."
-   Keep currency, date, and quantity formats consistent throughout the
    app.
-   Use confirmation dialogs for returns and stock corrections, with the
    exact quantity and effect stated.
-   Do not use fake urgency, celebratory confetti, or decorative copy in
    a business tool.

## 10. Responsive behavior

**Desktop** - Persistent left navigation - Tables with filters and bulk
actions - Dashboard chart and summary cards in a balanced grid

**Tablet** - Collapsible navigation - Two-column forms where
comfortable - Keep primary actions visible

**Mobile** - Compact navigation and page header - One-column forms -
Large touch targets - Product search and Record Sale remain easy to
reach - Tables become cards or carefully designed horizontal-scroll
views - Charts remain readable without tiny labels

## 11. Accessibility and usability

-   Keyboard navigation for all controls
-   Visible focus states
-   Proper labels for form fields
-   Sufficient color contrast
-   Icons have accessible names
-   Status includes text, not just color
-   Charts include a data table or text summary
-   Dialogs can be closed and navigated by keyboard
-   Do not use placeholder text as the only field label

## 12. Data and business rules

These rules are part of the design because they affect what users see.

-   Every user account is isolated by business/account ID; users cannot
    access another business's records.
-   Each product has a stable internal ID. SKU/barcode uniqueness should
    be scoped to the business unless a global catalog is intentionally
    added.
-   A sale, its line items, payment details, and stock deductions must
    save consistently as one logical operation.
-   Stock changes should be stored as movements, not only as overwritten
    quantities.
-   Past sales must preserve the price and product description used at
    the time of sale.
-   Returns must link to the original sale and record returned quantity
    and refund value.
-   Profit figures must clearly define which costs are included.
-   Reports should calculate from saved transactions, not from manually
    typed dashboard totals.
-   Record timestamps consistently and display them in the business's
    selected timezone.
-   Restrict sensitive actions by role when team access is introduced.
-   Keep audit information for stock corrections, returns, and important
    account changes.

## 13. Suggested first-release scope

Build these first: 1. Authentication and business profile 2. Product
CRUD and categories 3. Stock movements and low-stock warnings 4. Sale
entry, receipt, and sales history 5. Daily/weekly/monthly/custom sales
reports 6. Product performance and inventory reports 7. CSV
import/export 8. Responsive layout, validation, and account data
isolation

Add purchases, expenses, staff roles, barcode scanning, and
multi-warehouse support in later iterations if delivery time is limited.

## 14. Design acceptance checklist

-   [ ] A first-time user can add a product without assistance.
-   [ ] A user can record a basic sale in a short, clear flow.
-   [ ] A completed sale reduces stock exactly once.
-   [ ] Low-stock items are easy to find.
-   [ ] Daily, weekly, monthly, and custom reports use the selected date
    range correctly.
-   [ ] Charts have readable labels and a table/text alternative.
-   [ ] Users can search and filter products and sales.
-   [ ] Product import/export handles validation errors clearly.
-   [ ] The interface works on desktop and mobile.
-   [ ] The four supplied brand colors are used consistently.
-   [ ] No screen relies on decorative gradients, excessive cards, or
    unexplained icons.
-   [ ] Users cannot see another account's inventory or sales.
-   [ ] Returns and stock corrections leave an understandable audit
    trail.

------------------------------------------------------------------------

## Final design principle

Make the next useful action obvious. Keep the dashboard calm, make
records easy to search, and make every stock or sales change traceable.
A user should be able to understand the system without training or a
long tutorial.
