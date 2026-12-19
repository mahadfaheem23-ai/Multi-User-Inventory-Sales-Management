/**
 * Stockwise — Stock & Sales Management System
 * Production-ready Web Application Logic
 * Adheres strictly to the Product Design Specification (stock_management_system_design.md)
 */

(function () {
  'use strict';

  // -------------------------------------------------------------
  // 1. DATA INITIALIZATION & LOCAL STORAGE PERSISTENCE
  // -------------------------------------------------------------
  const STORAGE_KEY = 'stockwise_app_state_v1';

  const DEFAULT_SETTINGS = {
    storeName: 'Metro Goods & Co.',
    businessType: 'retail',
    currency: 'USD',
    currencySymbol: '$',
    timezone: 'UTC+5',
    enableTax: true,
    taxRate: 5.0,
    preventNegativeStock: true,
    currentUser: {
      name: 'John Doe',
      email: 'john@metrogoods.com',
      role: 'Owner'
    },
    onboardingDismissed: false
  };

  const DEFAULT_PRODUCTS = [
    { id: 'prod_1', name: 'Organic Ethiopian Coffee 250g', sku: 'COF-ETH-250', category: 'Beverages', costPrice: 6.00, sellingPrice: 11.50, stock: 24, reorderThreshold: 10, supplier: 'Apex Distribution', status: 'in_stock', description: 'Single origin medium roast Arabica beans.' },
    { id: 'prod_2', name: 'Artisan Matcha Green Tea 100g', sku: 'TEA-MAT-100', category: 'Beverages', costPrice: 8.50, sellingPrice: 16.00, stock: 18, reorderThreshold: 8, supplier: 'Apex Distribution', status: 'in_stock', description: 'Ceremonial grade pure Uji matcha.' },
    { id: 'prod_3', name: 'Dark Chocolate Almond Crunch 120g', sku: 'SNK-CHO-120', category: 'Snacks & Bakery', costPrice: 2.20, sellingPrice: 4.50, stock: 4, reorderThreshold: 15, supplier: 'Golden Harvest Supplies', status: 'low_stock', description: '70% dark cocoa with roasted California almonds.' },
    { id: 'prod_4', name: 'Cold Pressed Extra Virgin Olive Oil 500ml', sku: 'PNT-OIL-500', category: 'Pantry & Cooking', costPrice: 9.00, sellingPrice: 15.50, stock: 32, reorderThreshold: 12, supplier: 'Prime Retail Imports', status: 'in_stock', description: 'First cold pressing from Mediterranean olives.' },
    { id: 'prod_5', name: 'Organic Wildflower Honey 400g', sku: 'PNT-HNY-400', category: 'Pantry & Cooking', costPrice: 5.40, sellingPrice: 9.80, stock: 3, reorderThreshold: 10, supplier: 'Golden Harvest Supplies', status: 'low_stock', description: 'Unfiltered raw floral honey.' },
    { id: 'prod_6', name: 'Bamboo Dish Sponge (3-Pack)', sku: 'HOU-SPN-003', category: 'Household', costPrice: 1.80, sellingPrice: 4.00, stock: 45, reorderThreshold: 20, supplier: 'Prime Retail Imports', status: 'in_stock', description: 'Eco-friendly biodegradable sponges.' },
    { id: 'prod_7', name: 'Botanical Lavender Hand Wash 300ml', sku: 'PC-LAV-300', category: 'Personal Care', costPrice: 3.50, sellingPrice: 7.50, stock: 2, reorderThreshold: 8, supplier: 'Apex Distribution', status: 'low_stock', description: 'Naturally scented moisturising soap.' },
    { id: 'prod_8', name: 'Himalayan Pink Salt Grinder 200g', sku: 'PNT-SLT-200', category: 'Pantry & Cooking', costPrice: 2.10, sellingPrice: 4.20, stock: 50, reorderThreshold: 15, supplier: 'Prime Retail Imports', status: 'in_stock', description: 'Pure mineral crystal grinder.' },
    { id: 'prod_9', name: 'Whole Grain Sourdough Crackers', sku: 'SNK-CRK-150', category: 'Snacks & Bakery', costPrice: 2.80, sellingPrice: 5.20, stock: 1, reorderThreshold: 12, supplier: 'Golden Harvest Supplies', status: 'low_stock', description: 'Naturally fermented sea salt baked crackers.' },
    { id: 'prod_10', name: 'Organic Oat Milk Barista 1L', sku: 'BEV-OAT-1000', category: 'Beverages', costPrice: 2.30, sellingPrice: 4.50, stock: 0, reorderThreshold: 15, supplier: 'Apex Distribution', status: 'out_of_stock', description: 'Creamy plant-based milk formulated for steaming.' },
    { id: 'prod_11', name: 'Biodegradable Trash Bags 30L (20ct)', sku: 'HOU-TRB-030', category: 'Household', costPrice: 4.00, sellingPrice: 7.80, stock: 28, reorderThreshold: 10, supplier: 'Prime Retail Imports', status: 'in_stock', description: 'Plant-based certified compostable liners.' },
    { id: 'prod_12', name: 'French Roast Coffee Beans 500g', sku: 'COF-FRN-500', category: 'Beverages', costPrice: 8.00, sellingPrice: 15.00, stock: 16, reorderThreshold: 8, supplier: 'Apex Distribution', status: 'in_stock', description: 'Dark intense roast with smokey notes.' },
    { id: 'prod_13', name: 'Organic Black Chia Seeds 250g', sku: 'PNT-CHI-250', category: 'Pantry & Cooking', costPrice: 3.20, sellingPrice: 6.00, stock: 22, reorderThreshold: 10, supplier: 'Golden Harvest Supplies', status: 'in_stock', description: 'Rich in omega-3 and dietary fiber.' },
    { id: 'prod_14', name: 'All-Natural Citrus Dish Liquid 500ml', sku: 'HOU-DSH-500', category: 'Household', costPrice: 2.50, sellingPrice: 5.00, stock: 38, reorderThreshold: 12, supplier: 'Prime Retail Imports', status: 'in_stock', description: 'Plant-derived grease cutter.' },
    { id: 'prod_15', name: 'Herbal Chamomile Blossom Tea 50ct', sku: 'TEA-CHM-050', category: 'Beverages', costPrice: 3.00, sellingPrice: 6.50, stock: 26, reorderThreshold: 10, supplier: 'Apex Distribution', status: 'in_stock', description: 'Caffeine-free relaxing herbal infusion.' },
    { id: 'prod_16', name: 'Roasted Salted Pistachios 200g', sku: 'SNK-PST-200', category: 'Snacks & Bakery', costPrice: 4.80, sellingPrice: 9.00, stock: 14, reorderThreshold: 8, supplier: 'Golden Harvest Supplies', status: 'in_stock', description: 'California grown dry-roasted pistachios.' },
    { id: 'prod_17', name: 'Raw Shea Butter Nourishing Soap', sku: 'PC-SOAP-100', category: 'Personal Care', costPrice: 1.90, sellingPrice: 4.20, stock: 35, reorderThreshold: 12, supplier: 'Apex Distribution', status: 'in_stock', description: 'Handcrafted cold process botanical soap.' },
    { id: 'prod_18', name: 'Pure Maple Syrup Grade A 250ml', sku: 'PNT-MPL-250', category: 'Pantry & Cooking', costPrice: 6.50, sellingPrice: 12.00, stock: 19, reorderThreshold: 8, supplier: 'Prime Retail Imports', status: 'in_stock', description: '100% pure Canadian dark maple syrup.' }
  ];

  const DEFAULT_SUPPLIERS = [
    { id: 'sup_1', name: 'Apex Distribution', contactPerson: 'David Miller', phone: '+1 555-0144', email: 'david@apexdist.com', address: 'Warehouse 4B, Industrial Port', notes: 'Lead time 2-3 business days' },
    { id: 'sup_2', name: 'Golden Harvest Supplies', contactPerson: 'Elena Vance', phone: '+1 555-0288', email: 'elena@goldenharvest.com', address: '88 Farmway Blvd, Sector 7', notes: 'Weekly delivery on Tuesdays' },
    { id: 'sup_3', name: 'Prime Retail Imports', contactPerson: 'Tariq Al-Mansoor', phone: '+1 555-0391', email: 'tariq@primetrade.com', address: 'Logistics Park, Bay 12', notes: 'Requires 20% deposit on bulk' }
  ];

  const DEFAULT_CUSTOMERS = [
    { id: 'cust_1', name: 'Sarah Jenkins', phone: '+1 555-4421', email: 'sarah.j@gmail.com', totalPurchases: 14, totalSpent: 420.50, lastPurchase: '2026-11-22' },
    { id: 'cust_2', name: 'Marcus Aurel', phone: '+1 555-8812', email: 'marcus@apexco.org', totalPurchases: 9, totalSpent: 310.00, lastPurchase: '2026-11-21' },
    { id: 'cust_3', name: 'Lina Gomez', phone: '+1 555-9014', email: 'lina@designstudio.io', totalPurchases: 6, totalSpent: 185.00, lastPurchase: '2026-11-20' },
    { id: 'cust_4', name: 'David Zhang', phone: '+1 555-3211', email: 'david.z@outlook.com', totalPurchases: 3, totalSpent: 94.50, lastPurchase: '2026-11-18' }
  ];

  const DEFAULT_SALES = [
    {
      id: 'REC-1048',
      date: '2026-11-22T11:42:00',
      customer: 'Sarah Jenkins',
      items: [
        { productId: 'prod_1', name: 'Organic Ethiopian Coffee 250g', quantity: 2, unitPrice: 11.50, lineTotal: 23.00, costPrice: 6.00 },
        { productId: 'prod_4', name: 'Cold Pressed Extra Virgin Olive Oil 500ml', quantity: 1, unitPrice: 15.50, lineTotal: 15.50, costPrice: 9.00 }
      ],
      subtotal: 38.50,
      discount: 0.00,
      tax: 1.93,
      total: 40.43,
      paymentMethod: 'Card',
      status: 'Completed',
      cashier: 'John Doe'
    },
    {
      id: 'REC-1047',
      date: '2026-11-22T11:15:00',
      customer: 'Walk-in Customer',
      items: [
        { productId: 'prod_2', name: 'Artisan Matcha Green Tea 100g', quantity: 1, unitPrice: 16.00, lineTotal: 16.00, costPrice: 8.50 },
        { productId: 'prod_8', name: 'Himalayan Pink Salt Grinder 200g', quantity: 2, unitPrice: 4.20, lineTotal: 8.40, costPrice: 2.10 }
      ],
      subtotal: 24.40,
      discount: 0.00,
      tax: 1.22,
      total: 25.62,
      paymentMethod: 'Cash',
      status: 'Completed',
      cashier: 'John Doe'
    },
    {
      id: 'REC-1046',
      date: '2026-11-22T10:30:00',
      customer: 'Marcus Aurel',
      items: [
        { productId: 'prod_18', name: 'Pure Maple Syrup Grade A 250ml', quantity: 2, unitPrice: 12.00, lineTotal: 24.00, costPrice: 6.50 },
        { productId: 'prod_16', name: 'Roasted Salted Pistachios 200g', quantity: 1, unitPrice: 9.00, lineTotal: 9.00, costPrice: 4.80 }
      ],
      subtotal: 33.00,
      discount: 3.00,
      tax: 1.50,
      total: 31.50,
      paymentMethod: 'Bank Transfer',
      status: 'Completed',
      cashier: 'John Doe'
    },
    {
      id: 'REC-1045',
      date: '2026-11-22T09:45:00',
      customer: 'Walk-in Customer',
      items: [
        { productId: 'prod_6', name: 'Bamboo Dish Sponge (3-Pack)', quantity: 3, unitPrice: 4.00, lineTotal: 12.00, costPrice: 1.80 },
        { productId: 'prod_14', name: 'All-Natural Citrus Dish Liquid 500ml', quantity: 2, unitPrice: 5.00, lineTotal: 10.00, costPrice: 2.50 }
      ],
      subtotal: 22.00,
      discount: 0.00,
      tax: 1.10,
      total: 23.10,
      paymentMethod: 'Cash',
      status: 'Completed',
      cashier: 'John Doe'
    },
    {
      id: 'REC-1044',
      date: '2026-11-21T17:20:00',
      customer: 'Lina Gomez',
      items: [
        { productId: 'prod_1', name: 'Organic Ethiopian Coffee 250g', quantity: 3, unitPrice: 11.50, lineTotal: 34.50, costPrice: 6.00 }
      ],
      subtotal: 34.50,
      discount: 0.00,
      tax: 1.73,
      total: 36.23,
      paymentMethod: 'Card',
      status: 'Completed',
      cashier: 'John Doe'
    },
    {
      id: 'REC-1043',
      date: '2026-11-21T15:10:00',
      customer: 'Walk-in Customer',
      items: [
        { productId: 'prod_12', name: 'French Roast Coffee Beans 500g', quantity: 1, unitPrice: 15.00, lineTotal: 15.00, costPrice: 8.00 },
        { productId: 'prod_3', name: 'Dark Chocolate Almond Crunch 120g', quantity: 2, unitPrice: 4.50, lineTotal: 9.00, costPrice: 2.20 }
      ],
      subtotal: 24.00,
      discount: 0.00,
      tax: 1.20,
      total: 25.20,
      paymentMethod: 'Cash',
      status: 'Completed',
      cashier: 'John Doe'
    },
    {
      id: 'REC-1042',
      date: '2026-11-21T12:05:00',
      customer: 'Sarah Jenkins',
      items: [
        { productId: 'prod_4', name: 'Cold Pressed Extra Virgin Olive Oil 500ml', quantity: 2, unitPrice: 15.50, lineTotal: 31.00, costPrice: 9.00 }
      ],
      subtotal: 31.00,
      discount: 0.00,
      tax: 1.55,
      total: 32.55,
      paymentMethod: 'Card',
      status: 'Returned',
      cashier: 'John Doe'
    }
  ];

  const DEFAULT_MOVEMENTS = [
    { id: 'mov_1', date: '2026-11-22T11:42:00', productId: 'prod_1', productName: 'Organic Ethiopian Coffee 250g', type: 'Sale', quantityChange: -2, remainingStock: 24, reason: 'Sale deduction', reference: 'REC-1048', user: 'John Doe' },
    { id: 'mov_2', date: '2026-11-22T11:42:00', productId: 'prod_4', productName: 'Cold Pressed Extra Virgin Olive Oil 500ml', type: 'Sale', quantityChange: -1, remainingStock: 32, reason: 'Sale deduction', reference: 'REC-1048', user: 'John Doe' },
    { id: 'mov_3', date: '2026-11-22T10:10:00', productId: 'prod_8', productName: 'Himalayan Pink Salt Grinder 200g', type: 'Stock In', quantityChange: 25, remainingStock: 50, reason: 'Received supplier delivery', reference: 'PO-801', user: 'John Doe' },
    { id: 'mov_4', date: '2026-11-21T16:00:00', productId: 'prod_3', productName: 'Dark Chocolate Almond Crunch 120g', type: 'Adjustment', quantityChange: -3, remainingStock: 4, reason: 'Damaged / Expired Goods', reference: 'ADJ-102', user: 'John Doe' },
    { id: 'mov_5', date: '2026-11-21T14:30:00', productId: 'prod_4', productName: 'Cold Pressed Extra Virgin Olive Oil 500ml', type: 'Return', quantityChange: 2, remainingStock: 33, reason: 'Customer Changed Mind (Restocked)', reference: 'RET-REC-1042', user: 'John Doe' },
    { id: 'mov_6', date: '2026-11-20T09:00:00', productId: 'prod_10', productName: 'Organic Oat Milk Barista 1L', type: 'Stock Out', quantityChange: -5, remainingStock: 0, reason: 'Supplier Return (Quality issue)', reference: 'OUT-99', user: 'John Doe' }
  ];

  const DEFAULT_PURCHASES = [
    { id: 'PO-801', date: '2026-11-20', supplier: 'Prime Retail Imports', itemsSummary: 'Himalayan Pink Salt (25), Bamboo Sponge (30)', totalCost: 106.50, status: 'Received' },
    { id: 'PO-802', date: '2026-11-22', supplier: 'Apex Distribution', itemsSummary: 'Organic Oat Milk (40), Ethiopian Coffee (20)', totalCost: 212.00, status: 'Pending' }
  ];

  const DEFAULT_EXPENSES = [
    { id: 'exp_1', date: '2026-11-22', title: 'Local Courier Delivery Fleet', category: 'Logistics & Delivery', amount: 45.00, paymentMethod: 'Cash', notes: 'Express delivery for morning orders' },
    { id: 'exp_2', date: '2026-11-21', title: 'Biodegradable Packing Tape & Kraft Paper', category: 'Packaging & Bags', amount: 85.00, paymentMethod: 'Card', notes: 'Store packaging replenish' },
    { id: 'exp_3', date: '2026-11-18', title: 'Shop Electricity & Cooling', category: 'Rent & Utilities', amount: 160.00, paymentMethod: 'Bank Transfer', notes: 'Utility bill payment' },
    { id: 'exp_4', date: '2026-11-15', title: 'Store Front Signage & Cleaning', category: 'Office & Maintenance', amount: 65.00, paymentMethod: 'Cash', notes: 'Facility maintenance' },
    { id: 'exp_5', date: '2026-11-10', title: 'Commercial Storefront Rent - Part Share', category: 'Rent & Utilities', amount: 875.00, paymentMethod: 'Bank Transfer', notes: 'Monthly rent portion' }
  ];

  // -------------------------------------------------------------
  // 2. STATE REPOSITORY
  // -------------------------------------------------------------
  let state = {
    isAuthenticated: false,
    settings: { ...DEFAULT_SETTINGS },
    products: [...DEFAULT_PRODUCTS],
    suppliers: [...DEFAULT_SUPPLIERS],
    customers: [...DEFAULT_CUSTOMERS],
    sales: [...DEFAULT_SALES],
    movements: [...DEFAULT_MOVEMENTS],
    purchases: [...DEFAULT_PURCHASES],
    expenses: [...DEFAULT_EXPENSES],
    currentCart: [],
    currentScreen: 'overview',
    productSort: { column: 'name', direction: 'asc' },
    overviewChartPeriod: 'daily',
    reportPreset: 'today'
  };

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        state.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
        state.products = parsed.products || [...DEFAULT_PRODUCTS];
        state.suppliers = parsed.suppliers || [...DEFAULT_SUPPLIERS];
        state.customers = parsed.customers || [...DEFAULT_CUSTOMERS];
        state.sales = parsed.sales || [...DEFAULT_SALES];
        state.movements = parsed.movements || [...DEFAULT_MOVEMENTS];
        state.purchases = parsed.purchases || [...DEFAULT_PURCHASES];
        state.expenses = parsed.expenses || [...DEFAULT_EXPENSES];
      }
    } catch (e) {
      console.warn('Could not read localStorage, using default data:', e);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        settings: state.settings,
        products: state.products,
        suppliers: state.suppliers,
        customers: state.customers,
        sales: state.sales,
        movements: state.movements,
        purchases: state.purchases,
        expenses: state.expenses
      }));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }

  // -------------------------------------------------------------
  // 3. UTILITY FORMATTERS
  // -------------------------------------------------------------
  function formatMoney(amount) {
    const num = Number(amount) || 0;
    return `${state.settings.currencySymbol}${num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  }

  function formatDate(isoString) {
    if (!isoString) return '--';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(isoString) {
    if (!isoString) return '--';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' ' + date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  // -------------------------------------------------------------
  // 3.1 AUTHENTICATION GATE & ACCESS CONTROL (Design 6.1)
  // -------------------------------------------------------------
  function showAuthGate() {
    state.isAuthenticated = false;
    sessionStorage.removeItem('stockwise_authenticated');
    localStorage.removeItem('stockwise_authenticated');
    const authPage = document.getElementById('authPage');
    const app = document.getElementById('app');
    if (authPage) authPage.classList.remove('hidden');
    if (app) app.classList.add('hidden');
  }

  function enterMainApp(welcomeMessage = null) {
    state.isAuthenticated = true;
    const rememberMe = document.getElementById('rememberMeCheck');
    if (rememberMe && rememberMe.checked) {
      localStorage.setItem('stockwise_authenticated', 'true');
    } else {
      sessionStorage.setItem('stockwise_authenticated', 'true');
    }

    const authPage = document.getElementById('authPage');
    const app = document.getElementById('app');
    if (authPage) authPage.classList.add('hidden');
    if (app) app.classList.remove('hidden');

    updateUserProfileDisplay();
    renderCurrentScreen();

    if (welcomeMessage) {
      showToast(welcomeMessage, 'success');
    }
  }

  function updateUserProfileDisplay() {
    const nameEl = document.querySelector('.user-profile-badge .user-name');
    const emailEl = document.querySelector('.user-profile-badge .user-email');
    const avatarEl = document.querySelector('.user-profile-badge .user-avatar');
    if (nameEl) nameEl.textContent = state.settings.currentUser.name;
    if (emailEl) emailEl.textContent = state.settings.currentUser.email;
    if (avatarEl) {
      const initials = (state.settings.currentUser.name || 'John Doe')
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
      avatarEl.textContent = initials || 'JD';
    }
  }

  // -------------------------------------------------------------
  // 4. SCREEN NAVIGATION ROUTING
  // -------------------------------------------------------------
  const screenMeta = {
    overview: { title: 'Overview', subtitle: 'Real-time daily operations and inventory tracking' },
    products: { title: 'Products Catalog', subtitle: 'Manage SKUs, categories, pricing, and stock thresholds' },
    inventory: { title: 'Inventory Movements', subtitle: 'Audit trail of received stock, sales, and corrections' },
    sales: { title: 'Sales & Receipts', subtitle: 'Completed transactions, receipts, and returns' },
    purchases: { title: 'Purchases & Suppliers', subtitle: 'Vendor contacts and replenishment purchase orders' },
    expenses: { title: 'Operating Expenses', subtitle: 'Log business costs to calculate true net profitability' },
    reports: { title: 'Reports & Analytics', subtitle: 'Performance metrics, top products, and P&L statements' },
    customers: { title: 'Customers Directory', subtitle: 'Customer purchasing profiles and contact ledger' },
    settings: { title: 'Store Settings', subtitle: 'Store branding, currency, tax preferences, and backups' }
  };

  function switchScreen(screenId) {
    if (!screenMeta[screenId]) screenId = 'overview';
    state.currentScreen = screenId;

    // Update screen views
    document.querySelectorAll('.screen-view').forEach(view => {
      view.classList.remove('active');
    });
    const target = document.getElementById(`screen-${screenId}`);
    if (target) target.classList.add('active');

    // Update nav links
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(link => {
      link.classList.toggle('active', link.getAttribute('data-screen') === screenId);
    });

    // Update titles
    const meta = screenMeta[screenId];
    document.getElementById('screenTitle').textContent = meta.title;
    document.getElementById('screenSubtitle').textContent = meta.subtitle;

    // Close mobile sidebar if open
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('active');

    // Render screen specific data
    renderCurrentScreen();
  }

  function renderCurrentScreen() {
    updateBadgesAndStoreInfo();
    switch (state.currentScreen) {
      case 'overview':
        renderOverviewDashboard();
        break;
      case 'products':
        renderProductsCatalog();
        break;
      case 'inventory':
        renderInventoryMovements();
        break;
      case 'sales':
        renderSalesHistory();
        break;
      case 'purchases':
        renderPurchasesAndSuppliers();
        break;
      case 'expenses':
        renderExpenses();
        break;
      case 'reports':
        renderReports();
        break;
      case 'customers':
        renderCustomers();
        break;
      case 'settings':
        renderSettings();
        break;
    }
  }

  function updateBadgesAndStoreInfo() {
    // Store names
    document.getElementById('currentStoreName').textContent = state.settings.storeName;
    document.getElementById('currentStoreInitial').textContent = state.settings.storeName.charAt(0).toUpperCase();

    // Low stock count calculation
    const lowStockItems = state.products.filter(p => p.stock <= p.reorderThreshold && p.status !== 'inactive');
    const lowStockCount = lowStockItems.length;

    const lowStockBadge = document.getElementById('lowStockCountBadge');
    if (lowStockBadge) {
      lowStockBadge.textContent = lowStockCount;
      lowStockBadge.style.display = lowStockCount > 0 ? 'inline-block' : 'none';
    }

    const totalProdBadge = document.getElementById('totalProductsCountBadge');
    if (totalProdBadge) {
      totalProdBadge.textContent = state.products.length;
    }

    // Topbar notification count
    const notifCountEl = document.getElementById('unreadNotifCount');
    const dropdownAlertCount = document.getElementById('dropdownAlertCount');
    if (notifCountEl) notifCountEl.textContent = lowStockCount;
    if (dropdownAlertCount) dropdownAlertCount.textContent = `${lowStockCount} Items Low`;

    // Notification dropdown items
    const notifList = document.getElementById('notificationList');
    if (notifList) {
      if (lowStockCount === 0) {
        notifList.innerHTML = `<div class="p-3 text-center text-muted" style="padding: 16px;">All stock levels are healthy!</div>`;
      } else {
        notifList.innerHTML = lowStockItems.map(item => `
          <div class="notification-item warning">
            <span class="badge ${item.stock === 0 ? 'badge-danger' : 'badge-warning'}">${item.stock === 0 ? 'OUT' : 'LOW'}</span>
            <div>
              <strong>${escapeHtml(item.name)}</strong>
              <div class="text-muted" style="font-size: 11.5px;">Current stock: ${item.stock} / Reorder at: ${item.reorderThreshold}</div>
            </div>
          </div>
        `).join('');
      }
    }
  }

  // -------------------------------------------------------------
  // 5. SCREEN 1: OVERVIEW DASHBOARD
  // -------------------------------------------------------------
  function renderOverviewDashboard() {
    // Calculate Today's sales
    const todayStr = '2026-11-22'; // Fixed current date from system metadata
    const todaySales = state.sales.filter(s => s.date.startsWith(todayStr) && s.status !== 'Returned');

    const salesTodayTotal = todaySales.reduce((acc, s) => acc + s.total, 0);
    const ordersTodayCount = todaySales.length;

    // Gross Profit Today = (Sales Subtotal) - (Total Cost of goods in those sales)
    let cogsToday = 0;
    todaySales.forEach(s => {
      s.items.forEach(item => {
        cogsToday += (item.costPrice || 0) * (item.quantity || 1);
      });
    });
    const grossProfitToday = Math.max(0, salesTodayTotal - cogsToday);
    const grossMarginPercent = salesTodayTotal > 0 ? ((grossProfitToday / salesTodayTotal) * 100).toFixed(1) : 0;

    const lowStockCount = state.products.filter(p => p.stock <= p.reorderThreshold && p.status !== 'inactive').length;

    // Update KPI Card Numbers
    document.getElementById('kpiSalesToday').textContent = formatMoney(salesTodayTotal);
    document.getElementById('kpiOrdersToday').textContent = `${ordersTodayCount}`;
    document.getElementById('kpiGrossProfit').textContent = formatMoney(grossProfitToday);
    document.getElementById('kpiLowStock').textContent = `${lowStockCount} Items`;

    // Render SVG Sales Trend Chart
    renderSalesLineChart(state.overviewChartPeriod);

    // Render Low Stock Table
    const lowStockTbody = document.getElementById('overviewLowStockTableBody');
    const lowStockItems = state.products
      .filter(p => p.stock <= p.reorderThreshold && p.status !== 'inactive')
      .slice(0, 5);

    if (lowStockItems.length === 0) {
      lowStockTbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding: 24px;">No products currently below their reorder threshold.</td></tr>`;
    } else {
      lowStockTbody.innerHTML = lowStockItems.map(p => `
        <tr>
          <td>
            <div class="product-cell">
              <div class="product-thumb">${p.name.charAt(0)}</div>
              <div class="product-meta">
                <span class="product-meta-name">${escapeHtml(p.name)}</span>
                <span class="product-meta-sub">${escapeHtml(p.category)}</span>
              </div>
            </div>
          </td>
          <td><code>${escapeHtml(p.sku)}</code></td>
          <td class="text-right">
            <span class="badge ${p.stock === 0 ? 'badge-danger' : 'badge-warning'}">
              <span class="badge-dot"></span> ${p.stock}
            </span>
          </td>
          <td class="text-right text-muted">${p.reorderThreshold}</td>
          <td class="text-right">
            <button class="btn btn-outline btn-xs quick-stock-in-row-btn" data-id="${p.id}">
              Stock In
            </button>
          </td>
        </tr>
      `).join('');
    }

    // Render Recent Sales Table
    const recentSalesTbody = document.getElementById('overviewRecentSalesTableBody');
    const recentSales = state.sales.slice(0, 5);
    if (recentSales.length === 0) {
      recentSalesTbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted" style="padding: 24px;">No sales recorded yet.</td></tr>`;
    } else {
      recentSalesTbody.innerHTML = recentSales.map(s => `
        <tr>
          <td><a href="#sales" class="view-sale-rec-link" data-id="${s.id}"><strong>${s.id}</strong></a></td>
          <td>${formatDateTime(s.date).split(' ')[1] || 'Today'}</td>
          <td>${s.items.length} ${s.items.length === 1 ? 'item' : 'items'}</td>
          <td class="text-right"><strong>${formatMoney(s.total)}</strong></td>
          <td><span class="badge badge-neutral">${s.paymentMethod}</span></td>
        </tr>
      `).join('');
    }
  }

  // -------------------------------------------------------------
  // 6. SVG LINE CHART RENDERING (Design 6.2 - Clear Axes, Tooltip)
  // -------------------------------------------------------------
  function renderSalesLineChart(period = 'daily') {
    const svg = document.getElementById('overviewSalesChart');
    if (!svg) return;

    let pointsData = [];
    let periodTotal = 0;

    if (period === 'daily') {
      pointsData = [
        { label: 'Mon', revenue: 980, orders: 12 },
        { label: 'Tue', revenue: 1140, orders: 14 },
        { label: 'Wed', revenue: 1320, orders: 16 },
        { label: 'Thu', revenue: 1050, orders: 13 },
        { label: 'Fri', revenue: 1680, orders: 21 },
        { label: 'Sat', revenue: 1820, orders: 24 },
        { label: 'Today', revenue: 1420.50, orders: 18 }
      ];
    } else if (period === 'weekly') {
      pointsData = [
        { label: '3 Weeks Ago', revenue: 6400, orders: 84 },
        { label: '2 Weeks Ago', revenue: 7150, orders: 92 },
        { label: 'Last Week', revenue: 8200, orders: 105 },
        { label: 'This Week', revenue: 9415, orders: 118 }
      ];
    } else {
      pointsData = [
        { label: 'Jun', revenue: 22400, orders: 310 },
        { label: 'Jul', revenue: 24800, orders: 345 },
        { label: 'Aug', revenue: 27100, orders: 380 },
        { label: 'Sep', revenue: 26500, orders: 360 },
        { label: 'Oct', revenue: 29800, orders: 412 },
        { label: 'Nov (Mtd)', revenue: 31450, orders: 430 }
      ];
    }

    periodTotal = pointsData.reduce((acc, p) => acc + p.revenue, 0);
    const totalEl = document.getElementById('chartPeriodTotal');
    if (totalEl) totalEl.textContent = formatMoney(periodTotal);

    // Chart Dimensions
    const width = 800;
    const height = 220;
    const paddingLeft = 60;
    const paddingRight = 40;
    const paddingTop = 25;
    const paddingBottom = 35;

    const maxRev = Math.max(...pointsData.map(p => p.revenue)) * 1.15;
    const chartW = width - paddingLeft - paddingRight;
    const chartH = height - paddingTop - paddingBottom;

    // Build SVG elements
    let svgInner = `
      <defs>
        <linearGradient id="tealAreaGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#167D8D" stop-opacity="0.3"/>
          <stop offset="100%" stop-color="#167D8D" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
    `;

    // Horizontal grid lines
    const gridSteps = 4;
    for (let i = 0; i <= gridSteps; i++) {
      const yVal = paddingTop + (chartH / gridSteps) * i;
      const amountVal = Math.round(maxRev - (maxRev / gridSteps) * i);
      svgInner += `
        <line x1="${paddingLeft}" y1="${yVal}" x2="${width - paddingRight}" y2="${yVal}" class="chart-grid-line"/>
        <text x="${paddingLeft - 10}" y="${yVal + 4}" class="chart-axis-label" text-anchor="end">${state.settings.currencySymbol}${amountVal}</text>
      `;
    }

    // Points calculation
    const coords = pointsData.map((d, idx) => {
      const x = paddingLeft + (chartW / (pointsData.length - 1)) * idx;
      const y = paddingTop + chartH - (d.revenue / maxRev) * chartH;
      return { x, y, ...d };
    });

    // Generate Path
    let lineD = `M ${coords[0].x} ${coords[0].y}`;
    coords.slice(1).forEach(pt => {
      lineD += ` L ${pt.x} ${pt.y}`;
    });

    const areaD = `${lineD} L ${coords[coords.length - 1].x} ${paddingTop + chartH} L ${coords[0].x} ${paddingTop + chartH} Z`;

    svgInner += `<path d="${areaD}" class="chart-area-fill"/>`;
    svgInner += `<path d="${lineD}" class="chart-line-teal"/>`;

    // Plot circles and X labels
    coords.forEach(pt => {
      svgInner += `
        <circle cx="${pt.x}" cy="${pt.y}" r="4.5" class="chart-point" data-revenue="${pt.revenue}" data-orders="${pt.orders}" data-label="${pt.label}"/>
        <text x="${pt.x}" y="${height - 10}" class="chart-axis-label" text-anchor="middle">${pt.label}</text>
      `;
    });

    svg.innerHTML = svgInner;

    // Attach interactive hover tooltips
    const tooltip = document.getElementById('chartTooltip');
    const container = document.getElementById('overviewChartContainer');

    svg.querySelectorAll('.chart-point').forEach(dot => {
      dot.addEventListener('mouseenter', e => {
        const rev = formatMoney(dot.getAttribute('data-revenue'));
        const orders = dot.getAttribute('data-orders');
        const label = dot.getAttribute('data-label');

        tooltip.innerHTML = `<strong>${label}</strong><br>Sales: ${rev}<br>Orders: ${orders}`;
        tooltip.classList.remove('hidden');

        const rect = container.getBoundingClientRect();
        const dotRect = dot.getBoundingClientRect();
        tooltip.style.left = `${dotRect.left - rect.left + 5}px`;
        tooltip.style.top = `${dotRect.top - rect.top}px`;
      });

      dot.addEventListener('mouseleave', () => {
        tooltip.classList.add('hidden');
      });
    });
  }

  // -------------------------------------------------------------
  // 7. SCREEN 2: PRODUCTS CATALOG
  // -------------------------------------------------------------
  function renderProductsCatalog() {
    // Populate categories filter dropdown if not already populated
    const catSelect = document.getElementById('productCategoryFilter');
    const existingCats = Array.from(catSelect.options).map(o => o.value);
    const uniqueCats = Array.from(new Set(state.products.map(p => p.category))).sort();

    uniqueCats.forEach(cat => {
      if (!existingCats.includes(cat)) {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        catSelect.appendChild(opt);
      }
    });

    // Populate suppliers filter dropdown
    const supSelect = document.getElementById('productSupplierFilter');
    const existingSups = Array.from(supSelect.options).map(o => o.value);
    state.suppliers.forEach(s => {
      if (!existingSups.includes(s.name)) {
        const opt = document.createElement('option');
        opt.value = s.name;
        opt.textContent = s.name;
        supSelect.appendChild(opt);
      }
    });

    // Filter logic
    const searchQuery = (document.getElementById('productSearchInput').value || '').toLowerCase().trim();
    const catFilter = document.getElementById('productCategoryFilter').value;
    const statusFilter = document.getElementById('productStatusFilter').value;
    const supFilter = document.getElementById('productSupplierFilter').value;

    let filtered = state.products.filter(p => {
      if (searchQuery) {
        const matchName = p.name.toLowerCase().includes(searchQuery);
        const matchSku = p.sku.toLowerCase().includes(searchQuery);
        if (!matchName && !matchSku) return false;
      }
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (statusFilter !== 'all') {
        const actualStatus = getProductStatus(p);
        if (actualStatus !== statusFilter) return false;
      }
      if (supFilter !== 'all' && p.supplier !== supFilter) return false;
      return true;
    });

    // Show / hide Clear Filters button
    const isFiltered = searchQuery !== '' || catFilter !== 'all' || statusFilter !== 'all' || supFilter !== 'all';
    document.getElementById('clearProductFiltersBtn').classList.toggle('hidden', !isFiltered);

    // Sorting
    const sortCol = state.productSort.column;
    const sortDir = state.productSort.direction === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      if (sortCol === 'name') return a.name.localeCompare(b.name) * sortDir;
      if (sortCol === 'cost') return (a.costPrice - b.costPrice) * sortDir;
      if (sortCol === 'price') return (a.sellingPrice - b.sellingPrice) * sortDir;
      if (sortCol === 'stock') return (a.stock - b.stock) * sortDir;
      return 0;
    });

    const tbody = document.getElementById('productsTableBody');
    const emptyState = document.getElementById('productsEmptyState');
    const countSummary = document.getElementById('productsCountSummary');

    countSummary.textContent = `Showing ${filtered.length} of ${state.products.length} products`;

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
    } else {
      emptyState.classList.add('hidden');
      tbody.innerHTML = filtered.map(p => {
        const status = getProductStatus(p);
        const statusBadge = getStatusBadgeHtml(status);
        return `
          <tr data-id="${p.id}">
            <td>
              <div class="product-cell">
                <div class="product-thumb">${p.name.charAt(0)}</div>
                <div class="product-meta">
                  <span class="product-meta-name"><a href="#" class="view-product-link" data-id="${p.id}">${escapeHtml(p.name)}</a></span>
                  <span class="product-meta-sub">${escapeHtml(p.supplier || 'Standard Supplier')}</span>
                </div>
              </div>
            </td>
            <td><code>${escapeHtml(p.sku)}</code></td>
            <td>${escapeHtml(p.category)}</td>
            <td class="text-right">${formatMoney(p.costPrice)}</td>
            <td class="text-right"><strong>${formatMoney(p.sellingPrice)}</strong></td>
            <td class="text-right"><strong>${p.stock}</strong></td>
            <td>${statusBadge}</td>
            <td class="text-right">
              <div class="d-flex justify-end gap-xs" style="justify-content: flex-end;">
                <button class="btn btn-outline btn-xs view-product-btn" data-id="${p.id}" title="View Details & History">Details</button>
                <button class="btn btn-outline btn-xs edit-product-btn" data-id="${p.id}" title="Edit Product">Edit</button>
                <button class="btn btn-outline btn-xs row-stock-in-btn" data-id="${p.id}" title="Stock In">+ Stock</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  function getProductStatus(product) {
    if (product.status === 'inactive') return 'inactive';
    if (product.stock === 0) return 'out_of_stock';
    if (product.stock <= product.reorderThreshold) return 'low_stock';
    return 'in_stock';
  }

  function getStatusBadgeHtml(status) {
    switch (status) {
      case 'in_stock':
        return `<span class="badge badge-success"><span class="badge-dot"></span> In Stock</span>`;
      case 'low_stock':
        return `<span class="badge badge-warning"><span class="badge-dot"></span> Low Stock</span>`;
      case 'out_of_stock':
        return `<span class="badge badge-danger"><span class="badge-dot"></span> Out of Stock</span>`;
      case 'inactive':
        return `<span class="badge badge-neutral"><span class="badge-dot"></span> Inactive</span>`;
      default:
        return `<span class="badge badge-neutral">${status}</span>`;
    }
  }

  // -------------------------------------------------------------
  // 8. SCREEN 3: INVENTORY & MOVEMENTS AUDIT
  // -------------------------------------------------------------
  function renderInventoryMovements() {
    // Inventory summary stats
    const totalUnits = state.products.reduce((acc, p) => acc + (p.stock || 0), 0);
    const totalCostValue = state.products.reduce((acc, p) => acc + (p.stock * p.costPrice), 0);
    const totalRetailValue = state.products.reduce((acc, p) => acc + (p.stock * p.sellingPrice), 0);
    const lowStockCount = state.products.filter(p => p.stock <= p.reorderThreshold && p.status !== 'inactive').length;

    document.getElementById('invTotalUnits').textContent = totalUnits.toLocaleString();
    document.getElementById('invTotalCostValue').textContent = formatMoney(totalCostValue);
    document.getElementById('invTotalRetailValue').textContent = formatMoney(totalRetailValue);
    document.getElementById('invAlertCount').textContent = `${lowStockCount} Items`;

    // Movement history table
    const typeFilter = document.getElementById('movementTypeFilter').value;
    const searchQuery = (document.getElementById('movementSearchInput').value || '').toLowerCase().trim();

    const filtered = state.movements.filter(m => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (searchQuery) {
        const matchProd = m.productName.toLowerCase().includes(searchQuery);
        const matchRef = (m.reference || '').toLowerCase().includes(searchQuery);
        const matchUser = (m.user || '').toLowerCase().includes(searchQuery);
        if (!matchProd && !matchRef && !matchUser) return false;
      }
      return true;
    });

    const tbody = document.getElementById('inventoryMovementsTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding: 24px;">No movements found matching the criteria.</td></tr>`;
    } else {
      tbody.innerHTML = filtered.map(m => {
        const isPositive = m.quantityChange > 0;
        const changeClass = isPositive ? 'text-teal' : 'text-alert';
        const changeSign = isPositive ? `+${m.quantityChange}` : `${m.quantityChange}`;

        let typeBadgeClass = 'badge-neutral';
        if (m.type === 'Stock In') typeBadgeClass = 'badge-info';
        else if (m.type === 'Adjustment') typeBadgeClass = 'badge-warning';
        else if (m.type === 'Return') typeBadgeClass = 'badge-success';

        return `
          <tr>
            <td>${formatDateTime(m.date)}</td>
            <td><strong>${escapeHtml(m.productName)}</strong></td>
            <td><span class="badge ${typeBadgeClass}">${m.type}</span></td>
            <td class="text-right ${changeClass}"><strong>${changeSign}</strong></td>
            <td class="text-right">${m.remainingStock}</td>
            <td>${escapeHtml(m.reason || '--')}</td>
            <td><code>${escapeHtml(m.reference || '--')}</code></td>
            <td><span class="text-muted">${escapeHtml(m.user || 'Admin')}</span></td>
          </tr>
        `;
      }).join('');
    }
  }

  // -------------------------------------------------------------
  // 9. SCREEN 4: SALES TRANSACTIONS & RETURNS
  // -------------------------------------------------------------
  function renderSalesHistory() {
    const searchQuery = (document.getElementById('salesSearchInput').value || '').toLowerCase().trim();
    const paymentFilter = document.getElementById('salesPaymentFilter').value;
    const statusFilter = document.getElementById('salesStatusFilter').value;

    const filtered = state.sales.filter(s => {
      if (searchQuery) {
        const matchId = s.id.toLowerCase().includes(searchQuery);
        const matchCust = (s.customer || '').toLowerCase().includes(searchQuery);
        if (!matchId && !matchCust) return false;
      }
      if (paymentFilter !== 'all' && s.paymentMethod !== paymentFilter) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'Completed' && s.status !== 'Completed') return false;
        if (statusFilter === 'Returned' && s.status !== 'Returned') return false;
      }
      return true;
    });

    const tbody = document.getElementById('salesTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted" style="padding: 24px;">No sales transactions match the filter.</td></tr>`;
    } else {
      tbody.innerHTML = filtered.map(s => {
        const itemsSummary = s.items.map(i => `${i.quantity}x ${i.name}`).join(', ');
        const isReturned = s.status === 'Returned';
        const statusBadge = isReturned
          ? `<span class="badge badge-danger">Returned</span>`
          : `<span class="badge badge-success">Completed</span>`;

        return `
          <tr>
            <td><code>${s.id}</code></td>
            <td>${formatDateTime(s.date)}</td>
            <td>${escapeHtml(s.customer || 'Walk-in Customer')}</td>
            <td><span class="text-muted" style="font-size: 13px;" title="${escapeHtml(itemsSummary)}">${escapeHtml(itemsSummary.length > 45 ? itemsSummary.slice(0, 42) + '...' : itemsSummary)}</span></td>
            <td><span class="badge badge-neutral">${s.paymentMethod}</span></td>
            <td class="text-right"><strong>${formatMoney(s.total)}</strong></td>
            <td>${statusBadge}</td>
            <td class="text-right">
              <div class="d-flex justify-end gap-xs" style="justify-content: flex-end;">
                <button class="btn btn-outline btn-xs view-receipt-btn" data-id="${s.id}">View Receipt</button>
                ${!isReturned ? `<button class="btn btn-outline btn-xs text-alert return-sale-btn" data-id="${s.id}">Return</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  // -------------------------------------------------------------
  // 10. SCREEN 5: PURCHASES & SUPPLIERS
  // -------------------------------------------------------------
  function renderPurchasesAndSuppliers() {
    // Purchases Table
    const tbody = document.getElementById('purchasesTableBody');
    if (state.purchases.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding: 24px;">No purchase orders recorded yet.</td></tr>`;
    } else {
      tbody.innerHTML = state.purchases.map(po => `
        <tr>
          <td><code>${po.id}</code></td>
          <td>${formatDate(po.date)}</td>
          <td><strong>${escapeHtml(po.supplier)}</strong></td>
          <td><span class="text-muted" style="font-size: 13px;">${escapeHtml(po.itemsSummary)}</span></td>
          <td class="text-right"><strong>${formatMoney(po.totalCost)}</strong></td>
          <td>
            <span class="badge ${po.status === 'Received' ? 'badge-success' : 'badge-warning'}">
              ${po.status}
            </span>
          </td>
          <td class="text-right">
            ${po.status === 'Pending' ? `
              <button class="btn btn-brand btn-xs receive-po-btn" data-id="${po.id}">Receive Goods</button>
            ` : `<span class="text-muted" style="font-size: 12px;">Archived</span>`}
          </td>
        </tr>
      `).join('');
    }

    // Suppliers Directory
    const supList = document.getElementById('suppliersListContainer');
    supList.innerHTML = state.suppliers.map(s => `
      <div class="supplier-card-item">
        <span class="supplier-name">${escapeHtml(s.name)}</span>
        <span class="supplier-contact">${escapeHtml(s.contactPerson)} &bull; ${escapeHtml(s.phone)}</span>
        <span class="text-muted" style="font-size: 12px;">${escapeHtml(s.email)} &bull; ${escapeHtml(s.notes || '')}</span>
      </div>
    `).join('');
  }

  // -------------------------------------------------------------
  // 11. SCREEN 6: EXPENSES
  // -------------------------------------------------------------
  function renderExpenses() {
    // Financial metrics
    const totalRev = state.sales.filter(s => s.status !== 'Returned').reduce((acc, s) => acc + s.total, 0);
    let totalCogs = 0;
    state.sales.filter(s => s.status !== 'Returned').forEach(s => {
      s.items.forEach(i => totalCogs += (i.costPrice || 0) * (i.quantity || 1));
    });

    const totalExp = state.expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = totalRev - (totalCogs + totalExp);

    document.getElementById('expRevenueDisplay').textContent = formatMoney(totalRev);
    document.getElementById('expCogsDisplay').textContent = formatMoney(totalCogs);
    document.getElementById('expTotalExpensesDisplay').textContent = formatMoney(totalExp);
    document.getElementById('expNetProfitDisplay').textContent = formatMoney(netProfit);

    const tbody = document.getElementById('expensesTableBody');
    if (state.expenses.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted" style="padding: 24px;">No operating expenses recorded yet.</td></tr>`;
    } else {
      tbody.innerHTML = state.expenses.map(e => `
        <tr>
          <td>${formatDate(e.date)}</td>
          <td><strong>${escapeHtml(e.title)}</strong></td>
          <td><span class="badge badge-neutral">${escapeHtml(e.category)}</span></td>
          <td class="text-right text-alert"><strong>${formatMoney(e.amount)}</strong></td>
          <td>${escapeHtml(e.paymentMethod || 'Cash')}</td>
          <td><span class="text-muted" style="font-size: 12.5px;">${escapeHtml(e.notes || '--')}</span></td>
          <td class="text-right">
            <button class="btn btn-outline btn-xs text-alert delete-expense-btn" data-id="${e.id}">Delete</button>
          </td>
        </tr>
      `).join('');
    }
  }

  // -------------------------------------------------------------
  // 12. SCREEN 7: REPORTS & ANALYTICS
  // -------------------------------------------------------------
  function renderReports() {
    // Base sales data
    const validSales = state.sales.filter(s => s.status !== 'Returned');
    const totalSalesRev = validSales.reduce((acc, s) => acc + s.total, 0);
    const totalOrders = validSales.length;
    const avgOrder = totalOrders > 0 ? (totalSalesRev / totalOrders) : 0;

    let totalCogs = 0;
    validSales.forEach(s => {
      s.items.forEach(i => totalCogs += (i.costPrice || 0) * (i.quantity || 1));
    });

    const grossProfit = totalSalesRev - totalCogs;
    const grossMargin = totalSalesRev > 0 ? ((grossProfit / totalSalesRev) * 100).toFixed(1) : 0;
    const totalExp = state.expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossProfit - totalExp;

    document.getElementById('reportRevVal').textContent = formatMoney(totalSalesRev);
    document.getElementById('reportCountVal').textContent = `${totalOrders} Orders`;
    document.getElementById('reportAvgVal').textContent = formatMoney(avgOrder);
    document.getElementById('reportMarginVal').textContent = `${grossMargin}%`;

    // Statement table
    document.getElementById('plGrossSales').textContent = formatMoney(totalSalesRev);
    document.getElementById('plCogs').textContent = `(${formatMoney(totalCogs)})`;
    document.getElementById('plGrossProfit').textContent = formatMoney(grossProfit);
    document.getElementById('plExpenses').textContent = `(${formatMoney(totalExp)})`;
    document.getElementById('plNetProfit').textContent = formatMoney(netProfit);

    // Product performance ranking
    const prodPerformance = {};
    validSales.forEach(s => {
      s.items.forEach(i => {
        if (!prodPerformance[i.name]) {
          prodPerformance[i.name] = { name: i.name, revenue: 0, qty: 0 };
        }
        prodPerformance[i.name].revenue += (i.lineTotal || (i.unitPrice * i.quantity));
        prodPerformance[i.name].qty += i.quantity;
      });
    });

    const rankedProducts = Object.values(prodPerformance).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    const maxBarRev = rankedProducts.length > 0 ? rankedProducts[0].revenue : 1;

    const barContainer = document.getElementById('topProductsBarContainer');
    if (rankedProducts.length === 0) {
      barContainer.innerHTML = `<div class="text-muted text-center p-3">No product sales recorded for this period.</div>`;
    } else {
      barContainer.innerHTML = rankedProducts.map(p => {
        const pct = Math.round((p.revenue / maxBarRev) * 100);
        return `
          <div class="h-bar-item">
            <div class="h-bar-meta">
              <span class="h-bar-name">${escapeHtml(p.name)} (${p.qty} sold)</span>
              <span class="h-bar-amount">${formatMoney(p.revenue)}</span>
            </div>
            <div class="h-bar-track">
              <div class="h-bar-fill" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Payment methods breakdown
    const paymentMethods = { Cash: 0, Card: 0, 'Bank Transfer': 0 };
    validSales.forEach(s => {
      paymentMethods[s.paymentMethod] = (paymentMethods[s.paymentMethod] || 0) + s.total;
    });

    const paymentContainer = document.getElementById('paymentMethodStatsContainer');
    paymentContainer.innerHTML = Object.entries(paymentMethods).map(([method, amount]) => {
      const pct = totalSalesRev > 0 ? Math.round((amount / totalSalesRev) * 100) : 0;
      return `
        <div class="pay-stat-row">
          <span class="pay-stat-name">
            <strong>${method}</strong>
            <span class="text-muted" style="font-size: 12px;">(${pct}%)</span>
          </span>
          <span class="pay-stat-amount">${formatMoney(amount)}</span>
        </div>
      `;
    }).join('');
  }

  // -------------------------------------------------------------
  // 13. SCREEN 8: CUSTOMERS
  // -------------------------------------------------------------
  function renderCustomers() {
    const tbody = document.getElementById('customersTableBody');
    if (state.customers.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted" style="padding: 24px;">No customer profiles recorded yet.</td></tr>`;
    } else {
      tbody.innerHTML = state.customers.map(c => `
        <tr>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>${escapeHtml(c.phone)} &bull; ${escapeHtml(c.email)}</td>
          <td class="text-right">${c.totalPurchases} orders</td>
          <td class="text-right"><strong>${formatMoney(c.totalSpent)}</strong></td>
          <td>${formatDate(c.lastPurchase)}</td>
          <td class="text-right">
            <button class="btn btn-outline btn-xs view-cust-history-btn" data-name="${escapeHtml(c.name)}">View Sales</button>
          </td>
        </tr>
      `).join('');
    }
  }

  // -------------------------------------------------------------
  // 14. SCREEN 9: SETTINGS
  // -------------------------------------------------------------
  function renderSettings() {
    document.getElementById('settingStoreName').value = state.settings.storeName;
    document.getElementById('settingBusinessType').value = state.settings.businessType;
    document.getElementById('settingCurrency').value = state.settings.currency;
    document.getElementById('settingTimezone').value = state.settings.timezone;
    document.getElementById('settingEnableTax').checked = state.settings.enableTax;
    document.getElementById('settingTaxRate').value = state.settings.taxRate;
    document.getElementById('settingPreventNegativeStock').checked = state.settings.preventNegativeStock;
  }

  // -------------------------------------------------------------
  // 15. RECORD A SALE TERMINAL (SPEED POS - Design 6.7)
  // -------------------------------------------------------------
  function openRecordSaleModal() {
    state.currentCart = [];
    document.getElementById('posDiscountInput').value = '0';
    renderPosCategoryPills();
    renderPosProductCatalog();
    renderPosCart();
    populatePosCustomerDropdown();
    document.getElementById('recordSaleModal').classList.remove('hidden');
    setTimeout(() => {
      const search = document.getElementById('posProductSearchInput');
      if (search) {
        search.value = '';
        search.focus();
      }
    }, 100);
  }

  function populatePosCustomerDropdown() {
    const select = document.getElementById('posCustomerSelect');
    select.innerHTML = `<option value="Walk-in Customer">Walk-in Customer (Guest)</option>`;
    state.customers.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = `${c.name} (${c.phone})`;
      select.appendChild(opt);
    });
  }

  function renderPosCategoryPills() {
    const container = document.getElementById('posCategoryPills');
    const categories = ['all', ...Array.from(new Set(state.products.map(p => p.category)))];
    container.innerHTML = categories.map(cat => `
      <button type="button" class="category-pill ${cat === 'all' ? 'active' : ''}" data-cat="${cat}">
        ${cat === 'all' ? 'All Items' : cat}
      </button>
    `).join('');

    container.querySelectorAll('.category-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.category-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderPosProductCatalog(btn.getAttribute('data-cat'));
      });
    });
  }

  function renderPosProductCatalog(selectedCat = 'all') {
    const query = (document.getElementById('posProductSearchInput').value || '').toLowerCase().trim();
    const grid = document.getElementById('posProductCardsGrid');

    const filtered = state.products.filter(p => {
      if (p.status === 'inactive') return false;
      if (selectedCat !== 'all' && p.category !== selectedCat) return false;
      if (query) {
        const matchName = p.name.toLowerCase().includes(query);
        const matchSku = p.sku.toLowerCase().includes(query);
        if (!matchName && !matchSku) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="text-muted text-center p-3" style="grid-column: 1 / -1;">No matching products found.</div>`;
      return;
    }

    grid.innerHTML = filtered.map(p => {
      const isOutOfStock = p.stock <= 0;
      let stockClass = 'badge-success';
      if (p.stock === 0) stockClass = 'badge-danger';
      else if (p.stock <= p.reorderThreshold) stockClass = 'badge-warning';

      return `
        <div class="pos-item-card ${isOutOfStock ? 'out-of-stock' : ''}" data-id="${p.id}">
          <div class="pos-item-title">${escapeHtml(p.name)}</div>
          <div class="pos-item-sku">SKU: ${escapeHtml(p.sku)}</div>
          <div class="pos-item-bottom">
            <span class="pos-item-price">${formatMoney(p.sellingPrice)}</span>
            <span class="badge ${stockClass} pos-item-stock-tag">${p.stock} in stock</span>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.pos-item-card').forEach(card => {
      card.addEventListener('click', () => {
        const prodId = card.getAttribute('data-id');
        addItemToCart(prodId);
      });
    });
  }

  function addItemToCart(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return;

    if (state.settings.preventNegativeStock && product.stock <= 0) {
      showToast(`Cannot add "${product.name}" — Item is out of stock.`, 'danger');
      return;
    }

    const existing = state.currentCart.find(item => item.productId === productId);
    if (existing) {
      if (state.settings.preventNegativeStock && existing.quantity >= product.stock) {
        showToast(`Cannot exceed available stock of ${product.stock} units.`, 'warning');
        return;
      }
      existing.quantity += 1;
    } else {
      state.currentCart.push({
        productId: product.id,
        name: product.name,
        unitPrice: product.sellingPrice,
        costPrice: product.costPrice,
        quantity: 1
      });
    }

    renderPosCart();
  }

  function updateCartQuantity(productId, delta) {
    const itemIndex = state.currentCart.findIndex(i => i.productId === productId);
    if (itemIndex === -1) return;

    const item = state.currentCart[itemIndex];
    const product = state.products.find(p => p.id === productId);

    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      state.currentCart.splice(itemIndex, 1);
    } else {
      if (state.settings.preventNegativeStock && product && newQty > product.stock) {
        showToast(`Requested quantity exceeds available stock (${product.stock} available).`, 'warning');
        return;
      }
      item.quantity = newQty;
    }

    renderPosCart();
  }

  function removeCartItem(productId) {
    state.currentCart = state.currentCart.filter(i => i.productId !== productId);
    renderPosCart();
  }

  function renderPosCart() {
    const list = document.getElementById('posCartItemsList');
    const completeBtn = document.getElementById('confirmCompleteSaleBtn');

    if (state.currentCart.length === 0) {
      list.innerHTML = `
        <div class="empty-cart-message">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
          <p>No items added yet. Click an item on the left to start sale.</p>
        </div>
      `;
      document.getElementById('posSubtotalDisplay').textContent = formatMoney(0);
      document.getElementById('posTaxDisplay').textContent = formatMoney(0);
      document.getElementById('posGrandTotalDisplay').textContent = formatMoney(0);
      completeBtn.disabled = true;
      return;
    }

    list.innerHTML = state.currentCart.map(item => {
      const lineTotal = item.quantity * item.unitPrice;
      return `
        <div class="cart-line-item">
          <div class="cart-item-info">
            <div class="cart-item-name">${escapeHtml(item.name)}</div>
            <div class="cart-item-unitPrice">${formatMoney(item.unitPrice)} each</div>
          </div>
          <div class="cart-item-controls">
            <button type="button" class="qty-btn minus-qty-btn" data-id="${item.productId}">-</button>
            <span class="cart-item-qty">${item.quantity}</span>
            <button type="button" class="qty-btn plus-qty-btn" data-id="${item.productId}">+</button>
          </div>
          <div class="cart-item-line-total">${formatMoney(lineTotal)}</div>
          <button type="button" class="cart-item-remove-btn remove-cart-item-btn" data-id="${item.productId}" aria-label="Remove item">&times;</button>
        </div>
      `;
    }).join('');

    // Totals calculations
    const subtotal = state.currentCart.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
    const discountInput = parseFloat(document.getElementById('posDiscountInput').value) || 0;
    const discount = Math.min(subtotal, Math.max(0, discountInput));

    const taxableAmount = Math.max(0, subtotal - discount);
    const taxRate = state.settings.enableTax ? state.settings.taxRate : 0;
    const tax = taxableAmount * (taxRate / 100);
    const grandTotal = taxableAmount + tax;

    document.getElementById('posSubtotalDisplay').textContent = formatMoney(subtotal);
    document.getElementById('posTaxRateLabel').textContent = `${taxRate}`;
    document.getElementById('posTaxDisplay').textContent = formatMoney(tax);
    document.getElementById('posGrandTotalDisplay').textContent = formatMoney(grandTotal);

    completeBtn.disabled = false;

    // Attach listeners for cart line items
    list.querySelectorAll('.minus-qty-btn').forEach(btn => {
      btn.addEventListener('click', () => updateCartQuantity(btn.getAttribute('data-id'), -1));
    });
    list.querySelectorAll('.plus-qty-btn').forEach(btn => {
      btn.addEventListener('click', () => updateCartQuantity(btn.getAttribute('data-id'), 1));
    });
    list.querySelectorAll('.remove-cart-item-btn').forEach(btn => {
      btn.addEventListener('click', () => removeCartItem(btn.getAttribute('data-id')));
    });
  }

  function completeSale() {
    if (state.currentCart.length === 0) return;

    const subtotal = state.currentCart.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
    const discountInput = parseFloat(document.getElementById('posDiscountInput').value) || 0;
    const discount = Math.min(subtotal, Math.max(0, discountInput));
    const taxableAmount = Math.max(0, subtotal - discount);
    const taxRate = state.settings.enableTax ? state.settings.taxRate : 0;
    const tax = taxableAmount * (taxRate / 100);
    const grandTotal = taxableAmount + tax;

    const customer = document.getElementById('posCustomerSelect').value;
    const activePayTab = document.querySelector('#posPaymentTabs .pay-tab.active');
    const paymentMethod = activePayTab ? activePayTab.getAttribute('data-method') : 'Cash';

    // Generate unique Receipt ID
    const receiptNum = `REC-${1050 + state.sales.length}`;
    const timestamp = new Date().toISOString();

    const saleRecord = {
      id: receiptNum,
      date: timestamp,
      customer: customer,
      items: state.currentCart.map(item => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        costPrice: item.costPrice,
        lineTotal: item.quantity * item.unitPrice
      })),
      subtotal: subtotal,
      discount: discount,
      tax: tax,
      total: grandTotal,
      paymentMethod: paymentMethod,
      status: 'Completed',
      cashier: state.settings.currentUser.name
    };

    // 1. Atomically deduct stock and record stock movements
    saleRecord.items.forEach(soldItem => {
      const prod = state.products.find(p => p.id === soldItem.productId);
      if (prod) {
        prod.stock = Math.max(0, prod.stock - soldItem.quantity);

        // Record stock movement
        state.movements.unshift({
          id: `mov_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          date: timestamp,
          productId: prod.id,
          productName: prod.name,
          type: 'Sale',
          quantityChange: -soldItem.quantity,
          remainingStock: prod.stock,
          reason: `Sale deduction (${soldItem.quantity} units)`,
          reference: receiptNum,
          user: state.settings.currentUser.name
        });
      }
    });

    // 2. Add sale to state
    state.sales.unshift(saleRecord);

    // 3. Update customer purchase stats if not guest
    if (customer !== 'Walk-in Customer') {
      const custObj = state.customers.find(c => c.name === customer);
      if (custObj) {
        custObj.totalPurchases = (custObj.totalPurchases || 0) + 1;
        custObj.totalSpent = (custObj.totalSpent || 0) + grandTotal;
        custObj.lastPurchase = timestamp.split('T')[0];
      }
    }

    // Persist
    saveState();

    // Close POS modal
    document.getElementById('recordSaleModal').classList.add('hidden');

    // Show printable receipt view
    openReceiptModal(saleRecord);

    showToast(`Sale recorded successfully! Stock deducted for ${saleRecord.items.length} items.`, 'success');

    // Refresh UI
    renderCurrentScreen();
  }

  // -------------------------------------------------------------
  // 16. RECEIPT MODAL & PRINT (Design 6.7)
  // -------------------------------------------------------------
  function openReceiptModal(sale) {
    document.getElementById('receiptStoreName').textContent = state.settings.storeName;
    document.getElementById('recNumber').textContent = sale.id;
    document.getElementById('recDate').textContent = formatDateTime(sale.date);
    document.getElementById('recCashier').textContent = sale.cashier || 'Staff';
    document.getElementById('recCustomer').textContent = sale.customer || 'Walk-in Customer';

    const itemsBody = document.getElementById('receiptItemsBody');
    itemsBody.innerHTML = sale.items.map(i => `
      <tr>
        <td>${escapeHtml(i.name)}</td>
        <td class="text-right">${i.quantity}</td>
        <td class="text-right">${formatMoney(i.unitPrice)}</td>
        <td class="text-right">${formatMoney(i.lineTotal || (i.quantity * i.unitPrice))}</td>
      </tr>
    `).join('');

    document.getElementById('recSubtotal').textContent = formatMoney(sale.subtotal);
    const discRow = document.getElementById('recDiscountRow');
    if (sale.discount > 0) {
      discRow.style.display = 'flex';
      document.getElementById('recDiscount').textContent = `-${formatMoney(sale.discount)}`;
    } else {
      discRow.style.display = 'none';
    }

    document.getElementById('recTax').textContent = formatMoney(sale.tax);
    document.getElementById('recTotal').textContent = formatMoney(sale.total);
    document.getElementById('recMethod').textContent = sale.paymentMethod;

    document.getElementById('receiptModal').classList.remove('hidden');
  }

  // -------------------------------------------------------------
  // 17. ADD / EDIT PRODUCT MODAL (Design 6.4)
  // -------------------------------------------------------------
  function openAddProductModal(editProduct = null) {
    const form = document.getElementById('productForm');
    form.reset();

    const title = document.getElementById('productModalTitle');
    const idInput = document.getElementById('prodFormId');

    // Populate suppliers dropdown
    const supSelect = document.getElementById('prodSupplier');
    supSelect.innerHTML = state.suppliers.map(s => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join('');

    if (editProduct) {
      title.textContent = 'Edit Product';
      idInput.value = editProduct.id;
      document.getElementById('prodName').value = editProduct.name;
      document.getElementById('prodCategory').value = editProduct.category;
      document.getElementById('prodSku').value = editProduct.sku;
      document.getElementById('prodSupplier').value = editProduct.supplier || state.suppliers[0].name;
      document.getElementById('prodCostPrice').value = editProduct.costPrice;
      document.getElementById('prodSellingPrice').value = editProduct.sellingPrice;
      document.getElementById('prodStock').value = editProduct.stock;
      document.getElementById('prodLowStockThreshold').value = editProduct.reorderThreshold;
      document.getElementById('prodDescription').value = editProduct.description || '';
      updateMarginHelper();
    } else {
      title.textContent = 'Add New Product';
      idInput.value = '';
      document.getElementById('prodStock').value = '15';
      document.getElementById('prodLowStockThreshold').value = '5';
      document.getElementById('prodMarginHelper').textContent = 'Retail price charged to customer.';
    }

    document.getElementById('productModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('prodName').focus(), 80);
  }

  function handleSaveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('prodFormId').value;
    const name = document.getElementById('prodName').value.trim();
    const category = document.getElementById('prodCategory').value;
    const sku = document.getElementById('prodSku').value.trim() || `SKU-${Date.now().toString().slice(-6)}`;
    const supplier = document.getElementById('prodSupplier').value;
    const costPrice = parseFloat(document.getElementById('prodCostPrice').value) || 0;
    const sellingPrice = parseFloat(document.getElementById('prodSellingPrice').value) || 0;
    const stock = parseInt(document.getElementById('prodStock').value, 10) || 0;
    const reorderThreshold = parseInt(document.getElementById('prodLowStockThreshold').value, 10) || 5;
    const description = document.getElementById('prodDescription').value.trim();

    if (id) {
      // Edit
      const prod = state.products.find(p => p.id === id);
      if (prod) {
        const oldStock = prod.stock;
        prod.name = name;
        prod.category = category;
        prod.sku = sku;
        prod.supplier = supplier;
        prod.costPrice = costPrice;
        prod.sellingPrice = sellingPrice;
        prod.stock = stock;
        prod.reorderThreshold = reorderThreshold;
        prod.description = description;

        // If stock manually changed here, log audit
        if (oldStock !== stock) {
          state.movements.unshift({
            id: `mov_${Date.now()}`,
            date: new Date().toISOString(),
            productId: prod.id,
            productName: prod.name,
            type: 'Adjustment',
            quantityChange: stock - oldStock,
            remainingStock: prod.stock,
            reason: 'Direct product record update',
            reference: 'PROD-EDIT',
            user: state.settings.currentUser.name
          });
        }
        showToast(`Product "${name}" updated.`, 'success');
      }
    } else {
      // Create
      const newProd = {
        id: `prod_${Date.now()}`,
        name,
        sku,
        category,
        costPrice,
        sellingPrice,
        stock,
        reorderThreshold,
        supplier,
        description,
        status: stock > 0 ? (stock <= reorderThreshold ? 'low_stock' : 'in_stock') : 'out_of_stock'
      };
      state.products.unshift(newProd);

      // Record opening stock movement
      if (stock > 0) {
        state.movements.unshift({
          id: `mov_${Date.now()}`,
          date: new Date().toISOString(),
          productId: newProd.id,
          productName: newProd.name,
          type: 'Stock In',
          quantityChange: stock,
          remainingStock: stock,
          reason: 'Initial opening stock',
          reference: 'INITIAL',
          user: state.settings.currentUser.name
        });
      }
      showToast(`Product "${name}" added to catalog.`, 'success');
    }

    saveState();
    document.getElementById('productModal').classList.add('hidden');
    renderCurrentScreen();
  }

  function updateMarginHelper() {
    const cost = parseFloat(document.getElementById('prodCostPrice').value) || 0;
    const price = parseFloat(document.getElementById('prodSellingPrice').value) || 0;
    const helper = document.getElementById('prodMarginHelper');
    if (price > 0 && cost >= 0) {
      const margin = (((price - cost) / price) * 100).toFixed(1);
      helper.textContent = `Gross Profit Margin: ${margin}% ($${(price - cost).toFixed(2)}/unit)`;
      helper.style.color = margin > 0 ? '#167D8D' : '#EF4444';
    } else {
      helper.textContent = 'Retail price charged to customer.';
      helper.style.color = '';
    }
  }

  // -------------------------------------------------------------
  // 18. PRODUCT DETAILS DRAWER (Design 6.5)
  // -------------------------------------------------------------
  function openProductDetailsDrawer(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return;

    document.getElementById('detailProdName').textContent = product.name;
    document.getElementById('detailProdCategory').textContent = product.category;
    document.getElementById('detailProdSku').textContent = `SKU: ${product.sku} | Supplier: ${product.supplier || 'Standard'}`;

    document.getElementById('detailAvailableStock').textContent = `${product.stock} Units`;
    const badge = document.getElementById('detailStockBadge');
    const status = getProductStatus(product);
    badge.className = `badge ${status === 'in_stock' ? 'badge-success' : (status === 'low_stock' ? 'badge-warning' : 'badge-danger')}`;
    badge.textContent = status.replace('_', ' ').toUpperCase();

    const stockValue = product.stock * product.costPrice;
    document.getElementById('detailStockValue').textContent = formatMoney(stockValue);
    document.getElementById('detailCostPrice').textContent = formatMoney(product.costPrice);
    document.getElementById('detailSellingPrice').textContent = formatMoney(product.sellingPrice);

    const marginPct = product.sellingPrice > 0 ? (((product.sellingPrice - product.costPrice) / product.sellingPrice) * 100).toFixed(1) : 0;
    document.getElementById('detailMarginDisplay').textContent = `${marginPct}% Margin`;

    // Hook drawer action buttons
    document.getElementById('detailStockInBtn').onclick = () => {
      document.getElementById('productDetailsDrawer').classList.add('hidden');
      openStockMovementModal('Stock In', product.id);
    };
    document.getElementById('detailAdjustStockBtn').onclick = () => {
      document.getElementById('productDetailsDrawer').classList.add('hidden');
      openStockMovementModal('Adjustment', product.id);
    };
    document.getElementById('detailEditProductBtn').onclick = () => {
      document.getElementById('productDetailsDrawer').classList.add('hidden');
      openAddProductModal(product);
    };

    // Filter movements for this product
    const prodMovements = state.movements.filter(m => m.productId === productId).slice(0, 5);
    const movTbody = document.getElementById('detailMovementsTableBody');
    if (prodMovements.length === 0) {
      movTbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding: 14px;">No movements logged yet.</td></tr>`;
    } else {
      movTbody.innerHTML = prodMovements.map(m => `
        <tr>
          <td>${formatDate(m.date)}</td>
          <td><span class="badge badge-neutral">${m.type}</span></td>
          <td class="text-right ${m.quantityChange > 0 ? 'text-teal' : 'text-alert'}"><strong>${m.quantityChange > 0 ? '+' : ''}${m.quantityChange}</strong></td>
          <td><span class="text-muted" style="font-size: 12px;">${escapeHtml(m.reason || '--')}</span></td>
        </tr>
      `).join('');
    }

    // Filter sales containing this product
    const prodSales = state.sales.filter(s => s.items.some(i => i.productId === productId)).slice(0, 5);
    const salesTbody = document.getElementById('detailSalesTableBody');
    if (prodSales.length === 0) {
      salesTbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted" style="padding: 14px;">No past sales for this product.</td></tr>`;
    } else {
      salesTbody.innerHTML = prodSales.map(s => {
        const item = s.items.find(i => i.productId === productId);
        return `
          <tr>
            <td><code>${s.id}</code></td>
            <td>${formatDate(s.date)}</td>
            <td class="text-right">${item ? item.quantity : 1}</td>
            <td class="text-right"><strong>${formatMoney(item ? item.lineTotal : s.total)}</strong></td>
          </tr>
        `;
      }).join('');
    }

    document.getElementById('productDetailsDrawer').classList.remove('hidden');
  }

  // -------------------------------------------------------------
  // 19. STOCK IN / ADJUSTMENT MODAL (Design 6.6 - Required Reason)
  // -------------------------------------------------------------
  function openStockMovementModal(movementType = 'Stock In', defaultProductId = null) {
    const form = document.getElementById('stockMovementForm');
    form.reset();

    document.getElementById('stockMovementType').value = movementType;
    const title = document.getElementById('stockModalTitle');
    const label = document.getElementById('stockQuantityLabel');
    const reasonGroup = document.getElementById('stockReasonGroup');

    if (movementType === 'Stock In') {
      title.textContent = 'Stock In (Receive Goods)';
      label.textContent = 'Quantity to Add *';
      reasonGroup.style.display = 'none';
      document.getElementById('stockReferenceInput').placeholder = 'e.g. PO-802 or Delivery Slip #';
    } else if (movementType === 'Stock Out') {
      title.textContent = 'Stock Out (Non-Sale Removal)';
      label.textContent = 'Quantity to Remove *';
      reasonGroup.style.display = 'block';
      document.getElementById('stockReferenceInput').placeholder = 'e.g. Internal store use / scrap note';
    } else {
      title.textContent = 'Stock Adjustment (Physical Audit)';
      label.textContent = 'Quantity Change (+ or -) *';
      reasonGroup.style.display = 'block';
      document.getElementById('stockReferenceInput').placeholder = 'e.g. Physical count audit Nov 2026';
    }

    const select = document.getElementById('stockProductSelect');
    select.innerHTML = state.products.map(p => `
      <option value="${p.id}" ${p.id === defaultProductId ? 'selected' : ''}>
        ${escapeHtml(p.name)} (Stock: ${p.stock})
      </option>
    `).join('');

    updateStockCurrentDisplay();
    document.getElementById('stockMovementModal').classList.remove('hidden');
  }

  function updateStockCurrentDisplay() {
    const prodId = document.getElementById('stockProductSelect').value;
    const prod = state.products.find(p => p.id === prodId);
    document.getElementById('stockCurrentDisplay').value = prod ? `${prod.stock} units currently` : '--';
  }

  function handleConfirmStockMovement(e) {
    e.preventDefault();
    const type = document.getElementById('stockMovementType').value;
    const prodId = document.getElementById('stockProductSelect').value;
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return;

    let qtyChange = parseInt(document.getElementById('stockQuantityChange').value, 10) || 0;
    if (qtyChange === 0) return;

    if (type === 'Stock Out' && qtyChange > 0) {
      qtyChange = -qtyChange; // make negative
    }

    if (state.settings.preventNegativeStock && prod.stock + qtyChange < 0) {
      showToast(`Cannot adjust below zero stock (${prod.stock} available).`, 'danger');
      return;
    }

    const reason = type === 'Stock In'
      ? 'Received supplier shipment'
      : document.getElementById('stockReasonSelect').value;
    const reference = document.getElementById('stockReferenceInput').value.trim() || 'MANUAL-ENTRY';

    prod.stock += qtyChange;

    state.movements.unshift({
      id: `mov_${Date.now()}`,
      date: new Date().toISOString(),
      productId: prod.id,
      productName: prod.name,
      type: type,
      quantityChange: qtyChange,
      remainingStock: prod.stock,
      reason: reason,
      reference: reference,
      user: state.settings.currentUser.name
    });

    saveState();
    document.getElementById('stockMovementModal').classList.add('hidden');
    showToast(`Inventory updated for "${prod.name}" (${qtyChange > 0 ? '+' : ''}${qtyChange} units).`, 'success');
    renderCurrentScreen();
  }

  // -------------------------------------------------------------
  // 20. SALES RETURN & REFUND MODAL (Design 6.8)
  // -------------------------------------------------------------
  function openSalesReturnModal(saleId) {
    const sale = state.sales.find(s => s.id === saleId);
    if (!sale) return;

    document.getElementById('returnSaleReceiptId').value = sale.id;
    document.getElementById('returnReceiptSub').textContent = `Receipt #${sale.id} &bull; ${sale.customer}`;

    const select = document.getElementById('returnItemSelect');
    select.innerHTML = sale.items.map((item, idx) => `
      <option value="${idx}" data-price="${item.unitPrice}" data-max="${item.quantity}" data-prodid="${item.productId}">
        ${escapeHtml(item.name)} (${item.quantity} sold @ ${formatMoney(item.unitPrice)})
      </option>
    `).join('');

    updateReturnRefundCalculation();
    document.getElementById('salesReturnModal').classList.remove('hidden');
  }

  function updateReturnRefundCalculation() {
    const select = document.getElementById('returnItemSelect');
    const selectedOpt = select.options[select.selectedIndex];
    if (!selectedOpt) return;

    const unitPrice = parseFloat(selectedOpt.getAttribute('data-price')) || 0;
    const maxQty = parseInt(selectedOpt.getAttribute('data-max'), 10) || 1;
    const input = document.getElementById('returnQuantityInput');
    input.max = maxQty;

    let qty = parseInt(input.value, 10) || 1;
    if (qty > maxQty) qty = maxQty;
    if (qty < 1) qty = 1;
    input.value = qty;

    const refund = qty * unitPrice;
    document.getElementById('returnRefundValueDisplay').value = formatMoney(refund);
  }

  function handleConfirmReturn(e) {
    e.preventDefault();
    const saleId = document.getElementById('returnSaleReceiptId').value;
    const sale = state.sales.find(s => s.id === saleId);
    if (!sale) return;

    const select = document.getElementById('returnItemSelect');
    const opt = select.options[select.selectedIndex];
    const itemIndex = parseInt(select.value, 10);
    const item = sale.items[itemIndex];
    if (!item) return;

    const returnQty = parseInt(document.getElementById('returnQuantityInput').value, 10) || 1;
    const reason = document.getElementById('returnReasonSelect').value;
    const restock = document.getElementById('returnRestockCheckbox').checked;

    // Restore stock if checked
    if (restock) {
      const prod = state.products.find(p => p.id === item.productId);
      if (prod) {
        prod.stock += returnQty;
        state.movements.unshift({
          id: `mov_${Date.now()}`,
          date: new Date().toISOString(),
          productId: prod.id,
          productName: prod.name,
          type: 'Return',
          quantityChange: returnQty,
          remainingStock: prod.stock,
          reason: `${reason} (Restocked to inventory)`,
          reference: `RET-${sale.id}`,
          user: state.settings.currentUser.name
        });
      }
    }

    sale.status = 'Returned';
    saveState();
    document.getElementById('salesReturnModal').classList.add('hidden');
    showToast(`Return processed for ${sale.id}. ${restock ? 'Stock restored.' : 'Item flagged defective.'}`, 'info');
    renderCurrentScreen();
  }

  // -------------------------------------------------------------
  // 21. RECORD EXPENSE MODAL (Design 6.10)
  // -------------------------------------------------------------
  function openRecordExpenseModal() {
    const form = document.getElementById('expenseForm');
    form.reset();
    document.getElementById('expDate').value = '2026-11-22';
    document.getElementById('expenseModal').classList.remove('hidden');
  }

  function handleSaveExpense(e) {
    e.preventDefault();
    const title = document.getElementById('expTitle').value.trim();
    const category = document.getElementById('expCategory').value;
    const amount = parseFloat(document.getElementById('expAmount').value) || 0;
    const date = document.getElementById('expDate').value;
    const paymentMethod = document.getElementById('expPaymentMethod').value;
    const notes = document.getElementById('expNotes').value.trim();

    state.expenses.unshift({
      id: `exp_${Date.now()}`,
      title,
      category,
      amount,
      date,
      paymentMethod,
      notes
    });

    saveState();
    document.getElementById('expenseModal').classList.add('hidden');
    showToast(`Expense "${title}" saved.`, 'success');
    renderCurrentScreen();
  }

  // -------------------------------------------------------------
  // 22. NEW PURCHASE ORDER MODAL (Design 6.9)
  // -------------------------------------------------------------
  function openNewPurchaseModal() {
    const form = document.getElementById('purchaseForm');
    form.reset();
    document.getElementById('poDate').value = '2026-11-22';

    const supSelect = document.getElementById('poSupplier');
    supSelect.innerHTML = state.suppliers.map(s => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join('');

    populatePoProductRowSelects();
    document.getElementById('purchaseModal').classList.remove('hidden');
  }

  function populatePoProductRowSelects() {
    const selects = document.querySelectorAll('.po-product-select');
    selects.forEach(sel => {
      sel.innerHTML = state.products.map(p => `<option value="${p.id}" data-cost="${p.costPrice}">${escapeHtml(p.name)}</option>`).join('');
    });
  }

  function handleSavePurchase(e) {
    e.preventDefault();
    const supplier = document.getElementById('poSupplier').value;
    const date = document.getElementById('poDate').value;
    const autoReceive = document.getElementById('poAutoReceiveStock').checked;

    const rows = document.querySelectorAll('.po-item-row');
    const items = [];
    let totalCost = 0;

    rows.forEach(row => {
      const prodSelect = row.querySelector('.po-product-select');
      const prodId = prodSelect.value;
      const prod = state.products.find(p => p.id === prodId);
      const qty = parseInt(row.querySelector('.po-qty-input').value, 10) || 1;
      const unitCost = parseFloat(row.querySelector('.po-unit-cost-input').value) || 0;
      const lineCost = qty * unitCost;

      totalCost += lineCost;
      items.push({
        productId: prodId,
        productName: prod ? prod.name : 'Item',
        quantity: qty,
        unitCost: unitCost,
        lineCost: lineCost
      });

      // If auto-receive checked, increase inventory now
      if (autoReceive && prod) {
        prod.stock += qty;
        state.movements.unshift({
          id: `mov_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          date: `${date}T12:00:00`,
          productId: prod.id,
          productName: prod.name,
          type: 'Stock In',
          quantityChange: qty,
          remainingStock: prod.stock,
          reason: `Purchase receipt from ${supplier}`,
          reference: `PO-${803 + state.purchases.length}`,
          user: state.settings.currentUser.name
        });
      }
    });

    const poNumber = `PO-${803 + state.purchases.length}`;
    state.purchases.unshift({
      id: poNumber,
      date: date,
      supplier: supplier,
      itemsSummary: items.map(i => `${i.productName} (${i.quantity})`).join(', '),
      totalCost: totalCost,
      status: autoReceive ? 'Received' : 'Pending'
    });

    saveState();
    document.getElementById('purchaseModal').classList.add('hidden');
    showToast(`Purchase Order ${poNumber} created${autoReceive ? ' and stock added to inventory' : ''}.`, 'success');
    renderCurrentScreen();
  }

  // -------------------------------------------------------------
  // 23. CSV EXPORT & BACKUP
  // -------------------------------------------------------------
  function exportProductsToCsv() {
    const headers = ['Product ID', 'Name', 'SKU', 'Category', 'Cost Price', 'Selling Price', 'Stock', 'Reorder Threshold', 'Supplier'];
    const rows = state.products.map(p => [
      p.id,
      `"${p.name.replace(/"/g, '""')}"`,
      p.sku,
      `"${p.category}"`,
      p.costPrice,
      p.sellingPrice,
      p.stock,
      p.reorderThreshold,
      `"${p.supplier || ''}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadFile(csvContent, 'stockwise_products.csv', 'text/csv');
    showToast('Products exported to CSV successfully.', 'success');
  }

  function exportSalesToCsv() {
    const headers = ['Receipt #', 'Date', 'Customer', 'Items Count', 'Payment Method', 'Subtotal', 'Tax', 'Total Amount', 'Status'];
    const rows = state.sales.map(s => [
      s.id,
      s.date,
      `"${(s.customer || '').replace(/"/g, '""')}"`,
      s.items.length,
      s.paymentMethod,
      s.subtotal,
      s.tax,
      s.total,
      s.status
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadFile(csvContent, 'stockwise_sales.csv', 'text/csv');
    showToast('Sales records exported to CSV successfully.', 'success');
  }

  function downloadFile(content, fileName, contentType) {
    const blob = new Blob([content], { type: contentType });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 100);
  }

  // -------------------------------------------------------------
  // 24. GLOBAL SEARCH DROPDOWN
  // -------------------------------------------------------------
  function handleGlobalSearch(query) {
    const dropdown = document.getElementById('searchResultsDropdown');
    const q = query.toLowerCase().trim();

    if (!q || q.length < 2) {
      dropdown.classList.add('hidden');
      return;
    }

    const matchedProducts = state.products.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)).slice(0, 4);
    const matchedSales = state.sales.filter(s => s.id.toLowerCase().includes(q) || (s.customer || '').toLowerCase().includes(q)).slice(0, 3);

    if (matchedProducts.length === 0 && matchedSales.length === 0) {
      dropdown.innerHTML = `<div class="p-3 text-muted text-center" style="padding: 14px;">No matching records found for "${escapeHtml(q)}".</div>`;
      dropdown.classList.remove('hidden');
      return;
    }

    let html = '';
    if (matchedProducts.length > 0) {
      html += `<div class="dropdown-header"><span class="dropdown-title">Products</span></div>`;
      matchedProducts.forEach(p => {
        html += `
          <div class="search-result-item search-prod-result" data-id="${p.id}">
            <div>
              <strong>${escapeHtml(p.name)}</strong>
              <div class="text-muted" style="font-size: 11.5px;">SKU: ${escapeHtml(p.sku)} &bull; Stock: ${p.stock}</div>
            </div>
            <span>${formatMoney(p.sellingPrice)}</span>
          </div>
        `;
      });
    }

    if (matchedSales.length > 0) {
      html += `<div class="dropdown-header"><span class="dropdown-title">Sales Receipts</span></div>`;
      matchedSales.forEach(s => {
        html += `
          <div class="search-result-item search-sale-result" data-id="${s.id}">
            <div>
              <strong>${s.id}</strong>
              <div class="text-muted" style="font-size: 11.5px;">${escapeHtml(s.customer || 'Walk-in')} &bull; ${formatDate(s.date)}</div>
            </div>
            <strong>${formatMoney(s.total)}</strong>
          </div>
        `;
      });
    }

    dropdown.innerHTML = html;
    dropdown.classList.remove('hidden');

    dropdown.querySelectorAll('.search-prod-result').forEach(el => {
      el.addEventListener('click', () => {
        dropdown.classList.add('hidden');
        openProductDetailsDrawer(el.getAttribute('data-id'));
      });
    });

    dropdown.querySelectorAll('.search-sale-result').forEach(el => {
      el.addEventListener('click', () => {
        dropdown.classList.add('hidden');
        const s = state.sales.find(item => item.id === el.getAttribute('data-id'));
        if (s) openReceiptModal(s);
      });
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // -------------------------------------------------------------
  // 25. EVENT ATTACHMENTS & INITIALIZATION
  // -------------------------------------------------------------
  function attachEventHandlers() {
    // Navigation Links
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        const screen = link.getAttribute('data-screen');
        switchScreen(screen);
      });
    });

    // Sidebar Open/Close Toggle (Handles both Desktop & Mobile screens)
    function toggleSidebar() {
      const isMobile = window.innerWidth <= 768;
      const sidebar = document.getElementById('sidebar');
      const backdrop = document.getElementById('sidebarBackdrop');
      const app = document.getElementById('app');

      if (isMobile) {
        const isOpen = sidebar.classList.contains('open');
        if (isOpen) {
          sidebar.classList.remove('open');
          backdrop.classList.remove('active');
        } else {
          sidebar.classList.add('open');
          backdrop.classList.add('active');
        }
      } else {
        // Desktop / Tablet landscape: collapse or expand sidebar
        app.classList.toggle('sidebar-collapsed');
      }
    }

    function closeSidebar() {
      const isMobile = window.innerWidth <= 768;
      const sidebar = document.getElementById('sidebar');
      const backdrop = document.getElementById('sidebarBackdrop');
      const app = document.getElementById('app');

      sidebar.classList.remove('open');
      backdrop.classList.remove('active');
      if (!isMobile) {
        app.classList.add('sidebar-collapsed');
      }
    }

    const menuToggleBtn = document.getElementById('mobileMenuToggle');
    if (menuToggleBtn) {
      menuToggleBtn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        toggleSidebar();
      });
    }

    const closeSidebarBtn = document.getElementById('closeSidebarBtn');
    if (closeSidebarBtn) {
      closeSidebarBtn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        closeSidebar();
      });
    }

    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    if (sidebarBackdrop) {
      sidebarBackdrop.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.remove('open');
        sidebarBackdrop.classList.remove('active');
      });
    }

    // Notification dropdown toggle
    const notifBtn = document.getElementById('notificationBtn');
    const notifDropdown = document.getElementById('notificationDropdown');
    notifBtn.addEventListener('click', e => {
      e.stopPropagation();
      notifDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', e => {
      if (!notifDropdown.contains(e.target) && !notifBtn.contains(e.target)) {
        notifDropdown.classList.add('hidden');
      }
      const searchDropdown = document.getElementById('searchResultsDropdown');
      if (searchDropdown && !searchDropdown.contains(e.target)) {
        searchDropdown.classList.add('hidden');
      }
    });

    // POS Record Sale triggers
    document.getElementById('quickRecordSaleBtn').addEventListener('click', openRecordSaleModal);
    document.getElementById('topRecordSaleBtn').addEventListener('click', openRecordSaleModal);
    document.getElementById('quickPOSBtn').addEventListener('click', openRecordSaleModal);
    const posTerminalBtn = document.getElementById('openRecordSaleTerminalBtn');
    if (posTerminalBtn) posTerminalBtn.addEventListener('click', openRecordSaleModal);

    // Quick Overview Action Buttons
    document.getElementById('quickAddProductBtn').addEventListener('click', () => openAddProductModal());
    document.getElementById('quickStockInBtn').addEventListener('click', () => openStockMovementModal('Stock In'));
    document.getElementById('quickStockAdjustBtn').addEventListener('click', () => openStockMovementModal('Adjustment'));
    document.getElementById('quickReportsBtn').addEventListener('click', () => switchScreen('reports'));

    // Overview Chart Period Tabs
    document.querySelectorAll('#chartPeriodGroup .btn-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#chartPeriodGroup .btn-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.overviewChartPeriod = tab.getAttribute('data-period');
        renderSalesLineChart(state.overviewChartPeriod);
      });
    });

    // Product search and filters
    const prodSearchInput = document.getElementById('productSearchInput');
    prodSearchInput.addEventListener('input', renderProductsCatalog);
    document.getElementById('productCategoryFilter').addEventListener('change', renderProductsCatalog);
    document.getElementById('productStatusFilter').addEventListener('change', renderProductsCatalog);
    document.getElementById('productSupplierFilter').addEventListener('change', renderProductsCatalog);

    document.getElementById('clearProductFiltersBtn').addEventListener('click', () => {
      prodSearchInput.value = '';
      document.getElementById('productCategoryFilter').value = 'all';
      document.getElementById('productStatusFilter').value = 'all';
      document.getElementById('productSupplierFilter').value = 'all';
      renderProductsCatalog();
    });

    // Table sorting
    document.querySelectorAll('#productsTable th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const col = th.getAttribute('data-sort');
        if (state.productSort.column === col) {
          state.productSort.direction = state.productSort.direction === 'asc' ? 'desc' : 'asc';
        } else {
          state.productSort.column = col;
          state.productSort.direction = 'asc';
        }
        renderProductsCatalog();
      });
    });

    // Product Actions
    document.getElementById('openAddProductModalBtn').addEventListener('click', () => openAddProductModal());
    document.getElementById('emptyStateAddProductBtn').addEventListener('click', () => openAddProductModal());
    document.getElementById('productForm').addEventListener('submit', handleSaveProduct);
    document.getElementById('prodCostPrice').addEventListener('input', updateMarginHelper);
    document.getElementById('prodSellingPrice').addEventListener('input', updateMarginHelper);

    // Product Table delegates (view details, edit, stock in)
    const prodTable = document.getElementById('productsTable');
    prodTable.addEventListener('click', e => {
      const viewLink = e.target.closest('.view-product-link') || e.target.closest('.view-product-btn');
      if (viewLink) {
        e.preventDefault();
        openProductDetailsDrawer(viewLink.getAttribute('data-id'));
        return;
      }
      const editBtn = e.target.closest('.edit-product-btn');
      if (editBtn) {
        e.preventDefault();
        const p = state.products.find(item => item.id === editBtn.getAttribute('data-id'));
        if (p) openAddProductModal(p);
        return;
      }
      const stockInBtn = e.target.closest('.row-stock-in-btn');
      if (stockInBtn) {
        e.preventDefault();
        openStockMovementModal('Stock In', stockInBtn.getAttribute('data-id'));
        return;
      }
    });

    // Low stock row button in overview
    document.getElementById('overviewLowStockTableBody').addEventListener('click', e => {
      const btn = e.target.closest('.quick-stock-in-row-btn');
      if (btn) {
        openStockMovementModal('Stock In', btn.getAttribute('data-id'));
      }
    });

    // Drawer close
    document.getElementById('closeDrawerBtn').addEventListener('click', () => {
      document.getElementById('productDetailsDrawer').classList.add('hidden');
    });

    // Stock Movement Modal Actions
    document.getElementById('openStockInModalBtn').addEventListener('click', () => openStockMovementModal('Stock In'));
    document.getElementById('openStockAdjustModalBtn').addEventListener('click', () => openStockMovementModal('Adjustment'));
    document.getElementById('openStockOutModalBtn').addEventListener('click', () => openStockMovementModal('Stock Out'));
    document.getElementById('stockProductSelect').addEventListener('change', updateStockCurrentDisplay);
    document.getElementById('stockMovementForm').addEventListener('submit', handleConfirmStockMovement);

    // Inventory Movement filters
    document.getElementById('movementTypeFilter').addEventListener('change', renderInventoryMovements);
    document.getElementById('movementSearchInput').addEventListener('input', renderInventoryMovements);

    // Sales table search and filters
    document.getElementById('salesSearchInput').addEventListener('input', renderSalesHistory);
    document.getElementById('salesPaymentFilter').addEventListener('change', renderSalesHistory);
    document.getElementById('salesStatusFilter').addEventListener('change', renderSalesHistory);

    // Sales Table delegates (View receipt, Return)
    document.getElementById('salesTableBody').addEventListener('click', e => {
      const recBtn = e.target.closest('.view-receipt-btn');
      if (recBtn) {
        const sale = state.sales.find(s => s.id === recBtn.getAttribute('data-id'));
        if (sale) openReceiptModal(sale);
        return;
      }
      const retBtn = e.target.closest('.return-sale-btn');
      if (retBtn) {
        openSalesReturnModal(retBtn.getAttribute('data-id'));
        return;
      }
    });

    // Sales Return form
    document.getElementById('returnItemSelect').addEventListener('change', updateReturnRefundCalculation);
    document.getElementById('returnQuantityInput').addEventListener('input', updateReturnRefundCalculation);
    document.getElementById('salesReturnForm').addEventListener('submit', handleConfirmReturn);

    // POS Interactions
    document.getElementById('posProductSearchInput').addEventListener('input', () => {
      const activePill = document.querySelector('#posCategoryPills .category-pill.active');
      renderPosProductCatalog(activePill ? activePill.getAttribute('data-cat') : 'all');
    });
    document.getElementById('clearCartBtn').addEventListener('click', () => {
      state.currentCart = [];
      renderPosCart();
    });
    document.getElementById('posDiscountInput').addEventListener('input', renderPosCart);

    document.querySelectorAll('#posPaymentTabs .pay-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#posPaymentTabs .pay-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
      });
    });

    document.getElementById('confirmCompleteSaleBtn').addEventListener('click', completeSale);

    // Receipt Modal Actions
    document.getElementById('printReceiptBtn').addEventListener('click', () => window.print());
    document.getElementById('closeReceiptModalBtn').addEventListener('click', () => {
      document.getElementById('receiptModal').classList.add('hidden');
    });
    document.getElementById('recordAnotherSaleBtn').addEventListener('click', () => {
      document.getElementById('receiptModal').classList.add('hidden');
      openRecordSaleModal();
    });

    // Purchases & Expenses Actions
    document.getElementById('openNewPurchaseModalBtn').addEventListener('click', openNewPurchaseModal);
    document.getElementById('purchaseForm').addEventListener('submit', handleSavePurchase);
    document.getElementById('addPoLineBtn').addEventListener('click', () => {
      const container = document.getElementById('poItemsContainer');
      const newRow = document.createElement('div');
      newRow.className = 'po-item-row form-row mb-sm';
      newRow.innerHTML = `
        <div class="col-6">
          <select class="form-select po-product-select" required>
            ${state.products.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="col-3">
          <input type="number" class="form-control po-qty-input" placeholder="Quantity" min="1" value="10" required>
        </div>
        <div class="col-3">
          <input type="number" class="form-control po-unit-cost-input" placeholder="Unit Cost ($)" step="0.01" min="0" value="5.00" required>
        </div>
      `;
      container.appendChild(newRow);
    });

    document.getElementById('purchasesTableBody').addEventListener('click', e => {
      const receiveBtn = e.target.closest('.receive-po-btn');
      if (receiveBtn) {
        const po = state.purchases.find(p => p.id === receiveBtn.getAttribute('data-id'));
        if (po) {
          po.status = 'Received';
          saveState();
          showToast(`Goods for ${po.id} marked as received.`, 'success');
          renderPurchasesAndSuppliers();
        }
      }
    });

    document.getElementById('openRecordExpenseModalBtn').addEventListener('click', openRecordExpenseModal);
    document.getElementById('expenseForm').addEventListener('submit', handleSaveExpense);

    document.getElementById('expensesTableBody').addEventListener('click', e => {
      const delBtn = e.target.closest('.delete-expense-btn');
      if (delBtn) {
        const expId = delBtn.getAttribute('data-id');
        state.expenses = state.expenses.filter(item => item.id !== expId);
        saveState();
        showToast('Expense record removed.', 'info');
        renderExpenses();
      }
    });

    // Reports Actions
    document.querySelectorAll('#reportPresetButtons .btn-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#reportPresetButtons .btn-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.reportPreset = btn.getAttribute('data-preset');
        document.getElementById('reportPeriodText').textContent = btn.textContent;
        renderReports();
      });
    });

    document.getElementById('printReportBtn').addEventListener('click', () => window.print());
    document.getElementById('exportReportCsvBtn').addEventListener('click', exportSalesToCsv);

    // CSV Exports
    document.getElementById('exportProductsCsvBtn').addEventListener('click', exportProductsToCsv);
    document.getElementById('exportSalesCsvBtn').addEventListener('click', exportSalesToCsv);

    document.getElementById('importProductsCsvBtn').addEventListener('click', () => {
      showToast('Ready for CSV import. Select product columns matching Name, SKU, Cost, Price, Stock.', 'info');
    });

    // Global Search
    const globalSearch = document.getElementById('globalSearchInput');
    globalSearch.addEventListener('input', e => handleGlobalSearch(e.target.value));

    // Keyboard shortcut (Ctrl+K or Cmd+K) to focus search
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        globalSearch.focus();
        globalSearch.select();
      }
    });

    // Settings Forms
    document.getElementById('storeSettingsForm').addEventListener('submit', e => {
      e.preventDefault();
      state.settings.storeName = document.getElementById('settingStoreName').value.trim();
      state.settings.businessType = document.getElementById('settingBusinessType').value;
      state.settings.currency = document.getElementById('settingCurrency').value;
      state.settings.timezone = document.getElementById('settingTimezone').value;

      const currSymbols = { USD: '$', EUR: '€', GBP: '£', PKR: '₨', INR: '₹', CAD: '$', AUD: '$' };
      state.settings.currencySymbol = currSymbols[state.settings.currency] || '$';

      saveState();
      showToast('Store settings updated.', 'success');
      renderCurrentScreen();
    });

    document.getElementById('taxSettingsForm').addEventListener('submit', e => {
      e.preventDefault();
      state.settings.enableTax = document.getElementById('settingEnableTax').checked;
      state.settings.taxRate = parseFloat(document.getElementById('settingTaxRate').value) || 0;
      state.settings.preventNegativeStock = document.getElementById('settingPreventNegativeStock').checked;

      saveState();
      showToast('Tax and inventory rules saved.', 'success');
      renderCurrentScreen();
    });

    // Backup & Restore
    document.getElementById('exportFullJsonBackupBtn').addEventListener('click', () => {
      const json = JSON.stringify(state, null, 2);
      downloadFile(json, `stockwise_backup_${Date.now()}.json`, 'application/json');
      showToast('Complete store JSON backup downloaded.', 'success');
    });

    document.getElementById('resetSampleDataBtn').addEventListener('click', () => {
      if (confirm('Are you sure you want to restore default demo inventory and sales data?')) {
        localStorage.removeItem(STORAGE_KEY);
        state.settings = { ...DEFAULT_SETTINGS };
        state.products = [...DEFAULT_PRODUCTS];
        state.suppliers = [...DEFAULT_SUPPLIERS];
        state.customers = [...DEFAULT_CUSTOMERS];
        state.sales = [...DEFAULT_SALES];
        state.movements = [...DEFAULT_MOVEMENTS];
        state.purchases = [...DEFAULT_PURCHASES];
        state.expenses = [...DEFAULT_EXPENSES];
        saveState();
        showToast('Restored default demo data.', 'info');
        renderCurrentScreen();
      }
    });

    // Onboarding checklist dismiss
    const dismissBannerBtn = document.getElementById('dismissOnboardingBtn');
    if (dismissBannerBtn) {
      dismissBannerBtn.addEventListener('click', () => {
        document.getElementById('onboardingBanner').style.display = 'none';
        state.settings.onboardingDismissed = true;
        saveState();
      });
    }

    // Modal Close Buttons (delegated for all modal boxes)
    document.querySelectorAll('.close-modal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.modal-overlay').forEach(modal => modal.classList.add('hidden'));
      });
    });

    // Full-page Login & Sign Up Gate Events (Design 6.1)
    const tabSignIn = document.getElementById('tabSignIn');
    const tabCreateStore = document.getElementById('tabCreateStore');
    const formSignInContainer = document.getElementById('formSignInContainer');
    const formCreateStoreContainer = document.getElementById('formCreateStoreContainer');

    if (tabSignIn && tabCreateStore) {
      tabSignIn.addEventListener('click', () => {
        tabSignIn.classList.add('active');
        tabCreateStore.classList.remove('active');
        formSignInContainer.classList.remove('hidden');
        formCreateStoreContainer.classList.add('hidden');
      });

      tabCreateStore.addEventListener('click', () => {
        tabCreateStore.classList.add('active');
        tabSignIn.classList.remove('active');
        formCreateStoreContainer.classList.remove('hidden');
        formSignInContainer.classList.add('hidden');
      });
    }

    // Toggle Login Password visibility
    const toggleLoginPassBtn = document.getElementById('toggleLoginPasswordBtn');
    if (toggleLoginPassBtn) {
      toggleLoginPassBtn.addEventListener('click', () => {
        const passInput = document.getElementById('loginPassword');
        passInput.type = passInput.type === 'password' ? 'text' : 'password';
      });
    }

    // Forgot password hint
    const linkForgot = document.getElementById('linkForgotPassword');
    if (linkForgot) {
      linkForgot.addEventListener('click', e => {
        e.preventDefault();
        showToast('Demo store password is: password123 for john@metrogoods.com', 'info');
      });
    }

    // Sign In Form Submission
    const signInForm = document.getElementById('signInForm');
    if (signInForm) {
      signInForm.addEventListener('submit', e => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const pass = document.getElementById('loginPassword').value;

        if (!email || !pass) {
          showToast('Please enter both email/phone and password.', 'warning');
          return;
        }

        state.settings.currentUser.email = email;
        saveState();
        enterMainApp(`Welcome back! Signed in as ${email}.`);
      });
    }

    // Quick 1-Click Demo Login
    const quickDemoBtn = document.getElementById('quickDemoLoginBtn');
    if (quickDemoBtn) {
      quickDemoBtn.addEventListener('click', () => {
        document.getElementById('loginEmail').value = 'john@metrogoods.com';
        document.getElementById('loginPassword').value = 'password123';
        state.settings.currentUser.email = 'john@metrogoods.com';
        state.settings.currentUser.name = 'John Doe';
        saveState();
        enterMainApp('Signed in as Demo Store Owner.');
      });
    }

    // Create New Store Form Submission
    const createStoreForm = document.getElementById('createStoreForm');
    if (createStoreForm) {
      createStoreForm.addEventListener('submit', e => {
        e.preventDefault();
        const fullName = document.getElementById('signupFullName').value.trim();
        const storeName = document.getElementById('signupStoreName').value.trim();
        const email = document.getElementById('signupEmail').value.trim();
        const currency = document.getElementById('signupCurrency').value;
        const pass = document.getElementById('signupPassword').value;
        const confirmPass = document.getElementById('signupConfirmPassword').value;

        if (pass !== confirmPass) {
          showToast('Passwords do not match. Please verify.', 'danger');
          return;
        }

        state.settings.storeName = storeName;
        state.settings.currentUser = { name: fullName, email: email, role: 'Owner' };
        state.settings.currency = currency;
        const currSymbols = { USD: '$', EUR: '€', GBP: '£', PKR: '₨', INR: '₹', CAD: '$', AUD: '$' };
        state.settings.currencySymbol = currSymbols[currency] || '$';

        saveState();
        enterMainApp(`Store "${storeName}" created! Welcome to Stockwise.`);
      });
    }

    // Logout Button in Sidebar Footer
    const logoutBtn = document.getElementById('authLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        showAuthGate();
        showToast('You have signed out. Please sign in to access your store.', 'info');
      });
    }
  }

  // -------------------------------------------------------------
  // 26. APP BOOTSTRAP
  // -------------------------------------------------------------
  function init() {
    loadState();
    attachEventHandlers();

    // Check if onboarding was dismissed
    if (state.settings.onboardingDismissed) {
      const banner = document.getElementById('onboardingBanner');
      if (banner) banner.style.display = 'none';
    }

    // Default to overview screen or hash if present
    const hash = window.location.hash.replace('#', '');
    if (hash && screenMeta[hash]) {
      state.currentScreen = hash;
    } else {
      state.currentScreen = 'overview';
    }

    // Check Authentication: show login page first before entering main website
    const isRemembered = localStorage.getItem('stockwise_authenticated') === 'true';
    if (isRemembered) {
      enterMainApp();
    } else {
      showAuthGate();
    }
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
