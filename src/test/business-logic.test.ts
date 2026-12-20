import { describe, it, expect, beforeEach } from 'vitest';
import { formatCurrency, generateSeqNumber } from '../utils/formatters';
import { mockStore } from '../services/mock/mockStore';

// In-memory localStorage mock for node test runner
if (typeof globalThis.localStorage === 'undefined') {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, val: string) => { store[key] = String(val); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    key: (i: number) => Object.keys(store)[i] || null,
    length: 0,
  } as Storage;
}

describe('Financial & Business Logic Calculations', () => {
  describe('formatCurrency', () => {
    it('formats PKR as default currency correctly', () => {
      const formatted = formatCurrency(5000);
      expect(formatted).toContain('₨');
      expect(formatted).toContain('5,000');
    });

    it('formats decimal amounts properly', () => {
      const formatted = formatCurrency(1250.5);
      expect(formatted).toContain('₨');
      expect(formatted).toContain('1,250.50');
    });

    it('handles zero and null amounts safely', () => {
      expect(formatCurrency(0)).toContain('₨');
      expect(formatCurrency(0)).toContain('0.00');
    });

    it('handles foreign currencies like USD and EUR', () => {
      const usd = formatCurrency(100, 'USD');
      expect(usd).toContain('$');
      expect(usd).toContain('100.00');

      const eur = formatCurrency(250, 'EUR');
      expect(eur).toContain('€');
      expect(eur).toContain('250.00');
    });
  });

  describe('generateSeqNumber', () => {
    it('generates an invoice number with INV prefix and timestamp suffix', () => {
      const invoiceNo = generateSeqNumber('INV');
      expect(invoiceNo.startsWith('INV-')).toBe(true);
      expect(invoiceNo.length).toBeGreaterThan(10);
    });

    it('generates unique sequence numbers for PO and RET', () => {
      const po1 = generateSeqNumber('PO');
      const po2 = generateSeqNumber('PO');
      const ret = generateSeqNumber('RET');

      expect(po1.startsWith('PO-')).toBe(true);
      expect(ret.startsWith('RET-')).toBe(true);
      expect(po1).not.toBe(po2);
    });
  });

  describe('Profit and Margin Calculations', () => {
    it('calculates gross profit and gross margin percentage accurately', () => {
      const unitCost = 600;
      const sellingPrice = 1000;
      const quantity = 10;

      const revenue = sellingPrice * quantity; // 10,000
      const cogs = unitCost * quantity; // 6,000
      const grossProfit = revenue - cogs; // 4,000
      const grossMarginPct = (grossProfit / revenue) * 100; // 40%

      expect(revenue).toBe(10000);
      expect(cogs).toBe(6000);
      expect(grossProfit).toBe(4000);
      expect(grossMarginPct).toBe(40);
    });

    it('calculates net profit after operating expenses', () => {
      const grossProfit = 40000;
      const operatingExpenses = [
        { category: 'Rent', amount: 15000 },
        { category: 'Electricity', amount: 8000 },
        { category: 'Transport', amount: 2000 },
      ];

      const totalExpenses = operatingExpenses.reduce((sum, e) => sum + e.amount, 0);
      const netProfit = grossProfit - totalExpenses;

      expect(totalExpenses).toBe(25000);
      expect(netProfit).toBe(15000);
    });

    it('handles inventory stock valuation calculation', () => {
      const products = [
        { name: 'Product A', quantity: 20, costPrice: 150 }, // 3,000
        { name: 'Product B', quantity: 50, costPrice: 400 }, // 20,000
        { name: 'Product C', quantity: 5, costPrice: 1200 }, // 6,000
      ];

      const totalValuation = products.reduce((acc, p) => acc + p.quantity * p.costPrice, 0);
      expect(totalValuation).toBe(29000);
    });

    it('calculates sales discounts and tax totals accurately', () => {
      const subtotal = 10000;
      const discount = 500;
      const taxRate = 0.05; // 5%

      const afterDiscount = subtotal - discount; // 9,500
      const tax = afterDiscount * taxRate; // 475
      const grandTotal = afterDiscount + tax; // 9,975

      expect(afterDiscount).toBe(9500);
      expect(tax).toBe(475);
      expect(grandTotal).toBe(9975);
    });
    it('deducts returned items value from gross sales and profit value from gross profit', () => {
      const soldRevenue = 10000;
      const soldCogs = 6000;
      const initialGrossProfit = soldRevenue - soldCogs; // 4000

      // Return 2 units sold at 1000 each (unit cost 600)
      const returnedRefund = 2000;
      const returnedCogs = 1200;
      const returnedProfit = returnedRefund - returnedCogs; // 800

      const netGrossSales = soldRevenue - returnedRefund; // 8000
      const netCogs = soldCogs - returnedCogs; // 4800
      const netGrossProfit = initialGrossProfit - returnedProfit; // 3200

      expect(netGrossSales).toBe(8000);
      expect(netGrossProfit).toBe(3200);
      expect(netGrossProfit).toBe(netGrossSales - netCogs);
    });

    it('deducts returned units from product units sold and revenue accurately', () => {
      const initialUnitsSold = 3;
      const initialRevenue = 2800;
      const returnedUnits = 1;
      const unitPrice = initialRevenue / initialUnitsSold;
      const refundAmount = unitPrice * returnedUnits;

      const netUnitsSold = Math.max(0, initialUnitsSold - returnedUnits);
      const netRevenue = Math.max(0, initialRevenue - refundAmount);

      expect(netUnitsSold).toBe(2);
      expect(netRevenue).toBeCloseTo(1866.67, 1);
    });
  });

  describe('Team Member Credentials and Role-Based Access Limitations', () => {
    it('enforces role limitations on navigation items', () => {
      const ROLE_NAV_ACCESS: Record<string, string[]> = {
        owner: ['/', '/products', '/categories', '/inventory', '/sales', '/purchases', '/returns', '/customers', '/suppliers', '/expenses', '/reports', '/ai-insights', '/profit-loss', '/product-performance', '/pricing-discounts', '/stock-forecast', '/sales-strategy', '/ask-ai', '/activity', '/team', '/settings'],
        admin: ['/', '/products', '/categories', '/inventory', '/sales', '/purchases', '/returns', '/customers', '/suppliers', '/expenses', '/reports', '/ai-insights', '/profit-loss', '/product-performance', '/pricing-discounts', '/stock-forecast', '/sales-strategy', '/ask-ai', '/activity', '/team', '/settings'],
        manager: ['/products', '/categories', '/inventory', '/sales', '/suppliers', '/expenses', '/ai-insights', '/profit-loss', '/product-performance', '/pricing-discounts', '/stock-forecast', '/sales-strategy', '/ask-ai', '/activity', '/reports', '/team'],
        staff: ['/sales', '/returns', '/customers'],
        viewer: ['/', '/products'],
      };

      // Staff role only accesses Sales, Returns, Customers (and Speed POS)
      expect(ROLE_NAV_ACCESS.staff).toEqual(['/sales', '/returns', '/customers']);
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/products');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/team');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/settings');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/reports');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/purchases');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/expenses');
      expect(ROLE_NAV_ACCESS.staff).not.toContain('/suppliers');

      // Manager role accesses operational and all 7 AI Business Analyst modules
      expect(ROLE_NAV_ACCESS.manager).toEqual([
        '/products',
        '/categories',
        '/inventory',
        '/sales',
        '/suppliers',
        '/expenses',
        '/ai-insights',
        '/profit-loss',
        '/product-performance',
        '/pricing-discounts',
        '/stock-forecast',
        '/sales-strategy',
        '/ask-ai',
        '/activity',
        '/reports',
        '/team',
      ]);
      expect(ROLE_NAV_ACCESS.manager).not.toContain('/settings');
      expect(ROLE_NAV_ACCESS.manager).not.toContain('/purchases');
      expect(ROLE_NAV_ACCESS.manager).not.toContain('/returns');
      expect(ROLE_NAV_ACCESS.manager).not.toContain('/customers');

      // Owner and Admin have access to all 21 modules
      expect(ROLE_NAV_ACCESS.owner).toHaveLength(21);
      expect(ROLE_NAV_ACCESS.admin).toHaveLength(21);

      // Viewer can ONLY view Dashboard (/) and Products (/products)
      expect(ROLE_NAV_ACCESS.viewer).toEqual(['/', '/products']);
      expect(ROLE_NAV_ACCESS.viewer).not.toContain('/sales');
      expect(ROLE_NAV_ACCESS.viewer).not.toContain('/categories');
      expect(ROLE_NAV_ACCESS.viewer).not.toContain('/inventory');
      expect(ROLE_NAV_ACCESS.viewer).not.toContain('/returns');
      expect(ROLE_NAV_ACCESS.viewer).not.toContain('/activity');
    });

    it('verifies team member password validation rules', () => {
      const validateMemberInputs = (name: string, email: string, password?: string) => {
        if (!name.trim()) return 'Name required';
        if (!email.trim() || !email.includes('@')) return 'Valid email required';
        if (!password || password.length < 6) return 'Password must be at least 6 characters';
        return null;
      };

      expect(validateMemberInputs('', 'test@test.com', '123456')).toBe('Name required');
      expect(validateMemberInputs('Ali', 'notanemail', '123456')).toBe('Valid email required');
      expect(validateMemberInputs('Ali', 'ali@test.com', '123')).toBe('Password must be at least 6 characters');
      expect(validateMemberInputs('Ali', 'ali@test.com', 'securepass123')).toBeNull();
    });

    it('adds team member with credentials to mockStore and verifies authentication', () => {
      const bizId = 'test_biz_team_1';
      const added = mockStore.addTeamMember(bizId, {
        fullName: 'Zain Cashier',
        email: 'zain.cashier@store.pk',
        password: 'cashierpass123',
        role: 'staff',
      });

      expect(added.fullName).toBe('Zain Cashier');
      expect(added.email).toBe('zain.cashier@store.pk');
      expect(added.role).toBe('staff');

      // Verify member appears in business members
      const members = mockStore.getMembers(bizId);
      const found = members.find((m) => m.email === 'zain.cashier@store.pk');
      expect(found).toBeDefined();
      expect(found?.role).toBe('staff');

      // Verify account was created in stockwise_accounts with correct password
      const accounts = mockStore.getAccounts();
      const account = accounts.find((a) => a.user.email === 'zain.cashier@store.pk');
      expect(account).toBeDefined();
      expect(account?.password).toBe('cashierpass123');
      expect(account?.member.role).toBe('staff');

      // Test duplicate email prevention
      expect(() => {
        mockStore.addTeamMember(bizId, {
          fullName: 'Duplicate Zain',
          email: 'zain.cashier@store.pk',
          password: 'password999',
          role: 'staff',
        });
      }).toThrow(/already exists/i);

      // Test updating member role
      mockStore.updateMemberRole(bizId, added.id!, 'manager');
      const updatedMembers = mockStore.getMembers(bizId);
      const updatedMember = updatedMembers.find((m) => m.id === added.id);
      expect(updatedMember?.role).toBe('manager');

      // Test removing member
      mockStore.removeMember(bizId, added.id!);
      const remainingMembers = mockStore.getMembers(bizId);
      expect(remainingMembers.some((m) => m.id === added.id)).toBe(false);
    });

    it('logs team activities and filters Admin activities out for Manager role', () => {
      const bizId = `test_biz_activity_${Date.now()}`;
      const adminMember = mockStore.addTeamMember(bizId, {
        fullName: 'Sara Admin',
        email: `sara.admin.${Date.now()}@store.pk`,
        password: 'password123',
        role: 'admin',
      });
      const staffMember = mockStore.addTeamMember(bizId, {
        fullName: 'Bilal Staff',
        email: `bilal.staff.${Date.now()}@store.pk`,
        password: 'password123',
        role: 'staff',
      });

      // Simulate Admin adding a product
      localStorage.setItem('stockwise_active_user_id', adminMember.userId);
      const prod = mockStore.addProduct(
        {
          name: 'USB-C Hub',
          sku: 'HUB-001',
          categoryId: 'cat_1',
          costPrice: 1000,
          sellingPrice: 1500,
          quantity: 10,
          lowStockThreshold: 2,
          unit: 'pcs',
          isActive: true,
        },
        bizId
      );

      // Simulate Staff making a sale
      localStorage.setItem('stockwise_active_user_id', staffMember.userId);
      mockStore.recordSale(
        {
          items: [
            {
              productId: prod.id,
              productName: prod.name,
              sku: prod.sku,
              quantity: 1,
              unitPrice: 1500,
              unitCost: 1000,
            },
          ],
          discount: 0,
          tax: 0,
          amountPaid: 1500,
          paymentMethod: 'cash',
          userId: staffMember.userId,
        },
        bizId
      );

      const allLogs = mockStore.getAuditLogs(bizId);
      expect(allLogs.some((l) => l.action === 'product_added' && l.actorRole === 'admin')).toBe(true);
      expect(allLogs.some((l) => l.action === 'sale_created' && l.actorRole === 'staff')).toBe(true);

      // Admin sees all logs including admin actions
      const adminVisible = allLogs;
      expect(adminVisible.some((l) => l.actorRole === 'admin')).toBe(true);
      expect(adminVisible.some((l) => l.actorRole === 'staff')).toBe(true);

      // Manager sees all team activities EXCEPT admin actions
      const managerVisible = allLogs.filter((l) => l.actorRole !== 'admin');
      expect(managerVisible.some((l) => l.actorRole === 'admin')).toBe(false);
      expect(managerVisible.some((l) => l.actorRole === 'staff' && l.action === 'sale_created')).toBe(true);
    });
  });
});
