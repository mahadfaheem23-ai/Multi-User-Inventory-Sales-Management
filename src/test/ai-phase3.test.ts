import { describe, it, expect } from 'vitest';
import {
  computeProductPerformanceIntelligence,
  computeSalesStrategyReport,
  computeStockForecast,
} from '../utils/aiPhase3Calculations';

describe('AI Business Analyst — Phase 3 (Product Intelligence, Stock Forecast, Sales Strategy)', () => {
  const now = new Date('2026-03-20T12:00:00.000Z');
  const periodStart = new Date('2026-02-20T00:00:00.000Z');
  const prevStart = new Date('2026-01-21T00:00:00.000Z');
  const prevEnd = new Date('2026-02-19T23:59:59.999Z');

  it('classifies products into intelligence buckets and computes returns summary', () => {
    const res = computeProductPerformanceIntelligence({
      periodStart,
      periodEnd: now,
      prevStart,
      prevEnd,
      products: [
        { id: 'p_win', name: 'Winner Buds', sku: 'WB-1', costPrice: 500, sellingPrice: 1000, quantity: 20, isActive: true },
        { id: 'p_ret', name: 'Fragile Glass', sku: 'FG-2', costPrice: 200, sellingPrice: 500, quantity: 10, isActive: true },
        { id: 'p_slow', name: 'Dusty Dock', sku: 'DD-3', costPrice: 1000, sellingPrice: 1500, quantity: 25, isActive: true },
      ],
      sales: [
        // Previous period: 2 units of p_win
        {
          id: 's_prev',
          status: 'completed',
          soldAt: new Date('2026-02-10T10:00:00.000Z'),
          items: [{ productId: 'p_win', productName: 'Winner Buds', quantity: 2, unitPrice: 1000, unitCost: 500, lineTotal: 2000 }],
        },
        // Current period: 6 units of p_win (+200% growth, 50% margin, 20 stock -> potential_winners + best_sellers + most_profitable)
        {
          id: 's_cur1',
          status: 'completed',
          soldAt: new Date('2026-03-10T10:00:00.000Z'),
          items: [
            { productId: 'p_win', productName: 'Winner Buds', quantity: 6, unitPrice: 1000, unitCost: 500, lineTotal: 6000 },
            { productId: 'p_ret', productName: 'Fragile Glass', quantity: 4, unitPrice: 500, unitCost: 200, lineTotal: 2000 },
          ],
        },
      ],
      returns: [
        {
          id: 'r_1',
          status: 'completed',
          refundAmount: 500,
          returnedAt: new Date('2026-03-12T10:00:00.000Z'),
          items: [{ productId: 'p_ret', productName: 'Fragile Glass', quantity: 1, refundAmount: 500 }],
        },
      ],
    });

    const winner = res.items.find((i) => i.productId === 'p_win');
    expect(winner?.buckets).toContain('best_sellers');
    expect(winner?.buckets).toContain('most_profitable');
    expect(winner?.buckets).toContain('potential_winners');

    const fragile = res.items.find((i) => i.productId === 'p_ret');
    expect(fragile?.returnRatePct).toBe(25); // 1 returned out of 4 attempted (3 net + 1 ret)
    expect(fragile?.buckets).toContain('high_return');

    const slow = res.items.find((i) => i.productId === 'p_slow');
    expect(slow?.buckets).toContain('slow_moving');

    expect(res.returnsSummary.totalReturnsCount).toBe(1);
    expect(res.returnsSummary.totalRefundAmount).toBe(500);
  });

  it('computes stock forecast, reorder point, and stockout risk accurately', () => {
    const forecast = computeStockForecast({
      now,
      leadTimeDays: 7,
      safetyStockUnits: 5,
      products: [
        { id: 'p_fast', name: 'Fast Cable', sku: 'FC-1', costPrice: 100, sellingPrice: 300, quantity: 8, isActive: true },
        { id: 'p_excess', name: 'Old Case', sku: 'OC-2', costPrice: 100, sellingPrice: 300, quantity: 40, isActive: true },
      ],
      sales: [
        {
          id: 's_1',
          status: 'completed',
          soldAt: new Date('2026-03-18T10:00:00.000Z'),
          items: [{ productId: 'p_fast', productName: 'Fast Cable', quantity: 30, unitPrice: 300, unitCost: 100, lineTotal: 9000 }],
        },
      ],
    });

    const fast = forecast.find((f) => f.productId === 'p_fast');
    expect(fast?.avgDailySales).toBe(1);
    expect(fast?.status).toBe('stockout_risk');
    expect(fast?.reorderPoint).toBeGreaterThan(8);
    expect(fast?.suggestedReorderQty).toBeGreaterThan(0);

    const excess = forecast.find((f) => f.productId === 'p_excess');
    expect(excess?.status).toBe('excess_slow_moving');
  });

  it('identifies co-purchased bundles, repeat customers, and strategy action plan', () => {
    const strat = computeSalesStrategyReport({
      periodStart,
      periodEnd: now,
      prevStart,
      prevEnd,
      products: [
        { id: 'p1', name: 'Phone', sku: 'PH-1', costPrice: 10000, sellingPrice: 15000, quantity: 10, isActive: true },
        { id: 'p2', name: 'Case', sku: 'CS-2', costPrice: 200, sellingPrice: 500, quantity: 20, isActive: true },
      ],
      sales: [
        {
          id: 's1',
          status: 'completed',
          customerId: 'c1',
          total: 15500,
          soldAt: new Date('2026-03-10T10:00:00.000Z'),
          items: [
            { productId: 'p1', productName: 'Phone', quantity: 1, unitPrice: 15000, unitCost: 10000, lineTotal: 15000 },
            { productId: 'p2', productName: 'Case', quantity: 1, unitPrice: 500, unitCost: 200, lineTotal: 500 },
          ],
        },
        {
          id: 's2',
          status: 'completed',
          customerId: 'c1',
          total: 500,
          soldAt: new Date('2026-03-15T10:00:00.000Z'),
          items: [{ productId: 'p2', productName: 'Case', quantity: 1, unitPrice: 500, unitCost: 200, lineTotal: 500 }],
        },
      ],
      returns: [],
    });

    expect(strat.customerPatterns.repeatCustomersCount).toBe(1);
    expect(strat.customerPatterns.repeatCustomerRatePct).toBe(100);
    expect(strat.customerPatterns.topPairs[0]).toEqual({
      productA: 'Case',
      productB: 'Phone',
      coOccurrences: 1,
    });
    expect(strat.actionPlan.some((a) => a.id === 'strat_bundle')).toBe(true);
  });
});
