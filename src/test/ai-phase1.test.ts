import { describe, it, expect } from 'vitest';
import {
  calculatePhase1Insights,
  resolveDatePeriods,
  validateGeminiSummary,
  CalcSaleInput,
  CalcReturnInput,
} from '../utils/aiCalculations';

describe('AI Business Analyst — Phase 1 Calculations & Validation', () => {
  const tz = 'Asia/Karachi';
  const now = new Date('2026-03-15T10:00:00.000Z'); // 2026-03-15 15:00 PKT

  it('calculates multi-product sales, line discounts, and proportional order-level discount without double counting', () => {
    const sales: CalcSaleInput[] = [
      {
        id: 'sale_1',
        status: 'completed',
        subtotal: 3000,
        discount: 300, // order-level discount = 10% of 3000
        total: 2700,
        soldAt: new Date('2026-03-10T10:00:00.000Z'),
        items: [
          {
            productId: 'p1',
            productName: 'Wireless Mouse',
            sku: 'WM-01',
            quantity: 2,
            unitPrice: 1000, // preDiscount = 2000 -> allocated order disc = 200 -> net = 1800
            unitCost: 600,   // cogs = 1200 -> profit = 600
            discount: 0,
            lineTotal: 2000,
          },
          {
            productId: 'p2',
            productName: 'USB Cable',
            sku: 'UC-02',
            quantity: 2,
            unitPrice: 500, // preDiscount = 1000 -> allocated order disc = 100 -> net = 900
            unitCost: 200,  // cogs = 400 -> profit = 500
            discount: 0,
            lineTotal: 1000,
          },
        ],
      },
    ];

    const metrics = calculatePhase1Insights({
      businessId: 'biz_1',
      currency: 'PKR',
      timezone: tz,
      preset: 'last_30_days',
      sales,
      returns: [],
      now,
    });

    expect(metrics.eligibleOrdersCount).toBe(1);
    expect(metrics.unitsSold).toBe(4);
    expect(metrics.netSalesRevenue).toBe(2700);
    expect(metrics.totalKnownCogs).toBe(1600);
    expect(metrics.knownGrossProfit).toBe(1100);
    expect(metrics.grossProfitMarginPct).toBeCloseTo(40.74, 1);

    // Discount impact: before discount rev = 3000, after = 2700, cogs = 1600
    // Counterfactual profit = 1400, actual = 1100, reduction = 300
    expect(metrics.discountImpact.totalDiscountAmount).toBe(300);
    expect(metrics.discountImpact.revenueBeforeDiscount).toBe(3000);
    expect(metrics.discountImpact.revenueAfterDiscount).toBe(2700);
    expect(metrics.discountImpact.grossProfitReduction).toBe(300);
  });

  it('excludes missing, zero, negative, or NaN costs from gross profit and reports incomplete cost coverage', () => {
    const sales: CalcSaleInput[] = [
      {
        id: 's_mixed',
        status: 'completed',
        soldAt: new Date('2026-03-12T10:00:00.000Z'),
        items: [
          {
            productId: 'p_valid',
            productName: 'Valid Cost Item',
            quantity: 1,
            unitPrice: 1000,
            unitCost: 600,
            lineTotal: 1000,
          },
          {
            productId: 'p_zero',
            productName: 'Zero Cost Item',
            quantity: 1,
            unitPrice: 500,
            unitCost: 0,
            lineTotal: 500,
          },
          {
            productId: 'p_neg',
            productName: 'Negative Cost Item',
            quantity: 1,
            unitPrice: 500,
            unitCost: -100,
            lineTotal: 500,
          },
        ],
      },
    ];

    const metrics = calculatePhase1Insights({
      businessId: 'biz_1',
      currency: 'PKR',
      timezone: tz,
      preset: 'last_30_days',
      sales,
      returns: [],
      now,
    });

    expect(metrics.netSalesRevenue).toBe(2000);
    expect(metrics.costCoveredRevenue).toBe(1000);
    expect(metrics.incompleteCostRevenue).toBe(1000);
    expect(metrics.incompleteCostLineCount).toBe(2);
    expect(metrics.costCoveragePct).toBe(50);
    expect(metrics.hasPartialCostData).toBe(true);
    // Gross profit is calculated ONLY on the valid-cost line (1000 - 600 = 400)
    expect(metrics.knownGrossProfit).toBe(400);
    expect(metrics.grossProfitMarginPct).toBe(40);
  });

  it('detects negative gross profit products and excludes voided/cancelled orders', () => {
    const sales: CalcSaleInput[] = [
      {
        id: 's_loss',
        status: 'completed',
        soldAt: new Date('2026-03-14T10:00:00.000Z'),
        items: [
          {
            productId: 'p_loss',
            productName: 'Clearance Item',
            quantity: 2,
            unitPrice: 400,
            unitCost: 550, // Sold below cost: rev 800, cogs 1100, profit -300
            lineTotal: 800,
          },
        ],
      },
      {
        id: 's_void',
        status: 'voided',
        soldAt: new Date('2026-03-14T11:00:00.000Z'),
        items: [
          {
            productId: 'p_void',
            productName: 'Voided Item',
            quantity: 10,
            unitPrice: 1000,
            unitCost: 500,
            lineTotal: 10000,
          },
        ],
      },
    ];

    const metrics = calculatePhase1Insights({
      businessId: 'biz_1',
      currency: 'PKR',
      timezone: tz,
      preset: 'last_30_days',
      sales,
      returns: [],
      now,
    });

    expect(metrics.eligibleOrdersCount).toBe(1);
    expect(metrics.excludedOrdersCount).toBe(1);
    expect(metrics.netSalesRevenue).toBe(800);
    expect(metrics.knownGrossProfit).toBe(-300);
    expect(metrics.lowOrNegativeProfitProducts).toHaveLength(1);
    expect(metrics.lowOrNegativeProfitProducts[0].productId).toBe('p_loss');
  });

  it('deducts returns from units sold, net revenue, and COGS', () => {
    const sales: CalcSaleInput[] = [
      {
        id: 's_1',
        status: 'returned',
        soldAt: new Date('2026-03-11T10:00:00.000Z'),
        items: [
          {
            productId: 'p1',
            productName: 'Headphones',
            quantity: 3,
            unitPrice: 1000,
            unitCost: 600,
            lineTotal: 3000,
          },
        ],
      },
    ];
    const returns: CalcReturnInput[] = [
      {
        id: 'r_1',
        saleId: 's_1',
        status: 'completed',
        refundAmount: 1000,
        returnedAt: new Date('2026-03-12T10:00:00.000Z'),
        items: [
          {
            productId: 'p1',
            productName: 'Headphones',
            quantity: 1,
            refundAmount: 1000,
          },
        ],
      },
    ];

    const metrics = calculatePhase1Insights({
      businessId: 'biz_1',
      currency: 'PKR',
      timezone: tz,
      preset: 'last_30_days',
      sales,
      returns,
      now,
    });

    expect(metrics.unitsSold).toBe(2);
    expect(metrics.netSalesRevenue).toBe(2000);
    expect(metrics.totalKnownCogs).toBe(1200);
    expect(metrics.knownGrossProfit).toBe(800);
  });

  it('handles empty business dataset and zero previous-period values without dividing by zero', () => {
    const metrics = calculatePhase1Insights({
      businessId: 'empty_biz',
      currency: 'PKR',
      timezone: tz,
      preset: 'last_7_days',
      sales: [],
      returns: [],
      now,
    });

    expect(metrics.eligibleOrdersCount).toBe(0);
    expect(metrics.netSalesRevenue).toBe(0);
    expect(metrics.knownGrossProfit).toBeNull();
    expect(metrics.grossProfitMarginPct).toBeNull();
    expect(metrics.periodComparison.netSalesChangePct).toBeNull();
    expect(metrics.periodComparison.unitsSoldChangePct).toBeNull();
  });

  it('resolves date boundaries, leap years, and rejects invalid custom ranges', () => {
    const leapNow = new Date('2024-03-01T12:00:00.000Z');
    const lastMonth = resolveDatePeriods('last_month', 'Asia/Karachi', undefined, undefined, leapNow);
    expect(lastMonth.current.window.label).toContain('2024-02-01 to 2024-02-29');

    expect(() =>
      resolveDatePeriods('custom', 'Asia/Karachi', '2026-03-20', '2026-03-10', now)
    ).toThrow(/Start date cannot be after end date/i);
  });

  it('validates Gemini executive summary schema and rejects malformed payloads', () => {
    const valid = validateGeminiSummary({
      performance_summary: 'Sales grew 12% over the prior period.',
      what_is_working: ['Strong margin on Wireless Mouse'],
      areas_of_concern: ['Clearance Item sold below cost'],
      recommendations: [
        {
          title: 'Stop discounting Clearance Item',
          priority: 'high',
          rationale: 'Current profit is -300 PKR',
          suggested_action: 'Raise price above 550 PKR cost floor',
        },
      ],
      data_limitations: [],
    });
    expect(valid).not.toBeNull();
    expect(valid?.recommendations[0].priority).toBe('high');

    expect(validateGeminiSummary(null)).toBeNull();
    expect(validateGeminiSummary({ performance_summary: '' })).toBeNull();
    expect(
      validateGeminiSummary({
        performance_summary: 'Summary',
        what_is_working: [],
        areas_of_concern: [],
        recommendations: [], // Empty recommendations rejected
      })
    ).toBeNull();
  });
});
