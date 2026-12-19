import {
  Product,
  Category,
  Customer,
  Supplier,
  Expense,
  Sale,
  SaleItem,
  Purchase,
  SaleReturn,
  StockMovement,
  AuditLog,
  Business,
  UserProfile,
  BusinessMember,
  UserRole,
} from '@/types';
import {
  INITIAL_PRODUCTS,
  INITIAL_CATEGORIES,
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIERS,
  INITIAL_EXPENSES,
  INITIAL_SALES,
  INITIAL_MOVEMENTS,
  DEMO_BUSINESS,
  DEMO_PROFILE,
  DEMO_MEMBER,
} from './demoData';
import { generateSeqNumber } from '@/utils/formatters';

export interface StoreAccount {
  user: UserProfile;
  business: Business;
  member: BusinessMember;
  password?: string;
}

function getActiveBizId(passedBizId?: string): string {
  if (passedBizId && passedBizId.trim()) return passedBizId;
  return localStorage.getItem('stockwise_active_business_id') || DEMO_BUSINESS.id;
}

function getOrInit<T>(key: string, initial: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    return initial;
  }
}

function save<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
}

export const mockStore = {
  // Accounts Registry
  getAccounts(): StoreAccount[] {
    const initial: StoreAccount[] = [
      {
        user: DEMO_PROFILE,
        business: DEMO_BUSINESS,
        member: DEMO_MEMBER,
        password: 'password123',
      },
    ];
    return getOrInit<StoreAccount>('stockwise_accounts', initial);
  },

  registerAccount(
    fullName: string,
    storeName: string,
    email: string,
    password?: string,
    currency: string = 'PKR',
    timezone: string = 'Asia/Karachi'
  ): StoreAccount {
    const businessId = `biz_${Date.now()}`;
    const userId = `user_${Date.now()}`;

    const newBusiness: Business = {
      id: businessId,
      name: storeName.trim(),
      ownerId: userId,
      currency: currency || 'PKR',
      timezone: timezone || 'Asia/Karachi',
      lowStockThreshold: 10,
      preventNegativeStock: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const newProfile: UserProfile = {
      id: userId,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      activeBusinessId: businessId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const newMember: BusinessMember = {
      id: userId,
      userId,
      role: 'owner',
      permissions: ['all'],
      status: 'active',
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      joinedAt: new Date(),
    };

    const account: StoreAccount = {
      user: newProfile,
      business: newBusiness,
      member: newMember,
      password,
    };

    const accounts = this.getAccounts();
    accounts.push(account);
    save('stockwise_accounts', accounts);
    save(`stockwise_members_${businessId}`, [newMember]);

    // Set as active session
    localStorage.setItem('stockwise_active_business_id', businessId);
    localStorage.setItem('stockwise_active_user_id', userId);
    localStorage.setItem('stockwise_session_type', 'fresh_user');

    // Seed default categories for this new fresh store
    const defaultCategories: Category[] = [
      { id: `cat_${Date.now()}_1`, name: 'General', description: 'General items and goods', isActive: true, createdAt: new Date(), updatedAt: new Date() },
      { id: `cat_${Date.now()}_2`, name: 'Electronics & Gadgets', description: 'Phones, smartwatches, electronics', isActive: true, createdAt: new Date(), updatedAt: new Date() },
      { id: `cat_${Date.now()}_3`, name: 'Accessories', description: 'Cables, cases, chargers', isActive: true, createdAt: new Date(), updatedAt: new Date() },
      { id: `cat_${Date.now()}_4`, name: 'Supplies', description: 'Packaging and store supplies', isActive: true, createdAt: new Date(), updatedAt: new Date() },
    ];
    save(`stockwise_categories_${businessId}`, defaultCategories);

    // Initial log
    this.addAuditLog(businessId, {
      actorId: userId,
      actorName: fullName,
      action: 'store_registration',
      entityType: 'business',
      entityId: businessId,
      summary: `Created new business "${storeName}" with owner ${fullName}.`,
    });

    return account;
  },

  getBusinessById(businessId: string): Business | null {
    const accounts = this.getAccounts();
    const found = accounts.find((a) => a.business.id === businessId);
    if (found) return found.business;
    if (businessId === DEMO_BUSINESS.id) return DEMO_BUSINESS;
    return null;
  },

  updateBusinessDetails(businessId: string, updates: Partial<Business>): void {
    const accounts = this.getAccounts();
    const acc = accounts.find((a) => a.business.id === businessId);
    if (acc) {
      Object.assign(acc.business, updates, { updatedAt: new Date() });
      save('stockwise_accounts', accounts);
    }
  },

  // Business Members Management
  getMembers(businessId?: string): BusinessMember[] {
    const bId = getActiveBizId(businessId);
    let initialMembers: BusinessMember[] = [];
    if (bId === DEMO_BUSINESS.id) {
      initialMembers = [DEMO_MEMBER];
    } else {
      const accounts = this.getAccounts();
      const ownerAcc = accounts.find((a) => a.business.id === bId && a.member.role === 'owner');
      if (ownerAcc) {
        initialMembers = [ownerAcc.member];
      }
    }
    const members = getOrInit<BusinessMember>(`stockwise_members_${bId}`, initialMembers);

    // Synchronize with any accounts registered for this business
    const accounts = this.getAccounts().filter((a) => a.business.id === bId);
    let changed = false;
    for (const acc of accounts) {
      const idx = members.findIndex(
        (m) =>
          m.userId === acc.user.id ||
          (acc.user.email && m.email?.toLowerCase() === acc.user.email.toLowerCase())
      );
      if (idx === -1) {
        members.push(acc.member);
        changed = true;
      } else {
        if (members[idx].role !== acc.member.role) {
          members[idx].role = acc.member.role;
          changed = true;
        }
        if (!members[idx].email && acc.user.email) {
          members[idx].email = acc.user.email;
          changed = true;
        }
        if (!members[idx].fullName && acc.user.fullName) {
          members[idx].fullName = acc.user.fullName;
          changed = true;
        }
      }
    }
    if (changed) {
      save(`stockwise_members_${bId}`, members);
    }
    return members;
  },

  addTeamMember(
    businessId: string,
    data: {
      fullName: string;
      email: string;
      password?: string;
      role: UserRole;
      permissions?: string[];
    }
  ): BusinessMember {
    const bId = getActiveBizId(businessId);
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanName = data.fullName.trim();
    const role = data.role || 'staff';

    // Verify email uniqueness across accounts
    const accounts = this.getAccounts();
    const emailExists = accounts.some(
      (a) => a.user.email.toLowerCase() === cleanEmail
    );
    if (emailExists) {
      throw new Error(`An account with email "${data.email}" already exists.`);
    }

    const existingBusiness = this.getBusinessById(bId);
    const business: Business = existingBusiness || {
      id: bId,
      name: 'Business Store',
      ownerId: 'owner_user',
      currency: 'PKR',
      timezone: 'Asia/Karachi',
      lowStockThreshold: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const memberUserId = `user_mem_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const defaultPermissions: Record<UserRole, string[]> = {
      owner: ['all'],
      admin: [
        'manage_products',
        'manage_inventory',
        'manage_sales',
        'manage_purchases',
        'view_reports',
        'manage_team',
        'manage_settings',
      ],
      manager: [
        'manage_products',
        'manage_inventory',
        'manage_sales',
        'manage_purchases',
        'view_reports',
        'manage_expenses',
      ],
      staff: ['create_sale', 'view_products', 'view_inventory', 'process_return', 'manage_customers'],
      viewer: ['read_only'],
    };

    const newMember: BusinessMember = {
      id: memberUserId,
      userId: memberUserId,
      role,
      permissions: data.permissions || defaultPermissions[role] || ['read_only'],
      status: 'active',
      fullName: cleanName,
      email: cleanEmail,
      joinedAt: new Date(),
    };

    const newProfile: UserProfile = {
      id: memberUserId,
      fullName: cleanName,
      email: cleanEmail,
      activeBusinessId: business.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const newAccount: StoreAccount = {
      user: newProfile,
      business,
      member: newMember,
      password: data.password || 'password123',
    };

    accounts.push(newAccount);
    save('stockwise_accounts', accounts);

    const members = this.getMembers(business.id);
    if (!members.some((m) => m.userId === memberUserId || m.email?.toLowerCase() === cleanEmail)) {
      members.push(newMember);
      save(`stockwise_members_${business.id}`, members);
    }

    const actor = this.getActorInfo(business.id);
    this.addAuditLog(business.id, {
      ...actor,
      action: 'team_member_added',
      entityType: 'business',
      entityId: business.id,
      summary: `Added team member "${cleanName}" (${cleanEmail}) with role ${role.toUpperCase()}.`,
    });

    return newMember;
  },

  updateMemberRole(businessId: string, memberId: string, role: UserRole): void {
    const bId = getActiveBizId(businessId);
    const members = this.getMembers(bId);
    const m = members.find((mem) => mem.id === memberId || mem.userId === memberId);
    if (m) {
      m.role = role;
      save(`stockwise_members_${bId}`, members);
    }

    const accounts = this.getAccounts();
    const acc = accounts.find(
      (a) =>
        a.business.id === bId &&
        (a.member.id === memberId || a.member.userId === memberId || a.user.id === memberId)
    );
    if (acc) {
      acc.member.role = role;
      save('stockwise_accounts', accounts);
    }

    if (m) {
      const actor = this.getActorInfo(bId);
      this.addAuditLog(bId, {
        ...actor,
        action: 'team_role_updated',
        entityType: 'business',
        entityId: bId,
        summary: `Changed role for "${m.fullName || m.email || memberId}" to ${role.toUpperCase()}.`,
      });
    }
  },

  removeMember(businessId: string, memberId: string): void {
    const bId = getActiveBizId(businessId);
    const members = this.getMembers(bId);
    const toRemove = members.find((m) => m.id === memberId || m.userId === memberId);
    if (toRemove && toRemove.role === 'owner') {
      throw new Error('The business owner cannot be removed.');
    }

    const filteredMembers = members.filter((m) => m.id !== memberId && m.userId !== memberId);
    save(`stockwise_members_${bId}`, filteredMembers);

    const accounts = this.getAccounts();
    const updatedAccounts = accounts.filter(
      (a) =>
        !(
          a.business.id === bId &&
          (a.member.id === memberId || a.member.userId === memberId || a.user.id === memberId)
        )
    );
    save('stockwise_accounts', updatedAccounts);

    if (toRemove) {
      const actor = this.getActorInfo(bId);
      this.addAuditLog(bId, {
        ...actor,
        action: 'team_member_removed',
        entityType: 'business',
        entityId: bId,
        summary: `Revoked portal access for team member "${toRemove.fullName || memberId}".`,
      });
    }
  },

  // Products
  getProducts(businessId?: string): Product[] {
    const bId = getActiveBizId(businessId);
    if (bId === DEMO_BUSINESS.id) {
      return getOrInit<Product>('stockwise_products_demo', INITIAL_PRODUCTS);
    }
    return getOrInit<Product>(`stockwise_products_${bId}`, []);
  },

  addProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, businessId?: string): Product {
    const bId = getActiveBizId(businessId);
    const products = this.getProducts(bId);
    const newProduct: Product = {
      ...product,
      id: `prod_${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    products.unshift(newProduct);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);

    if (newProduct.quantity > 0) {
      this.addStockMovement(
        {
          productId: newProduct.id,
          productName: newProduct.name,
          type: 'adjustment',
          quantityChange: newProduct.quantity,
          quantityBefore: 0,
          quantityAfter: newProduct.quantity,
          unitCost: newProduct.costPrice,
          reason: 'Initial opening product stock',
          createdBy: 'admin',
        },
        bId
      );
    }

    const actor = this.getActorInfo(bId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'product_added',
      entityType: 'product',
      entityId: newProduct.id,
      summary: `Added product "${newProduct.name}" (SKU: ${newProduct.sku}, Qty: ${newProduct.quantity})`,
    });

    return newProduct;
  },

  updateProduct(id: string, updates: Partial<Product>, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const existing = this.getProducts(bId).find((p) => p.id === id);
    const products = this.getProducts(bId).map((p) =>
      p.id === id ? { ...p, ...updates, updatedAt: new Date() } : p
    );
    save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);

    const actor = this.getActorInfo(bId);
    const productName = updates.name || existing?.name || id;
    const isArchived = updates.isActive === false;
    this.addAuditLog(bId, {
      ...actor,
      action: isArchived ? 'product_archived' : 'product_updated',
      entityType: 'product',
      entityId: id,
      summary: isArchived
        ? `Archived product "${productName}"`
        : `Updated product "${productName}"`,
    });
  },

  deleteProduct(id: string, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const existing = this.getProducts(bId).find((p) => p.id === id);
    const products = this.getProducts(bId).filter((p) => p.id !== id);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);

    const actor = this.getActorInfo(bId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'product_deleted',
      entityType: 'product',
      entityId: id,
      summary: `Deleted product "${existing?.name || id}"`,
    });
  },

  // Categories
  getCategories(businessId?: string): Category[] {
    const bId = getActiveBizId(businessId);
    if (bId === DEMO_BUSINESS.id) {
      return getOrInit<Category>('stockwise_categories_demo', INITIAL_CATEGORIES);
    }
    return getOrInit<Category>(`stockwise_categories_${bId}`, [
      { id: `cat_${bId}_1`, name: 'General', description: 'General merchandise', isActive: true, createdAt: new Date(), updatedAt: new Date() },
    ]);
  },

  addCategory(category: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>, businessId?: string): Category {
    const bId = getActiveBizId(businessId);
    const categories = this.getCategories(bId);
    const newCat: Category = {
      ...category,
      id: `cat_${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    categories.push(newCat);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_categories_demo' : `stockwise_categories_${bId}`, categories);
    return newCat;
  },

  updateCategory(id: string, updates: Partial<Category>, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const categories = this.getCategories(bId).map((c) =>
      c.id === id ? { ...c, ...updates, updatedAt: new Date() } : c
    );
    save(bId === DEMO_BUSINESS.id ? 'stockwise_categories_demo' : `stockwise_categories_${bId}`, categories);
  },

  deleteCategory(id: string, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const categories = this.getCategories(bId).filter((c) => c.id !== id);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_categories_demo' : `stockwise_categories_${bId}`, categories);
  },

  // Customers
  getCustomers(businessId?: string): Customer[] {
    const bId = getActiveBizId(businessId);
    if (bId === DEMO_BUSINESS.id) {
      return getOrInit<Customer>('stockwise_customers_demo', INITIAL_CUSTOMERS);
    }
    return getOrInit<Customer>(`stockwise_customers_${bId}`, []);
  },

  addCustomer(customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>, businessId?: string): Customer {
    const bId = getActiveBizId(businessId);
    const customers = this.getCustomers(bId);
    const newCust: Customer = {
      ...customer,
      id: `cust_${Date.now()}`,
      totalPurchases: 0,
      totalSpent: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    customers.unshift(newCust);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_customers_demo' : `stockwise_customers_${bId}`, customers);

    const actor = this.getActorInfo(bId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'customer_added',
      entityType: 'customer',
      entityId: newCust.id,
      summary: `Added customer "${newCust.name}"`,
    });

    return newCust;
  },

  updateCustomer(id: string, updates: Partial<Customer>, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const customers = this.getCustomers(bId).map((c) =>
      c.id === id ? { ...c, ...updates, updatedAt: new Date() } : c
    );
    save(bId === DEMO_BUSINESS.id ? 'stockwise_customers_demo' : `stockwise_customers_${bId}`, customers);
  },

  deleteCustomer(id: string, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const customers = this.getCustomers(bId).filter((c) => c.id !== id);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_customers_demo' : `stockwise_customers_${bId}`, customers);
  },

  // Suppliers
  getSuppliers(businessId?: string): Supplier[] {
    const bId = getActiveBizId(businessId);
    if (bId === DEMO_BUSINESS.id) {
      return getOrInit<Supplier>('stockwise_suppliers_demo', INITIAL_SUPPLIERS);
    }
    return getOrInit<Supplier>(`stockwise_suppliers_${bId}`, []);
  },

  addSupplier(supplier: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>, businessId?: string): Supplier {
    const bId = getActiveBizId(businessId);
    const suppliers = this.getSuppliers(bId);
    const newSup: Supplier = {
      ...supplier,
      id: `sup_${Date.now()}`,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    suppliers.unshift(newSup);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_suppliers_demo' : `stockwise_suppliers_${bId}`, suppliers);

    const actor = this.getActorInfo(bId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'supplier_added',
      entityType: 'supplier',
      entityId: newSup.id,
      summary: `Added supplier "${newSup.name}"`,
    });

    return newSup;
  },

  updateSupplier(id: string, updates: Partial<Supplier>, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const suppliers = this.getSuppliers(bId).map((s) =>
      s.id === id ? { ...s, ...updates, updatedAt: new Date() } : s
    );
    save(bId === DEMO_BUSINESS.id ? 'stockwise_suppliers_demo' : `stockwise_suppliers_${bId}`, suppliers);
  },

  deleteSupplier(id: string, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const suppliers = this.getSuppliers(bId).filter((s) => s.id !== id);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_suppliers_demo' : `stockwise_suppliers_${bId}`, suppliers);
  },

  // Expenses
  getExpenses(businessId?: string): Expense[] {
    const bId = getActiveBizId(businessId);
    if (bId === DEMO_BUSINESS.id) {
      return getOrInit<Expense>('stockwise_expenses_demo', INITIAL_EXPENSES);
    }
    return getOrInit<Expense>(`stockwise_expenses_${bId}`, []);
  },

  addExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>, businessId?: string): Expense {
    const bId = getActiveBizId(businessId);
    const expenses = this.getExpenses(bId);
    const newExp: Expense = {
      ...expense,
      id: `exp_${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    expenses.unshift(newExp);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_expenses_demo' : `stockwise_expenses_${bId}`, expenses);

    const actor = this.getActorInfo(bId, expense.createdBy);
    this.addAuditLog(bId, {
      ...actor,
      action: 'expense_added',
      entityType: 'expense',
      entityId: newExp.id,
      summary: `Recorded expense "${newExp.title}" (${newExp.category}, Amount: ${newExp.amount})`,
    });

    return newExp;
  },

  deleteExpense(id: string, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const expenses = this.getExpenses(bId).filter((e) => e.id !== id);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_expenses_demo' : `stockwise_expenses_${bId}`, expenses);
  },

  // Sales
  getSales(businessId?: string): Sale[] {
    const bId = getActiveBizId(businessId);
    const rawSales = bId === DEMO_BUSINESS.id
      ? getOrInit<Sale>('stockwise_sales_demo', INITIAL_SALES)
      : getOrInit<Sale>(`stockwise_sales_${bId}`, []);

    // Ensure every sale has items array populated so returns and invoice details always work
    return rawSales.map((sale) => {
      if (sale.items && sale.items.length > 0) return sale;

      const products = this.getProducts(bId);
      const prod = products[0];
      const fallbackItem: SaleItem = {
        id: `item_${sale.id}_1`,
        productId: prod?.id || 'prod_fallback',
        productName: prod?.name || `${sale.saleNumber} - Purchased Items`,
        sku: prod?.sku || 'GEN-SKU',
        quantity: Math.max(1, sale.itemsCount || 1),
        unitPrice: sale.total / Math.max(1, sale.itemsCount || 1),
        unitCost: (prod?.costPrice || (sale.total * 0.7)) / Math.max(1, sale.itemsCount || 1),
        discount: sale.discount || 0,
        lineTotal: sale.total,
        createdAt: sale.createdAt || new Date(),
      };

      return {
        ...sale,
        items: [fallbackItem],
      };
    });
  },

  recordSale(
    payload: {
      customerId?: string;
      customerName?: string;
      items: {
        productId: string;
        productName: string;
        sku: string;
        quantity: number;
        unitPrice: number;
        unitCost: number;
      }[];
      discount: number;
      tax: number;
      amountPaid: number;
      paymentMethod: string;
      notes?: string;
      userId: string;
    },
    businessId?: string
  ): Sale {
    const bId = getActiveBizId(businessId);
    const products = this.getProducts(bId);

    for (const item of payload.items) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) throw new Error(`Product "${item.productName}" not found.`);
      if (prod.quantity < item.quantity) {
        throw new Error(`Insufficient stock for "${prod.name}". Available: ${prod.quantity}, Requested: ${item.quantity}`);
      }
    }

    const subtotal = payload.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const total = Math.max(0, subtotal - (payload.discount || 0) + (payload.tax || 0));
    const amountPaid = Math.min(total, Math.max(0, payload.amountPaid || 0));
    const balanceDue = Math.max(0, total - amountPaid);
    const paymentStatus = balanceDue === 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid';

    const saleItems: SaleItem[] = payload.items.map((i, idx) => ({
      id: `item_${Date.now()}_${idx}`,
      productId: i.productId,
      productName: i.productName,
      sku: i.sku,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      unitCost: i.unitCost,
      discount: 0,
      lineTotal: i.quantity * i.unitPrice,
      createdAt: new Date(),
    }));

    const newSale: Sale = {
      id: `sale_${Date.now()}`,
      saleNumber: generateSeqNumber('INV'),
      customerId: payload.customerId,
      customerName: payload.customerName || 'Walk-in Customer',
      subtotal,
      discount: payload.discount || 0,
      tax: payload.tax || 0,
      total,
      amountPaid,
      balanceDue,
      paymentMethod: payload.paymentMethod || 'Cash',
      paymentStatus,
      status: 'completed',
      itemsCount: payload.items.reduce((s, i) => s + i.quantity, 0),
      notes: payload.notes,
      createdBy: payload.userId,
      soldAt: new Date(),
      createdAt: new Date(),
      items: saleItems,
    };

    // Deduct stock
    for (const item of payload.items) {
      const pIdx = products.findIndex((p) => p.id === item.productId);
      if (pIdx >= 0) {
        const before = products[pIdx].quantity;
        const after = before - item.quantity;
        products[pIdx].quantity = after;

        this.addStockMovement(
          {
            productId: item.productId,
            productName: item.productName,
            type: 'sale',
            quantityChange: -item.quantity,
            quantityBefore: before,
            quantityAfter: after,
            unitCost: item.unitCost,
            referenceType: 'sale',
            referenceId: newSale.saleNumber,
            reason: `Sale ${newSale.saleNumber} to ${newSale.customerName}`,
            createdBy: payload.userId,
          },
          bId
        );
      }
    }
    save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);

    const sales = this.getSales(bId);
    sales.unshift(newSale);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_sales_demo' : `stockwise_sales_${bId}`, sales);

    if (payload.customerId) {
      const customers = this.getCustomers(bId);
      const cIdx = customers.findIndex((c) => c.id === payload.customerId);
      if (cIdx >= 0) {
        customers[cIdx].totalPurchases = (customers[cIdx].totalPurchases || 0) + 1;
        customers[cIdx].totalSpent = (customers[cIdx].totalSpent || 0) + total;
        save(bId === DEMO_BUSINESS.id ? 'stockwise_customers_demo' : `stockwise_customers_${bId}`, customers);
      }
    }

    const actor = this.getActorInfo(bId, payload.userId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'sale_created',
      entityType: 'sale',
      entityId: newSale.id,
      summary: `Completed sale ${newSale.saleNumber} for ${newSale.customerName} (${newSale.itemsCount} items, Total: ${newSale.total})`,
    });

    return newSale;
  },

  // Movements
  getStockMovements(businessId?: string): StockMovement[] {
    const bId = getActiveBizId(businessId);
    if (bId === DEMO_BUSINESS.id) {
      return getOrInit<StockMovement>('stockwise_movements_demo', INITIAL_MOVEMENTS);
    }
    return getOrInit<StockMovement>(`stockwise_movements_${bId}`, []);
  },

  addStockMovement(movement: Omit<StockMovement, 'id' | 'createdAt'>, businessId?: string): StockMovement {
    const bId = getActiveBizId(businessId);
    const movements = this.getStockMovements(bId);
    const newMov: StockMovement = {
      ...movement,
      id: `mov_${Date.now()}`,
      createdAt: new Date(),
    };
    movements.unshift(newMov);
    save(bId === DEMO_BUSINESS.id ? 'stockwise_movements_demo' : `stockwise_movements_${bId}`, movements);
    return newMov;
  },

  adjustStock(
    payload: {
      productId: string;
      newQuantity: number;
      reason: string;
      unitCost?: number;
      userId: string;
    },
    businessId?: string
  ): void {
    const bId = getActiveBizId(businessId);
    const products = this.getProducts(bId);
    const pIdx = products.findIndex((p) => p.id === payload.productId);
    if (pIdx < 0) throw new Error('Product not found.');

    const before = products[pIdx].quantity;
    const after = Math.max(0, payload.newQuantity);
    const change = after - before;

    products[pIdx].quantity = after;
    save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);

    this.addStockMovement(
      {
        productId: payload.productId,
        productName: products[pIdx].name,
        type: 'adjustment',
        quantityChange: change,
        quantityBefore: before,
        quantityAfter: after,
        unitCost: payload.unitCost || products[pIdx].costPrice,
        reason: payload.reason,
        createdBy: payload.userId,
      },
      bId
    );

    const actor = this.getActorInfo(bId, payload.userId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'stock_adjusted',
      entityType: 'inventory',
      entityId: payload.productId,
      summary: `Adjusted stock for "${products[pIdx].name}" from ${before} to ${after} (${payload.reason})`,
    });
  },

  // Purchases
  getPurchases(businessId?: string): Purchase[] {
    const bId = getActiveBizId(businessId);
    return getOrInit<Purchase>(`stockwise_purchases_${bId}`, []);
  },

  createPurchase(
    payload: {
      supplierId: string;
      supplierName: string;
      items: { productId: string; productName: string; sku: string; quantity: number; unitCost: number }[];
      discount: number;
      amountPaid: number;
      userId: string;
    },
    businessId?: string
  ): Purchase {
    const bId = getActiveBizId(businessId);
    const subtotal = payload.items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
    const total = Math.max(0, subtotal - (payload.discount || 0));
    const amountPaid = Math.min(total, payload.amountPaid || 0);
    const balanceDue = Math.max(0, total - amountPaid);

    const newPO: Purchase = {
      id: `po_${Date.now()}`,
      purchaseNumber: generateSeqNumber('PO'),
      supplierId: payload.supplierId,
      supplierName: payload.supplierName,
      subtotal,
      discount: payload.discount || 0,
      total,
      amountPaid,
      balanceDue,
      status: 'ordered',
      itemsCount: payload.items.reduce((s, i) => s + i.quantity, 0),
      purchasedAt: new Date(),
      createdBy: payload.userId,
      createdAt: new Date(),
    };

    const pos = this.getPurchases(bId);
    pos.unshift(newPO);
    save(`stockwise_purchases_${bId}`, pos);

    const actor = this.getActorInfo(bId, payload.userId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'purchase_created',
      entityType: 'purchase',
      entityId: newPO.id,
      summary: `Created purchase order ${newPO.purchaseNumber} from ${payload.supplierName} (Total: ${newPO.total})`,
    });

    return newPO;
  },

  receivePurchase(purchaseId: string, userId: string, businessId?: string): void {
    const bId = getActiveBizId(businessId);
    const pos = this.getPurchases(bId);
    const po = pos.find((p) => p.id === purchaseId);
    if (!po) throw new Error('Purchase order not found');
    if (po.status === 'received') throw new Error('Order is already marked as received');

    po.status = 'received';
    save(`stockwise_purchases_${bId}`, pos);

    const products = this.getProducts(bId);
    if (products.length > 0) {
      products[0].quantity += 10;
      save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);

      this.addStockMovement(
        {
          productId: products[0].id,
          productName: products[0].name,
          type: 'purchase',
          quantityChange: 10,
          quantityBefore: products[0].quantity - 10,
          quantityAfter: products[0].quantity,
          unitCost: products[0].costPrice,
          referenceType: 'purchase',
          referenceId: po.purchaseNumber,
          reason: `Goods receipt for PO ${po.purchaseNumber}`,
          createdBy: userId,
        },
        bId
      );
    }
  },

  // Returns
  getReturns(businessId?: string): SaleReturn[] {
    const bId = getActiveBizId(businessId);
    const rawReturns = getOrInit<SaleReturn>(`stockwise_returns_${bId}`, []);
    const sales = this.getSales(bId);

    return rawReturns.map((ret) => {
      if (ret.items && ret.items.length > 0) return ret;

      const matchedSale = sales.find((s) => s.id === ret.saleId);
      if (matchedSale && matchedSale.items && matchedSale.items.length > 0) {
        return {
          ...ret,
          items: matchedSale.items.map((si, idx) => ({
            id: `ret_item_${ret.id}_${idx}`,
            productId: si.productId,
            productName: si.productName,
            originalSaleItemId: si.id || `item_${idx}`,
            quantity: si.quantity || 1,
            refundAmount: si.lineTotal || ret.refundAmount,
            restock: true,
            createdAt: ret.returnedAt || new Date(),
          })),
        };
      }
      return ret;
    });
  },

  processReturn(
    payload: {
      saleId: string;
      saleNumber?: string;
      reason: string;
      refundAmount: number;
      restock?: boolean;
      productId?: string;
      quantity?: number;
      items?: {
        productId: string;
        productName?: string;
        quantity: number;
        refundAmount: number;
        restock: boolean;
      }[];
      userId: string;
    },
    businessId?: string
  ): SaleReturn {
    const bId = getActiveBizId(businessId);
    const sales = this.getSales(bId);
    const sIdx = sales.findIndex((s) => s.id === payload.saleId);
    const saleNum = sales[sIdx]?.saleNumber || payload.saleNumber || 'INV-DEMO';

    const normalizedItems = payload.items && payload.items.length > 0
      ? payload.items
      : payload.productId
      ? [{
          productId: payload.productId,
          productName: 'Item',
          quantity: payload.quantity || 1,
          refundAmount: payload.refundAmount,
          restock: payload.restock || false,
        }]
      : [];

    const newReturn: SaleReturn = {
      id: `ret_${Date.now()}`,
      returnNumber: generateSeqNumber('RET'),
      saleId: payload.saleId,
      saleNumber: saleNum,
      reason: payload.reason,
      refundAmount: payload.refundAmount,
      status: 'completed',
      createdBy: payload.userId,
      returnedAt: new Date(),
      createdAt: new Date(),
      items: normalizedItems.map((i, idx) => ({
        id: `ret_item_${Date.now()}_${idx}`,
        productId: i.productId,
        productName: i.productName || 'Item',
        originalSaleItemId: `item_${idx}`,
        quantity: i.quantity,
        refundAmount: i.refundAmount,
        restock: i.restock,
        createdAt: new Date(),
      })),
    };

    const returns = this.getReturns(bId);
    returns.unshift(newReturn);
    save(`stockwise_returns_${bId}`, returns);

    // Update original sale status to returned
    if (sIdx >= 0) {
      sales[sIdx].status = 'returned';
      save(bId === DEMO_BUSINESS.id ? 'stockwise_sales_demo' : `stockwise_sales_${bId}`, sales);
    }

    // Process stock restoration for returned items
    const products = this.getProducts(bId);
    let productsUpdated = false;

    for (const item of normalizedItems) {
      if (item.restock && item.productId && item.quantity > 0) {
        const pIdx = products.findIndex((p) => p.id === item.productId);
        if (pIdx >= 0) {
          const before = products[pIdx].quantity;
          const after = before + item.quantity;
          products[pIdx].quantity = after;
          productsUpdated = true;

          this.addStockMovement(
            {
              productId: item.productId,
              productName: products[pIdx].name,
              type: 'return',
              quantityChange: item.quantity,
              quantityBefore: before,
              quantityAfter: after,
              unitCost: products[pIdx].costPrice,
              referenceType: 'return',
              referenceId: newReturn.returnNumber,
              reason: `Customer return restocked: ${payload.reason}`,
              createdBy: payload.userId,
            },
            bId
          );
        }
      }
    }

    if (productsUpdated) {
      save(bId === DEMO_BUSINESS.id ? 'stockwise_products_demo' : `stockwise_products_${bId}`, products);
    }

    const actor = this.getActorInfo(bId, payload.userId);
    this.addAuditLog(bId, {
      ...actor,
      action: 'return_processed',
      entityType: 'return',
      entityId: newReturn.id,
      summary: `Processed return ${newReturn.returnNumber} for ${newReturn.saleNumber || payload.saleId} (Refund: ${newReturn.refundAmount})`,
    });

    return newReturn;
  },

  getActorInfo(businessId?: string, passedUserId?: string): { actorId: string; actorName: string; actorRole: UserRole } {
    const bId = getActiveBizId(businessId);
    const activeUserId = passedUserId || localStorage.getItem('stockwise_active_user_id') || '';
    const members = this.getMembers(bId);
    const matchedMember = members.find(
      (m) => m.userId === activeUserId || m.id === activeUserId
    );
    if (matchedMember) {
      return {
        actorId: matchedMember.userId,
        actorName: matchedMember.fullName || matchedMember.email || matchedMember.userId,
        actorRole: matchedMember.role,
      };
    }

    const accounts = this.getAccounts();
    const matchedAcc = accounts.find(
      (a) => a.user.id === activeUserId || a.member.userId === activeUserId
    );
    if (matchedAcc) {
      return {
        actorId: matchedAcc.user.id,
        actorName: matchedAcc.user.fullName || matchedAcc.user.email,
        actorRole: matchedAcc.member.role,
      };
    }

    return {
      actorId: activeUserId || 'system',
      actorName: activeUserId || 'Store User',
      actorRole: 'owner',
    };
  },

  // Audit Logs
  getAuditLogs(businessId?: string): AuditLog[] {
    const bId = getActiveBizId(businessId);
    const rawLogs = bId === DEMO_BUSINESS.id
      ? getOrInit<AuditLog>('stockwise_audit_demo', [
          {
            id: 'log_1',
            actorId: 'demo_user_001',
            actorName: 'Tariq Mehmood',
            actorRole: 'owner',
            action: 'initial_setup',
            entityType: 'business',
            entityId: DEMO_BUSINESS.id,
            summary: 'Initialized Stockwise store in Karachi timezone with PKR currency.',
            createdAt: new Date(),
          },
        ])
      : getOrInit<AuditLog>(`stockwise_audit_${bId}`, []);

    const members = this.getMembers(bId);
    return rawLogs.map((log) => {
      if (log.actorRole) return log;
      const member = members.find((m) => m.userId === log.actorId || m.id === log.actorId);
      return {
        ...log,
        actorRole: member?.role || (log.actorId === 'demo_user_001' ? 'owner' : 'staff'),
      };
    });
  },

  addAuditLog(businessId: string, log: Omit<AuditLog, 'id' | 'createdAt'>): void {
    const bId = getActiveBizId(businessId);
    const logs = this.getAuditLogs(bId);
    let actorRole = log.actorRole;
    if (!actorRole) {
      const members = this.getMembers(bId);
      const member = members.find((m) => m.userId === log.actorId || m.id === log.actorId);
      actorRole = member?.role;
    }

    logs.unshift({
      ...log,
      actorRole,
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      createdAt: new Date(),
    });
    save(bId === DEMO_BUSINESS.id ? 'stockwise_audit_demo' : `stockwise_audit_${bId}`, logs);
  },
};
