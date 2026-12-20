import { describe, it, expect } from 'vitest';
import {
  calculateProfitAndLossAndLeakage,
  DEFAULT_PRICING_POLICY,
  generatePricingRecommendations,
  simulateDiscountScenario,
} from '../utils/aiPhase2Calculations';

describe('AI Business Analyst — Phase 2 (P&L, Money Leakage, Pricing & Simulator)', () => {
  const now = new Date('2026-03-15T10:00:00.000Z');

  it('computes P&L statement, breakdowns, and detects money leakage findings accurately', () => {
    const report = calculateProfitAndLossAndLeakage({
      businessId: 'biz_2',
      currency: 'PKR',
      timezone: 'Asia/Karachi',
      preset: 'last_30_days',
      now,
      products: [
        { id: 'p1', name: 'Phone Case', sku: 'PC-1', categoryId: 'c1', costPrice: 500, sellingPrice: 1000, quantity: 20, isActive: true },
        { id: 'p2', name: 'Loss Charger', sku: 'LC-2', categoryId: 'c1', costPrice: 800, sellingPrice: 600, quantity: 5, isActive: true },
        { id: 'p3', name: 'Uncosted Cable', sku: 'UC-3', categoryId: 'c1', costPrice: 0, sellingPrice: 300, quantity: 10, isActive: true },
      ],
      categories: [{ id: 'c1', name: 'Accessories' }],
      sales: [
        {
          id: 's1',
          saleNumber: 'INV-1',
          status: 'completed',
          amountPaid: 1000,
          balanceDue: 600,
          paymentMethod: 'cash',
          createdBy: 'u1',
          createdByName: 'Ali',
          customerName: 'Zain',
          soldAt: new Date('2026-03-10T10:00:00.000Z'),
          items: [
            { productId: 'p1', productName: 'Phone Case', quantity: 1, unitPrice: 1000, unitCost: 500, discount: 0, lineTotal: 1000 },
            { productId: 'p2', productName: 'Loss Charger', quantity: 1, unitPrice: 600, unitCost: 800, discount: 0, lineTotal: 600 },
          ],
        },
        {
          id: 's2',
          saleNumber: 'INV-2',
          status: 'voided',
          total: 2000,
          soldAt: new Date('2026-03-11T10:00:00.000Z'),
          items: [],
        },
        {
          id: 's3',
          saleNumber: 'INV-3',
          status: 'voided',
          total: 1500,
          soldAt: new Date('2026-03-12T10:00:00.000Z'),
          items: [],
        },
      ],
      returns: [],
      expenses: [
        { id: 'e1', title: 'Store Rent', category: 'Rent', amount: 500, expenseDate: new Date('2026-03-05T10:00:00.000Z') },
        { id: 'e2', title: 'Store Rent', category: 'Rent', amount: 500, expenseDate: new Date('2026-03-05T12:00:00.000Z') },
      ],
      movements: [
        { id: 'm1', productId: 'p1', productName: 'Phone Case', type: 'damaged', quantityChange: -2, unitCost: 500, reason: 'Water damage', createdAt: new Date('2026-03-12T10:00:00.000Z') },
        { id: 'm2', productId: 'p1', productName: 'Phone Case', type: 'adjustment', quantityChange: -1, reason: 'fix', createdAt: new Date('2026-03-13T10:00:00.000Z') },
      ],
    });

    // Net sales = 1000 + 600 = 1600; COGS = 500 + 800 = 1300; Gross Profit = 300
    // Operating Expenses = 1000; Estimated Net Operating Profit = 300 - 1000 = -700
    expect(report.netSales).toBe(1600);
    expect(report.cogs).toBe(1300);
    expect(report.grossProfit).toBe(300);
    expect(report.operatingExpenses).toBe(1000);
    expect(report.estimatedNetOperatingProfit).toBe(-700);
    expect(report.cashCollected).toBe(1000);
    expect(report.outstandingBalances).toBe(600);

    // Leakage findings: below cost (loss=200), damaged stock (1000), unexplained adj, voided sales, unpaid bal, duplicate expense, missing cost
    const categories = report.leakageFindings.map((f) => f.category);
    expect(categories).toContain('below_cost_sale');
    expect(categories).toContain('damaged_or_missing_stock');
    expect(categories).toContain('unexplained_adjustment');
    expect(categories).toContain('voided_sales');
    expect(categories).toContain('unpaid_balances');
    expect(categories).toContain('duplicate_expense');
    expect(categories).toContain('missing_cost_records');
    expect(report.totalConfirmedLeakage).toBe(1200); // 200 below cost + 1000 damaged
  });

  it('generates deterministic pricing recommendations respecting business margin policy', () => {
    const recs = generatePricingRecommendations({
      policy: DEFAULT_PRICING_POLICY, // minGrossMarginPct = 15%
      periodStart: new Date('2026-02-15T00:00:00.000Z'),
      periodEnd: now,
      products: [
        { id: 'p_low', name: 'Low Margin Item', sku: 'LM-1', costPrice: 900, sellingPrice: 950, quantity: 10, isActive: true },
        { id: 'p_slow', name: 'Slow Overstock', sku: 'SO-2', costPrice: 400, sellingPrice: 1000, quantity: 25, isActive: true },
        { id: 'p_nocost', name: 'No Cost Item', sku: 'NC-3', costPrice: 0, sellingPrice: 500, quantity: 5, isActive: true },
      ],
      sales: [],
    });

    const lowRec = recs.find((r) => r.productId === 'p_low');
    expect(lowRec?.actionType).toBe('increase_price');
    expect(lowRec?.minimumSafePrice).toBeCloseTo(1058.82, 1);

    const slowRec = recs.find((r) => r.productId === 'p_slow');
    expect(slowRec?.actionType).toBe('clear_excess');
    expect(slowRec?.suggestedPrice).toBeLessThan(1000);

    const noCostRec = recs.find((r) => r.productId === 'p_nocost');
    expect(noCostRec?.actionType).toBe('investigate_costs');
    expect(noCostRec?.suggestedPrice).toBeNull();
  });

  it('simulates discount scenario and break-even extra units accurately', () => {
    const sim = simulateDiscountScenario({
      currentPrice: 1000,
      unitCost: 600,
      additionalCostPerUnit: 0,
      proposedDiscountPct: 20, // discountedPrice = 800, contrib = 200 (vs 400 current)
      expectedUnitsSold: 10,   // current total contrib = 4000 -> need 20 units at 200 = +10 extra units
      minGrossMarginPct: 30,   // proposed margin = 200/800 = 25% < 30% -> exceeds policy
    });

    expect(sim.discountedPrice).toBe(800);
    expect(sim.currentContributionPerUnit).toBe(400);
    expect(sim.proposedContributionPerUnit).toBe(200);
    expect(sim.proposedMarginPct).toBe(25);
    expect(sim.extraUnitsRequiredToBreakEven).toBe(10);
    expect(sim.exceedsMarginPolicy).toBe(true);
  });
});
