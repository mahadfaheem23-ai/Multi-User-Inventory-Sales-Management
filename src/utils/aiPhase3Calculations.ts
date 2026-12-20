import {
  CustomerPatternSummary,
  ProductCategoryBucket,
  ProductIntelligenceItem,
  ReturnsIntelligenceSummary,
  SalesStrategyReport,
  StockForecastItem,
  StrategyActionItem,
} from '@/types/aiPhase3';
import { CalcReturnInput, CalcSaleInput, normalizeDateValue } from './aiCalculations';
import { CalcProductInput } from './aiPhase2Calculations';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function isValidCost(c: unknown): c is number {
  return typeof c === 'number' && Number.isFinite(c) && c > 0;
}

export function computeProductPerformanceIntelligence(params: {
  products: CalcProductInput[];
  sales: CalcSaleInput[];
  returns: CalcReturnInput[];
  categories?: { id: string; name: string }[];
  periodStart: Date;
  periodEnd: Date;
  prevStart: Date;
  prevEnd: Date;
}): {
  items: ProductIntelligenceItem[];
  returnsSummary: ReturnsIntelligenceSummary;
} {
  const catMap = new Map<string, string>();
  (params.categories || []).forEach((c) => catMap.set(c.id, c.name));

  const prodMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      sku: string;
      categoryName: string;
      currentStock: number;
      unitsSold: number;
      grossSales: number;
      discounts: number;
      returnsCount: number;
      refundAmount: number;
      netSales: number;
      knownCogs: number;
      knownRev: number;
      hasCost: boolean;
      prevUnitsSold: number;
    }
  >();

  for (const p of params.products) {
    if (p.isActive === false) continue;
    prodMap.set(p.id, {
      productId: p.id,
      productName: p.name,
      sku: p.sku || '',
      categoryName: p.categoryName || catMap.get(p.categoryId || '') || 'General',
      currentStock: Math.max(0, Number(p.quantity) || 0),
      unitsSold: 0,
      grossSales: 0,
      discounts: 0,
      returnsCount: 0,
      refundAmount: 0,
      netSales: 0,
      knownCogs: 0,
      knownRev: 0,
      hasCost: isValidCost(p.costPrice),
      prevUnitsSold: 0,
    });
  }

  let totalSoldUnitsAll = 0;

  for (const sale of params.sales) {
    const sDate = normalizeDateValue(sale.soldAt);
    const status = (sale.status || 'completed').toLowerCase();
    if (status === 'voided' || status === 'cancelled' || status === 'draft') continue;

    const inCurrent = sDate >= params.periodStart && sDate <= params.periodEnd;
    const inPrev = sDate >= params.prevStart && sDate <= params.prevEnd;
    if (!inCurrent && !inPrev) continue;

    const items = sale.items || [];
    const lineInfos = items.map((item) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const pre = qty * Math.max(0, Number(item.unitPrice) || 0);
      const explicitDisc = Math.max(0, Number(item.discount) || 0);
      const afterLine = typeof item.lineTotal === 'number' ? item.lineTotal : Math.max(0, pre - explicitDisc);
      const lineDisc = Math.max(explicitDisc, Math.max(0, pre - afterLine));
      return { item, qty, pre, lineDisc, afterLine };
    });
    const sumAfter = lineInfos.reduce((s, l) => s + l.afterLine, 0);
    const orderDisc = Math.max(0, Number(sale.discount) || 0);

    for (const l of lineInfos) {
      let acc = prodMap.get(l.item.productId);
      if (!acc) {
        acc = {
          productId: l.item.productId,
          productName: l.item.productName,
          sku: l.item.sku || '',
          categoryName: 'General',
          currentStock: 0,
          unitsSold: 0,
          grossSales: 0,
          discounts: 0,
          returnsCount: 0,
          refundAmount: 0,
          netSales: 0,
          knownCogs: 0,
          knownRev: 0,
          hasCost: isValidCost(l.item.unitCost),
          prevUnitsSold: 0,
        };
        prodMap.set(l.item.productId, acc);
      }

      if (inPrev) {
        acc.prevUnitsSold += l.qty;
        continue;
      }

      const alloc = sumAfter > 0 ? (l.afterLine / sumAfter) * orderDisc : 0;
      const combinedDisc = Math.min(l.pre, l.lineDisc + alloc);
      const net = Math.max(0, l.pre - combinedDisc);

      acc.unitsSold += l.qty;
      acc.grossSales += l.pre;
      acc.discounts += combinedDisc;
      acc.netSales += net;
      totalSoldUnitsAll += l.qty;

      if (isValidCost(l.item.unitCost)) {
        acc.knownCogs += l.qty * l.item.unitCost;
        acc.knownRev += net;
        acc.hasCost = true;
      }
    }
  }

  // Returns
  let totalReturnsCount = 0;
  let totalRefundAmount = 0;
  const reasonMap = new Map<string, { count: number; refundAmount: number }>();

  for (const ret of params.returns) {
    const rDate = normalizeDateValue(ret.returnedAt);
    if (rDate < params.periodStart || rDate > params.periodEnd) continue;
    if ((ret.status || 'completed').toLowerCase() === 'cancelled') continue;

    totalReturnsCount += 1;
    const retAmt = Math.max(0, Number(ret.refundAmount) || 0);
    totalRefundAmount += retAmt;

    const reason = ((ret as unknown as { reason?: string }).reason || 'Unspecified').trim();
    const rCur = reasonMap.get(reason) || { count: 0, refundAmount: 0 };
    rCur.count += 1;
    rCur.refundAmount += retAmt;
    reasonMap.set(reason, rCur);

    for (const ri of ret.items || []) {
      const acc = prodMap.get(ri.productId);
      if (acc) {
        const rq = Math.max(0, Number(ri.quantity) || 0);
        const ra = Math.max(0, Number(ri.refundAmount) || 0);
        acc.returnsCount += rq;
        acc.refundAmount += ra;
        acc.netSales = Math.max(0, acc.netSales - ra);
        if (acc.hasCost && acc.unitsSold > 0) {
          const avgCost = acc.knownCogs / acc.unitsSold;
          acc.knownCogs = Math.max(0, acc.knownCogs - avgCost * rq);
          acc.knownRev = Math.max(0, acc.knownRev - ra);
        }
        acc.unitsSold = Math.max(0, acc.unitsSold - rq);
      }
    }
  }

  const periodDays = Math.max(1, Math.ceil((params.periodEnd.getTime() - params.periodStart.getTime()) / 86400000));

  const items: ProductIntelligenceItem[] = Array.from(prodMap.values()).map((acc) => {
    const grossProfit = acc.hasCost && acc.knownRev > 0 ? round2(acc.knownRev - acc.knownCogs) : null;
    const grossMarginPct =
      grossProfit !== null && acc.knownRev > 0 ? round2((grossProfit / acc.knownRev) * 100) : null;
    const avgSellingPrice = acc.unitsSold > 0 ? round2(acc.netSales / acc.unitsSold) : null;
    const totalAttemptedUnits = acc.unitsSold + acc.returnsCount;
    const returnRatePct = totalAttemptedUnits > 0 ? round2((acc.returnsCount / totalAttemptedUnits) * 100) : 0;
    const dailyRate = acc.unitsSold / periodDays;
    const estimatedDaysRemaining = dailyRate > 0 ? Math.round(acc.currentStock / dailyRate) : null;
    const salesTrendPct =
      acc.prevUnitsSold > 0 ? round2(((acc.unitsSold - acc.prevUnitsSold) / acc.prevUnitsSold) * 100) : null;

    const buckets: ProductCategoryBucket[] = [];
    if (acc.unitsSold >= 3) buckets.push('best_sellers');
    if (grossProfit !== null && grossProfit > 0 && (grossMarginPct || 0) >= 25) buckets.push('most_profitable');
    if (acc.netSales > 0 && grossMarginPct !== null && grossMarginPct >= 0 && grossMarginPct < 15) {
      buckets.push('high_rev_low_profit');
    }
    if (grossProfit !== null && grossProfit < 0) buckets.push('loss_making');
    if (periodDays >= 14 && acc.currentStock >= 10 && acc.unitsSold <= 1) buckets.push('slow_moving');
    if (totalAttemptedUnits >= 3 && returnRatePct >= 15) buckets.push('high_return');
    if (
      (salesTrendPct !== null && salesTrendPct >= 15) &&
      (grossMarginPct !== null && grossMarginPct >= 20) &&
      acc.currentStock >= 5
    ) {
      buckets.push('potential_winners');
    }

    const confidence: 'high' | 'medium' | 'low' =
      totalAttemptedUnits >= 10 ? 'high' : totalAttemptedUnits >= 3 ? 'medium' : 'low';
    const sampleSizeNote =
      totalAttemptedUnits < 3
        ? `Small sample size (${totalAttemptedUnits} unit(s)); interpret trends cautiously.`
        : `Based on ${totalAttemptedUnits} unit(s) over ${periodDays} day(s).`;

    let explanation = `${acc.unitsSold} net units sold, ${round2(acc.netSales)} net sales.`;
    let recommendedAction = 'Continue monitoring performance.';

    if (buckets.includes('loss_making')) {
      explanation = `Negative gross profit (${grossProfit}) on ${acc.unitsSold} units.`;
      recommendedAction = 'Audit unit cost and stop discounting immediately.';
    } else if (buckets.includes('high_return')) {
      explanation = `Elevated return rate (${returnRatePct}%, ${acc.returnsCount} returned).`;
      recommendedAction = 'Inspect product quality, packaging, and customer expectations.';
    } else if (buckets.includes('potential_winners')) {
      explanation = `Demand grew ${salesTrendPct}% with ${grossMarginPct}% margin and ${acc.currentStock} in stock.`;
      recommendedAction = 'Feature in promotions and prepare timely replenishment.';
    } else if (buckets.includes('slow_moving')) {
      explanation = `Only ${acc.unitsSold} sold against ${acc.currentStock} in stock over ${periodDays} days.`;
      recommendedAction = 'Consider bundling or controlled clearance pricing.';
    }

    return {
      productId: acc.productId,
      productName: acc.productName,
      sku: acc.sku,
      categoryName: acc.categoryName,
      unitsSold: acc.unitsSold,
      grossSales: round2(acc.grossSales),
      discounts: round2(acc.discounts),
      returnsCount: acc.returnsCount,
      refundAmount: round2(acc.refundAmount),
      netSales: round2(acc.netSales),
      cogs: acc.hasCost && acc.knownRev > 0 ? round2(acc.knownCogs) : null,
      grossProfit,
      grossMarginPct,
      avgSellingPrice,
      returnRatePct,
      currentStock: acc.currentStock,
      estimatedDaysRemaining,
      prevUnitsSold: acc.prevUnitsSold,
      salesTrendPct,
      buckets,
      confidence,
      sampleSizeNote,
      explanation,
      recommendedAction,
    };
  });

  const overallReturnRatePct =
    totalSoldUnitsAll > 0 ? round2((totalReturnsCount / totalSoldUnitsAll) * 100) : 0;

  return {
    items: items.sort((a, b) => b.netSales - a.netSales),
    returnsSummary: {
      totalReturnsCount,
      totalRefundAmount: round2(totalRefundAmount),
      overallReturnRatePct,
      reasonsBreakdown: Array.from(reasonMap.entries())
        .map(([reason, v]) => ({ reason, count: v.count, refundAmount: round2(v.refundAmount) }))
        .sort((a, b) => b.count - a.count),
      highReturnProducts: items.filter((i) => i.buckets.includes('high_return')),
    },
  };
}

export function computeStockForecast(params: {
  products: CalcProductInput[];
  sales: CalcSaleInput[];
  leadTimeDays: number;
  safetyStockUnits: number;
  now?: Date;
}): StockForecastItem[] {
  const now = params.now || new Date();
  const d30Start = new Date(now.getTime() - 30 * 86400000);
  const d7Start = new Date(now.getTime() - 7 * 86400000);
  const leadDays = Math.max(1, Number(params.leadTimeDays) || 7);
  const safety = Math.max(0, Number(params.safetyStockUnits) || 5);

  const sold30 = new Map<string, number>();
  const sold7 = new Map<string, number>();

  for (const sale of params.sales) {
    const sDate = normalizeDateValue(sale.soldAt);
    const status = (sale.status || 'completed').toLowerCase();
    if (status === 'voided' || status === 'cancelled') continue;
    if (sDate < d30Start || sDate > now) continue;

    for (const item of sale.items || []) {
      const qty = Math.max(0, Number(item.quantity) || 0);
      sold30.set(item.productId, (sold30.get(item.productId) || 0) + qty);
      if (sDate >= d7Start) {
        sold7.set(item.productId, (sold7.get(item.productId) || 0) + qty);
      }
    }
  }

  return params.products
    .filter((p) => p.isActive !== false)
    .map((p) => {
      const u30 = sold30.get(p.id) || 0;
      const u7 = sold7.get(p.id) || 0;
      const avgDaily = round2(u30 / 30);
      const recentDaily = round2(u7 / 7);
      // Blended moving average when recent data exists
      const demandRate = avgDaily > 0 ? round2(avgDaily * 0.6 + recentDaily * 0.4) : recentDaily;
      const stock = Math.max(0, Number(p.quantity) || 0);

      const estDaysOut = demandRate > 0 ? Math.round(stock / demandRate) : null;
      const reorderPoint = Math.ceil(demandRate * leadDays + safety);
      const target30dCover = Math.ceil(demandRate * (30 + leadDays) + safety);
      const suggestedReorderQty = Math.max(0, target30dCover - stock);

      let recommendedReorderDate: string | null = null;
      if (estDaysOut !== null) {
        const daysUntilReorder = Math.max(0, estDaysOut - leadDays);
        const reorderDate = new Date(now.getTime() + daysUntilReorder * 86400000);
        recommendedReorderDate = reorderDate.toISOString().slice(0, 10);
      }

      let status: StockForecastItem['status'] = 'healthy';
      let warning: string | undefined;

      if (u30 === 0 && stock > 15) {
        status = 'excess_slow_moving';
        warning = 'Zero sales in the past 30 days with high inventory on hand.';
      } else if (u30 < 2) {
        status = 'insufficient_history';
        warning = 'Fewer than 2 units sold in 30 days; forecast confidence is low.';
      } else if (stock <= reorderPoint || (estDaysOut !== null && estDaysOut <= leadDays)) {
        status = 'stockout_risk';
      } else if (estDaysOut !== null && estDaysOut <= leadDays + 7) {
        status = 'reorder_soon';
      }

      const confidence: StockForecastItem['confidence'] =
        u30 >= 15 ? 'high' : u30 >= 5 ? 'medium' : 'low';

      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku || '',
        currentStock: stock,
        unitsSold30d: u30,
        unitsSold7d: u7,
        avgDailySales: avgDaily,
        recent7dDailySales: recentDaily,
        estimatedDaysUntilStockout: estDaysOut,
        reorderPoint,
        suggestedReorderQty,
        recommendedReorderDate,
        status,
        confidence,
        warning,
      };
    })
    .sort((a, b) => {
      const order = { stockout_risk: 0, reorder_soon: 1, excess_slow_moving: 2, healthy: 3, insufficient_history: 4 };
      return order[a.status] - order[b.status];
    });
}

export function computeSalesStrategyReport(params: {
  products: CalcProductInput[];
  sales: (CalcSaleInput & { customerId?: string; customerName?: string })[];
  returns: CalcReturnInput[];
  periodStart: Date;
  periodEnd: Date;
  prevStart: Date;
  prevEnd: Date;
}): SalesStrategyReport {
  const { items } = computeProductPerformanceIntelligence({
    products: params.products,
    sales: params.sales,
    returns: params.returns,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    prevStart: params.prevStart,
    prevEnd: params.prevEnd,
  });

  const risingDemandProducts = items
    .filter((i) => i.salesTrendPct !== null && i.salesTrendPct >= 15 && i.unitsSold >= 2)
    .map((i) => ({
      productId: i.productId,
      name: i.productName,
      currentUnits: i.unitsSold,
      prevUnits: i.prevUnitsSold,
      growthPct: i.salesTrendPct,
    }))
    .slice(0, 5);

  const decliningDemandProducts = items
    .filter((i) => i.salesTrendPct !== null && i.salesTrendPct <= -15 && i.prevUnitsSold >= 2)
    .map((i) => ({
      productId: i.productId,
      name: i.productName,
      currentUnits: i.unitsSold,
      prevUnits: i.prevUnitsSold,
      dropPct: i.salesTrendPct,
    }))
    .slice(0, 5);

  // Customer patterns & day-of-week + co-purchase pairs (aggregate only, no personal contact details)
  const customerOrderCounts = new Map<string, number>();
  const dayRev = new Map<string, number>();
  const pairCounts = new Map<string, { productA: string; productB: string; coOccurrences: number }>();
  let totalOrders = 0;
  let totalRev = 0;

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  for (const sale of params.sales) {
    const sDate = normalizeDateValue(sale.soldAt);
    if (sDate < params.periodStart || sDate > params.periodEnd) continue;
    const status = (sale.status || 'completed').toLowerCase();
    if (status === 'voided' || status === 'cancelled') continue;

    totalOrders += 1;
    totalRev += Number(sale.total) || 0;

    const dayName = dayNames[sDate.getDay()];
    dayRev.set(dayName, (dayRev.get(dayName) || 0) + (Number(sale.total) || 0));

    if (sale.customerId && sale.customerId !== 'walk_in') {
      customerOrderCounts.set(sale.customerId, (customerOrderCounts.get(sale.customerId) || 0) + 1);
    }

    const lineNames = Array.from(new Set((sale.items || []).map((i) => i.productName).filter(Boolean))).sort();
    for (let i = 0; i < lineNames.length; i++) {
      for (let j = i + 1; j < lineNames.length; j++) {
        const key = `${lineNames[i]}|||${lineNames[j]}`;
        const cur = pairCounts.get(key) || { productA: lineNames[i], productB: lineNames[j], coOccurrences: 0 };
        cur.coOccurrences += 1;
        pairCounts.set(key, cur);
      }
    }
  }

  const totalNamedCustomers = customerOrderCounts.size;
  const repeatCustomersCount = Array.from(customerOrderCounts.values()).filter((c) => c >= 2).length;
  const sortedDays = Array.from(dayRev.entries()).sort((a, b) => b[1] - a[1]);

  const customerPatterns: CustomerPatternSummary = {
    totalNamedCustomers,
    repeatCustomersCount,
    repeatCustomerRatePct:
      totalNamedCustomers > 0 ? round2((repeatCustomersCount / totalNamedCustomers) * 100) : 0,
    avgOrderValue: totalOrders > 0 ? round2(totalRev / totalOrders) : 0,
    topPairs: Array.from(pairCounts.values())
      .sort((a, b) => b.coOccurrences - a.coOccurrences)
      .slice(0, 5),
    strongestDayOfWeek: sortedDays[0]?.[0] || 'N/A',
    weakestDayOfWeek: sortedDays[sortedDays.length - 1]?.[0] || 'N/A',
  };

  const actionPlan: StrategyActionItem[] = [];

  const winners = items.filter((i) => i.buckets.includes('potential_winners'));
  if (winners.length > 0) {
    actionPlan.push({
      id: 'strat_promote_winners',
      title: `Promote High-Margin Winner: ${winners[0].productName}`,
      priority: 'high',
      objective: 'Accelerate profitable revenue growth using products with proven margin and stock.',
      evidence: `${winners[0].unitsSold} units sold (${winners[0].salesTrendPct}% growth), ${winners[0].grossMarginPct}% margin, ${winners[0].currentStock} in stock.`,
      suggestedAction: 'Feature in front-counter display or bundle with complementary accessories.',
      risks: 'Monitor stock velocity so promotion does not cause unexpected stockout.',
      measurementPeriod: '14 days',
      kpi: 'Net gross profit and daily units sold',
    });
  }

  const weakMargin = items.filter((i) => i.buckets.includes('high_rev_low_profit') || i.buckets.includes('loss_making'));
  if (weakMargin.length > 0) {
    actionPlan.push({
      id: 'strat_stop_discount_weak',
      title: `Protect Margin on ${weakMargin[0].productName}`,
      priority: 'high',
      objective: 'Eliminate profit leakage from low/negative margin SKUs.',
      evidence: `Margin is ${weakMargin[0].grossMarginPct}% with ${weakMargin[0].discounts} in discounts.`,
      suggestedAction: 'Halt discounts on this SKU and review supplier cost or selling price.',
      risks: 'Unit volume may dip slightly while margin per sale recovers.',
      measurementPeriod: '14 days',
      kpi: 'Gross margin percentage',
    });
  }

  if (customerPatterns.topPairs.length > 0) {
    const pair = customerPatterns.topPairs[0];
    actionPlan.push({
      id: 'strat_bundle',
      title: `Create Bundle: ${pair.productA} + ${pair.productB}`,
      priority: 'medium',
      objective: 'Increase Average Order Value (AOV) via cross-selling.',
      evidence: `Purchased together in ${pair.coOccurrences} order(s) during this period.`,
      suggestedAction: 'Offer a small combo bundle price above your minimum margin floor.',
      risks: 'Ensure both items have sufficient stock before launching bundle.',
      measurementPeriod: '30 days',
      kpi: 'Average Order Value (AOV) & bundle attach rate',
    });
  }

  const slow = items.filter((i) => i.buckets.includes('slow_moving'));
  if (slow.length > 0) {
    actionPlan.push({
      id: 'strat_reduce_reorder',
      title: `Pause Reordering & Clear Slow Stock: ${slow[0].productName}`,
      priority: 'medium',
      objective: 'Free up working capital tied in slow-moving inventory.',
      evidence: `${slow[0].currentStock} units in stock with only ${slow[0].unitsSold} sold.`,
      suggestedAction: 'Pause supplier reorders and test quantity-based or clearance pricing.',
      risks: 'Deep markdowns reduce unit margin; stay above recorded cost where possible.',
      measurementPeriod: '30 days',
      kpi: 'Inventory turnover & cash recovered',
    });
  }

  return {
    risingDemandProducts,
    decliningDemandProducts,
    customerPatterns,
    actionPlan,
    hypothesisDisclaimer:
      'All strategy recommendations are data-backed hypotheses to test—not guaranteed sales outcomes.',
  };
}
