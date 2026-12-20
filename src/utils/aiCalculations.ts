import {
  DateFilterPreset,
  DiscountImpactSummary,
  GeminiExecutiveSummary,
  PeriodComparisonMetrics,
  PeriodWindow,
  Phase1DeterministicMetrics,
  ProductPerformanceMetric,
} from '@/types/aiInsights';

export interface CalcSaleItemInput {
  productId: string;
  productName: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number | null;
  discount?: number;
  lineTotal?: number;
}

export interface CalcSaleInput {
  id: string;
  saleNumber?: string;
  status?: string;
  subtotal?: number;
  discount?: number;
  tax?: number;
  total?: number;
  soldAt: Date | string | { seconds: number };
  items?: CalcSaleItemInput[];
}

export interface CalcReturnItemInput {
  productId: string;
  productName?: string;
  quantity: number;
  refundAmount: number;
}

export interface CalcReturnInput {
  id: string;
  saleId?: string;
  status?: string;
  refundAmount?: number;
  returnedAt: Date | string | { seconds: number };
  items?: CalcReturnItemInput[];
}

export function normalizeDateValue(val: unknown): Date {
  if (!val) return new Date(0);
  if (val instanceof Date) return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as any).toDate === 'function') {
    return (val as any).toDate();
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return new Date(Number((val as any).seconds) * 1000);
  }
  const d = new Date(val as string | number);
  return isNaN(d.getTime()) ? new Date(0) : d;
}

/**
 * Get YYYY-MM-DD parts in a target IANA timezone
 */
function getZonedDateParts(date: Date, timezone: string): { year: number; month: number; day: number } {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = fmt.formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    return { year, month, day };
  } catch {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    };
  }
}

/**
 * Convert a local calendar date + time in `timezone` into a UTC Date.
 */
function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timezone: string
): Date {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(utcGuess);
    const zy = Number(parts.find((p) => p.type === 'year')?.value);
    const zm = Number(parts.find((p) => p.type === 'month')?.value);
    const zd = Number(parts.find((p) => p.type === 'day')?.value);
    let zh = Number(parts.find((p) => p.type === 'hour')?.value);
    if (zh === 24) zh = 0;
    const zmin = Number(parts.find((p) => p.type === 'minute')?.value);
    const zsec = Number(parts.find((p) => p.type === 'second')?.value);

    const asUtcMs = Date.UTC(zy, zm - 1, zd, zh, zmin, zsec, ms);
    const offsetMs = asUtcMs - utcGuess.getTime();
    return new Date(utcGuess.getTime() - offsetMs);
  } catch {
    return utcGuess;
  }
}

function addCalendarDays(year: number, month: number, day: number, deltaDays: number): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function resolveDatePeriods(
  preset: DateFilterPreset,
  timezone: string = 'Asia/Karachi',
  customStart?: string,
  customEnd?: string,
  now: Date = new Date()
): { current: { start: Date; end: Date; window: PeriodWindow }; previous: { start: Date; end: Date; window: PeriodWindow } } {
  const tz = timezone || 'Asia/Karachi';
  const today = getZonedDateParts(now, tz);

  let startDate: Date;
  let endDate: Date;
  let prevStartDate: Date;
  let prevEndDate: Date;
  let label = '';
  let prevLabel = '';

  if (preset === 'today') {
    startDate = zonedWallTimeToUtc(today.year, today.month, today.day, 0, 0, 0, 0, tz);
    endDate = now;
    const yest = addCalendarDays(today.year, today.month, today.day, -1);
    prevStartDate = zonedWallTimeToUtc(yest.year, yest.month, yest.day, 0, 0, 0, 0, tz);
    prevEndDate = new Date(prevStartDate.getTime() + (endDate.getTime() - startDate.getTime()));
    label = `Today (${formatYmd(today.year, today.month, today.day)})`;
    prevLabel = `Yesterday (${formatYmd(yest.year, yest.month, yest.day)})`;
  } else if (preset === 'last_7_days') {
    const startParts = addCalendarDays(today.year, today.month, today.day, -6);
    startDate = zonedWallTimeToUtc(startParts.year, startParts.month, startParts.day, 0, 0, 0, 0, tz);
    endDate = now;
    const prevEndParts = addCalendarDays(startParts.year, startParts.month, startParts.day, -1);
    const prevStartParts = addCalendarDays(prevEndParts.year, prevEndParts.month, prevEndParts.day, -6);
    prevStartDate = zonedWallTimeToUtc(prevStartParts.year, prevStartParts.month, prevStartParts.day, 0, 0, 0, 0, tz);
    prevEndDate = zonedWallTimeToUtc(prevEndParts.year, prevEndParts.month, prevEndParts.day, 23, 59, 59, 999, tz);
    label = `Last 7 Days (${formatYmd(startParts.year, startParts.month, startParts.day)} to ${formatYmd(today.year, today.month, today.day)})`;
    prevLabel = `Previous 7 Days (${formatYmd(prevStartParts.year, prevStartParts.month, prevStartParts.day)} to ${formatYmd(prevEndParts.year, prevEndParts.month, prevEndParts.day)})`;
  } else if (preset === 'last_30_days') {
    const startParts = addCalendarDays(today.year, today.month, today.day, -29);
    startDate = zonedWallTimeToUtc(startParts.year, startParts.month, startParts.day, 0, 0, 0, 0, tz);
    endDate = now;
    const prevEndParts = addCalendarDays(startParts.year, startParts.month, startParts.day, -1);
    const prevStartParts = addCalendarDays(prevEndParts.year, prevEndParts.month, prevEndParts.day, -29);
    prevStartDate = zonedWallTimeToUtc(prevStartParts.year, prevStartParts.month, prevStartParts.day, 0, 0, 0, 0, tz);
    prevEndDate = zonedWallTimeToUtc(prevEndParts.year, prevEndParts.month, prevEndParts.day, 23, 59, 59, 999, tz);
    label = `Last 30 Days (${formatYmd(startParts.year, startParts.month, startParts.day)} to ${formatYmd(today.year, today.month, today.day)})`;
    prevLabel = `Previous 30 Days (${formatYmd(prevStartParts.year, prevStartParts.month, prevStartParts.day)} to ${formatYmd(prevEndParts.year, prevEndParts.month, prevEndParts.day)})`;
  } else if (preset === 'this_month') {
    startDate = zonedWallTimeToUtc(today.year, today.month, 1, 0, 0, 0, 0, tz);
    endDate = now;
    const prevMonthYear = today.month === 1 ? today.year - 1 : today.year;
    const prevMonth = today.month === 1 ? 12 : today.month - 1;
    const lastDayPrevMonth = new Date(Date.UTC(today.year, today.month - 1, 0)).getUTCDate();
    prevStartDate = zonedWallTimeToUtc(prevMonthYear, prevMonth, 1, 0, 0, 0, 0, tz);
    prevEndDate = zonedWallTimeToUtc(prevMonthYear, prevMonth, lastDayPrevMonth, 23, 59, 59, 999, tz);
    label = `This Month (${formatYmd(today.year, today.month, 1)} to ${formatYmd(today.year, today.month, today.day)})`;
    prevLabel = `Last Month (${formatYmd(prevMonthYear, prevMonth, 1)} to ${formatYmd(prevMonthYear, prevMonth, lastDayPrevMonth)})`;
  } else if (preset === 'last_month') {
    const lmYear = today.month === 1 ? today.year - 1 : today.year;
    const lmMonth = today.month === 1 ? 12 : today.month - 1;
    const lmLastDay = new Date(Date.UTC(today.year, today.month - 1, 0)).getUTCDate();
    startDate = zonedWallTimeToUtc(lmYear, lmMonth, 1, 0, 0, 0, 0, tz);
    endDate = zonedWallTimeToUtc(lmYear, lmMonth, lmLastDay, 23, 59, 59, 999, tz);

    const pmYear = lmMonth === 1 ? lmYear - 1 : lmYear;
    const pmMonth = lmMonth === 1 ? 12 : lmMonth - 1;
    const pmLastDay = new Date(Date.UTC(lmYear, lmMonth - 1, 0)).getUTCDate();
    prevStartDate = zonedWallTimeToUtc(pmYear, pmMonth, 1, 0, 0, 0, 0, tz);
    prevEndDate = zonedWallTimeToUtc(pmYear, pmMonth, pmLastDay, 23, 59, 59, 999, tz);
    label = `Last Month (${formatYmd(lmYear, lmMonth, 1)} to ${formatYmd(lmYear, lmMonth, lmLastDay)})`;
    prevLabel = `Prior Month (${formatYmd(pmYear, pmMonth, 1)} to ${formatYmd(pmYear, pmMonth, pmLastDay)})`;
  } else {
    if (!customStart || !customEnd) {
      throw new Error('Custom start and end dates are required.');
    }
    const sMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(customStart);
    const eMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(customEnd);
    if (!sMatch || !eMatch) {
      throw new Error('Custom dates must be formatted as YYYY-MM-DD.');
    }
    const sy = Number(sMatch[1]), sm = Number(sMatch[2]), sd = Number(sMatch[3]);
    const ey = Number(eMatch[1]), em = Number(eMatch[2]), ed = Number(eMatch[3]);

    startDate = zonedWallTimeToUtc(sy, sm, sd, 0, 0, 0, 0, tz);
    endDate = zonedWallTimeToUtc(ey, em, ed, 23, 59, 59, 999, tz);
    if (startDate.getTime() > endDate.getTime()) {
      throw new Error('Start date cannot be after end date.');
    }
    const durationMs = endDate.getTime() - startDate.getTime();
    if (durationMs > 366 * 24 * 60 * 60 * 1000) {
      throw new Error('Custom date range cannot exceed 366 days.');
    }
    prevEndDate = new Date(startDate.getTime() - 1);
    prevStartDate = new Date(prevEndDate.getTime() - durationMs);
    label = `${customStart} to ${customEnd}`;
    const psParts = getZonedDateParts(prevStartDate, tz);
    const peParts = getZonedDateParts(prevEndDate, tz);
    prevLabel = `${formatYmd(psParts.year, psParts.month, psParts.day)} to ${formatYmd(peParts.year, peParts.month, peParts.day)}`;
  }

  return {
    current: {
      start: startDate,
      end: endDate,
      window: {
        startIso: startDate.toISOString(),
        endIso: endDate.toISOString(),
        label,
        timezone: tz,
      },
    },
    previous: {
      start: prevStartDate,
      end: prevEndDate,
      window: {
        startIso: prevStartDate.toISOString(),
        endIso: prevEndDate.toISOString(),
        label: prevLabel,
        timezone: tz,
      },
    },
  };
}

function isValidUnitCost(cost: unknown): cost is number {
  return typeof cost === 'number' && Number.isFinite(cost) && cost > 0;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

interface PeriodAggregate {
  eligibleOrdersCount: number;
  excludedOrdersCount: number;
  netSalesRevenue: number;
  unitsSold: number;
  totalKnownCogs: number;
  costCoveredRevenue: number;
  incompleteCostRevenue: number;
  incompleteCostLineCount: number;
  knownGrossProfit: number | null;
  grossProfitMarginPct: number | null;
  productMetrics: ProductPerformanceMetric[];
  discountImpact: DiscountImpactSummary;
  limitations: string[];
}

function computePeriodAggregate(
  sales: CalcSaleInput[],
  returns: CalcReturnInput[],
  start: Date,
  end: Date
): PeriodAggregate {
  let eligibleOrdersCount = 0;
  let excludedOrdersCount = 0;
  let netSalesRevenue = 0;
  let unitsSold = 0;
  let totalKnownCogs = 0;
  let costCoveredRevenue = 0;
  let incompleteCostRevenue = 0;
  let incompleteCostLineCount = 0;

  let totalDiscountAmount = 0;
  let revenueBeforeDiscount = 0;
  let revenueAfterDiscount = 0;
  let coveredRevenueBeforeDiscount = 0;
  let coveredRevenueAfterDiscount = 0;
  let discountedOrdersCount = 0;

  interface ProdAcc {
    productId: string;
    productName: string;
    sku: string;
    quantitySold: number;
    grossRevenueBeforeDiscount: number;
    discountAmount: number;
    returnsQuantity: number;
    returnsAmount: number;
    netRevenue: number;
    knownCostNetRevenue: number;
    knownCogs: number;
    hasAnyKnownCost: boolean;
    missingCostLineCount: number;
    missingCostRevenue: number;
  }

  const prodMap = new Map<string, ProdAcc>();
  const ensureProd = (productId: string, productName: string, sku: string): ProdAcc => {
    const key = productId || productName;
    let acc = prodMap.get(key);
    if (!acc) {
      acc = {
        productId: productId || key,
        productName: productName || 'Unnamed Product',
        sku: sku || '',
        quantitySold: 0,
        grossRevenueBeforeDiscount: 0,
        discountAmount: 0,
        returnsQuantity: 0,
        returnsAmount: 0,
        netRevenue: 0,
        knownCostNetRevenue: 0,
        knownCogs: 0,
        hasAnyKnownCost: false,
        missingCostLineCount: 0,
        missingCostRevenue: 0,
      };
      prodMap.set(key, acc);
    }
    return acc;
  };

  for (const sale of sales) {
    const soldDate = normalizeDateValue(sale.soldAt);
    if (soldDate.getTime() < start.getTime() || soldDate.getTime() > end.getTime()) {
      continue;
    }

    const status = (sale.status || 'completed').toLowerCase();
    if (status === 'voided' || status === 'cancelled' || status === 'draft' || status === 'pending') {
      excludedOrdersCount += 1;
      continue;
    }

    eligibleOrdersCount += 1;
    const items = sale.items || [];
    if (items.length === 0) {
      // Order without line items cannot have reliable product/cost breakdown
      const orderDisc = Math.max(0, Number(sale.discount) || 0);
      const orderSub = Math.max(0, Number(sale.subtotal) || Number(sale.total) || 0);
      const orderNet = Math.max(0, orderSub - orderDisc);
      netSalesRevenue += orderNet;
      revenueBeforeDiscount += orderSub;
      revenueAfterDiscount += orderNet;
      totalDiscountAmount += orderDisc;
      if (orderDisc > 0) discountedOrdersCount += 1;
      incompleteCostRevenue += orderNet;
      incompleteCostLineCount += 1;
      continue;
    }

    // Compute line pre-order-discount values to proportionally allocate any order-level discount
    const lineInfos = items.map((item) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
      const preDiscount = qty * unitPrice;
      const explicitLineDisc = Math.max(0, Number(item.discount) || 0);
      const lineAfterLineDisc =
        typeof item.lineTotal === 'number' && item.lineTotal >= 0
          ? item.lineTotal
          : Math.max(0, preDiscount - explicitLineDisc);
      const inferredLineDisc = Math.max(0, preDiscount - lineAfterLineDisc);
      return {
        item,
        qty,
        preDiscount,
        lineDisc: Math.max(explicitLineDisc, inferredLineDisc),
        lineAfterLineDisc,
      };
    });

    const sumLineAfterLineDisc = lineInfos.reduce((s, l) => s + l.lineAfterLineDisc, 0);
    const orderLevelDiscount = Math.max(0, Number(sale.discount) || 0);
    const hasOrderDiscount = orderLevelDiscount > 0;
    const hasLineDiscount = lineInfos.some((l) => l.lineDisc > 0);
    if (hasOrderDiscount || hasLineDiscount) {
      discountedOrdersCount += 1;
    }

    for (const l of lineInfos) {
      const allocatedOrderDisc =
        sumLineAfterLineDisc > 0
          ? (l.lineAfterLineDisc / sumLineAfterLineDisc) * orderLevelDiscount
          : 0;
      const combinedDiscount = Math.min(l.preDiscount, l.lineDisc + allocatedOrderDisc);
      const netLineRev = Math.max(0, l.preDiscount - combinedDiscount);

      unitsSold += l.qty;
      netSalesRevenue += netLineRev;
      revenueBeforeDiscount += l.preDiscount;
      revenueAfterDiscount += netLineRev;
      totalDiscountAmount += combinedDiscount;

      const prod = ensureProd(l.item.productId, l.item.productName, l.item.sku || '');
      prod.quantitySold += l.qty;
      prod.grossRevenueBeforeDiscount += l.preDiscount;
      prod.discountAmount += combinedDiscount;
      prod.netRevenue += netLineRev;

      if (isValidUnitCost(l.item.unitCost)) {
        const lineCogs = l.qty * l.item.unitCost;
        totalKnownCogs += lineCogs;
        costCoveredRevenue += netLineRev;
        coveredRevenueBeforeDiscount += l.preDiscount;
        coveredRevenueAfterDiscount += netLineRev;
        prod.knownCogs += lineCogs;
        prod.knownCostNetRevenue += netLineRev;
        prod.hasAnyKnownCost = true;
      } else {
        incompleteCostRevenue += netLineRev;
        incompleteCostLineCount += 1;
        prod.missingCostLineCount += 1;
        prod.missingCostRevenue += netLineRev;
      }
    }
  }

  // Subtract eligible returns in the period
  let unattributedReturnsAmount = 0;
  for (const ret of returns) {
    const retDate = normalizeDateValue(ret.returnedAt);
    if (retDate.getTime() < start.getTime() || retDate.getTime() > end.getTime()) {
      continue;
    }
    if ((ret.status || 'completed').toLowerCase() === 'cancelled') {
      continue;
    }

    const rItems = ret.items || [];
    if (rItems.length === 0) {
      const refAmt = Math.max(0, Number(ret.refundAmount) || 0);
      netSalesRevenue = Math.max(0, netSalesRevenue - refAmt);
      unattributedReturnsAmount += refAmt;
      continue;
    }

    for (const rItem of rItems) {
      const rQty = Math.max(0, Number(rItem.quantity) || 0);
      const rAmt = Math.max(0, Number(rItem.refundAmount) || 0);
      unitsSold = Math.max(0, unitsSold - rQty);
      netSalesRevenue = Math.max(0, netSalesRevenue - rAmt);

      const prod = prodMap.get(rItem.productId) || prodMap.get(rItem.productName || '');
      if (prod) {
        prod.returnsQuantity += rQty;
        prod.returnsAmount += rAmt;
        prod.quantitySold = Math.max(0, prod.quantitySold - rQty);
        prod.netRevenue = Math.max(0, prod.netRevenue - rAmt);

        if (prod.hasAnyKnownCost && prod.quantitySold + rQty > 0) {
          const avgUnitCost = prod.knownCogs / (prod.quantitySold + rQty);
          const returnedCogs = Math.min(prod.knownCogs, avgUnitCost * rQty);
          prod.knownCogs = Math.max(0, prod.knownCogs - returnedCogs);
          prod.knownCostNetRevenue = Math.max(0, prod.knownCostNetRevenue - rAmt);
          totalKnownCogs = Math.max(0, totalKnownCogs - returnedCogs);
          costCoveredRevenue = Math.max(0, costCoveredRevenue - rAmt);
        }
      }
    }
  }

  const hasKnownCostData = costCoveredRevenue > 0 || totalKnownCogs > 0;
  const knownGrossProfit = hasKnownCostData ? round2(costCoveredRevenue - totalKnownCogs) : null;
  const grossProfitMarginPct =
    knownGrossProfit !== null && costCoveredRevenue > 0
      ? round2((knownGrossProfit / costCoveredRevenue) * 100)
      : null;

  const productMetrics: ProductPerformanceMetric[] = Array.from(prodMap.values()).map((p) => {
    const hasCost = p.hasAnyKnownCost;
    const profit = hasCost ? round2(p.knownCostNetRevenue - p.knownCogs) : null;
    const margin =
      profit !== null && p.knownCostNetRevenue > 0
        ? round2((profit / p.knownCostNetRevenue) * 100)
        : null;
    const coveragePct =
      p.netRevenue > 0 ? round2((p.knownCostNetRevenue / p.netRevenue) * 100) : hasCost ? 100 : 0;

    let explanation = `Sold ${p.quantitySold} net units generating ${round2(p.netRevenue)} in net sales.`;
    let suggestedAction = 'Monitor sales velocity and maintain current stock levels.';

    if (!hasCost) {
      explanation += ' Unit cost was missing at sale time, so profit is marked unavailable.';
      suggestedAction = 'Record accurate unit cost on this product so profit margins can be tracked.';
    } else if (profit !== null && profit < 0) {
      explanation += ` Negative gross profit (${round2(profit)}) indicates selling below cost or heavy discounting/returns.`;
      suggestedAction = 'Review unit cost, stop discounting immediately, and adjust selling price.';
    } else if (margin !== null && margin < 15) {
      explanation += ` Low gross margin (${margin}%) leaves thin room after operating expenses.`;
      suggestedAction = 'Evaluate supplier cost negotiation or reduce promotional discounts.';
    } else if (margin !== null && margin >= 30 && p.quantitySold >= 3) {
      explanation += ` Strong gross margin (${margin}%) with steady demand.`;
      suggestedAction = 'Ensure sufficient inventory to avoid stockouts and feature in promotions.';
    }

    return {
      productId: p.productId,
      productName: p.productName,
      sku: p.sku,
      quantitySold: p.quantitySold,
      grossRevenueBeforeDiscount: round2(p.grossRevenueBeforeDiscount),
      discountAmount: round2(p.discountAmount),
      returnsQuantity: p.returnsQuantity,
      returnsAmount: round2(p.returnsAmount),
      netRevenue: round2(p.netRevenue),
      knownCostNetRevenue: round2(p.knownCostNetRevenue),
      knownCogs: hasCost ? round2(p.knownCogs) : null,
      knownGrossProfit: profit,
      grossMarginPct: margin,
      missingCostLineCount: p.missingCostLineCount,
      missingCostRevenue: round2(p.missingCostRevenue),
      hasIncompleteCost: p.missingCostLineCount > 0,
      costCoveragePct: coveragePct,
      explanation,
      suggestedAction,
    };
  });

  const counterfactualGrossProfit =
    coveredRevenueBeforeDiscount > 0 ? round2(coveredRevenueBeforeDiscount - totalKnownCogs) : null;
  const actualDiscountGrossProfit =
    coveredRevenueAfterDiscount > 0 ? round2(coveredRevenueAfterDiscount - totalKnownCogs) : null;
  const grossProfitReduction =
    counterfactualGrossProfit !== null && actualDiscountGrossProfit !== null
      ? round2(Math.max(0, counterfactualGrossProfit - actualDiscountGrossProfit))
      : null;

  const discountCoveragePct =
    revenueAfterDiscount > 0 ? round2((coveredRevenueAfterDiscount / revenueAfterDiscount) * 100) : 0;

  const discountAssumptions: string[] = [
    'Calculated discount impact assumes unit volume would remain constant at pre-discount prices (counterfactual estimate, not a guarantee).',
  ];
  if (incompleteCostLineCount > 0) {
    discountAssumptions.push(
      `Only ${discountCoveragePct}% of revenue had valid unit costs; lines with missing cost were excluded from gross-profit impact.`
    );
  }

  const limitations: string[] = [];
  if (incompleteCostLineCount > 0) {
    limitations.push(
      `${incompleteCostLineCount} sale line(s) totaling ${round2(incompleteCostRevenue)} lacked valid unit cost and were excluded from gross profit.`
    );
  }
  if (unattributedReturnsAmount > 0) {
    limitations.push(
      `${round2(unattributedReturnsAmount)} in returns lacked item-level breakdown and could not be deducted from specific products.`
    );
  }
  if (excludedOrdersCount > 0) {
    limitations.push(`${excludedOrdersCount} voided/cancelled/pending order(s) were excluded from recognized sales.`);
  }

  const totalRevForCoverage = costCoveredRevenue + incompleteCostRevenue;
  const costCoveragePct =
    totalRevForCoverage > 0 ? round2((costCoveredRevenue / totalRevForCoverage) * 100) : 100;

  return {
    eligibleOrdersCount,
    excludedOrdersCount,
    netSalesRevenue: round2(netSalesRevenue),
    unitsSold,
    totalKnownCogs: round2(totalKnownCogs),
    costCoveredRevenue: round2(costCoveredRevenue),
    incompleteCostRevenue: round2(incompleteCostRevenue),
    incompleteCostLineCount,
    knownGrossProfit,
    grossProfitMarginPct,
    productMetrics,
    discountImpact: {
      totalDiscountAmount: round2(totalDiscountAmount),
      revenueBeforeDiscount: round2(revenueBeforeDiscount),
      revenueAfterDiscount: round2(revenueAfterDiscount),
      coveredRevenueBeforeDiscount: round2(coveredRevenueBeforeDiscount),
      coveredRevenueAfterDiscount: round2(coveredRevenueAfterDiscount),
      coveredCogs: round2(totalKnownCogs),
      counterfactualGrossProfit,
      actualGrossProfit: actualDiscountGrossProfit,
      grossProfitReduction,
      discountedOrdersCount,
      discountCoveragePct,
      assumptions: discountAssumptions,
    },
    limitations,
  };
}

export function calculatePhase1Insights(params: {
  businessId: string;
  currency: string;
  timezone: string;
  preset: DateFilterPreset;
  customStart?: string;
  customEnd?: string;
  sales: CalcSaleInput[];
  returns: CalcReturnInput[];
  now?: Date;
}): Phase1DeterministicMetrics {
  const { current, previous } = resolveDatePeriods(
    params.preset,
    params.timezone,
    params.customStart,
    params.customEnd,
    params.now
  );

  const cur = computePeriodAggregate(params.sales, params.returns, current.start, current.end);
  const prev = computePeriodAggregate(params.sales, params.returns, previous.start, previous.end);

  const totalRevForCoverage = cur.costCoveredRevenue + cur.incompleteCostRevenue;
  const costCoveragePct =
    totalRevForCoverage > 0 ? round2((cur.costCoveredRevenue / totalRevForCoverage) * 100) : 100;

  const bestSellersByQuantity = [...cur.productMetrics]
    .filter((p) => p.quantitySold > 0)
    .sort((a, b) => b.quantitySold - a.quantitySold || b.netRevenue - a.netRevenue)
    .slice(0, 10);

  const bestSellersByRevenue = [...cur.productMetrics]
    .filter((p) => p.netRevenue > 0)
    .sort((a, b) => b.netRevenue - a.netRevenue || b.quantitySold - a.quantitySold)
    .slice(0, 10);

  const mostProfitableProducts = [...cur.productMetrics]
    .filter((p) => p.knownGrossProfit !== null && p.knownGrossProfit > 0)
    .sort((a, b) => (b.knownGrossProfit || 0) - (a.knownGrossProfit || 0))
    .slice(0, 10);

  const lowOrNegativeProfitProducts = [...cur.productMetrics]
    .filter(
      (p) =>
        p.knownGrossProfit !== null &&
        (p.knownGrossProfit < 0 || (p.grossMarginPct !== null && p.grossMarginPct < 15))
    )
    .sort((a, b) => (a.knownGrossProfit || 0) - (b.knownGrossProfit || 0))
    .slice(0, 10);

  const netSalesChangeAbs = round2(cur.netSalesRevenue - prev.netSalesRevenue);
  const netSalesChangePct =
    prev.netSalesRevenue > 0 ? round2((netSalesChangeAbs / prev.netSalesRevenue) * 100) : null;

  const grossProfitChangeAbs =
    cur.knownGrossProfit !== null && prev.knownGrossProfit !== null
      ? round2(cur.knownGrossProfit - prev.knownGrossProfit)
      : cur.knownGrossProfit !== null && prev.eligibleOrdersCount === 0
      ? round2(cur.knownGrossProfit)
      : null;

  const grossProfitChangePct =
    grossProfitChangeAbs !== null && prev.knownGrossProfit !== null && prev.knownGrossProfit > 0
      ? round2((grossProfitChangeAbs / prev.knownGrossProfit) * 100)
      : null;

  const unitsSoldChangeAbs = cur.unitsSold - prev.unitsSold;
  const unitsSoldChangePct =
    prev.unitsSold > 0 ? round2((unitsSoldChangeAbs / prev.unitsSold) * 100) : null;

  const periodComparison: PeriodComparisonMetrics = {
    currentPeriod: current.window,
    previousPeriod: previous.window,
    currentNetSales: cur.netSalesRevenue,
    previousNetSales: prev.netSalesRevenue,
    netSalesChangeAbs,
    netSalesChangePct,
    currentGrossProfit: cur.knownGrossProfit,
    previousGrossProfit: prev.knownGrossProfit,
    grossProfitChangeAbs,
    grossProfitChangePct,
    currentUnitsSold: cur.unitsSold,
    previousUnitsSold: prev.unitsSold,
    unitsSoldChangeAbs,
    unitsSoldChangePct,
  };

  return {
    businessId: params.businessId,
    currency: params.currency || 'PKR',
    timezone: params.timezone || 'Asia/Karachi',
    analyzedPeriod: current.window,
    comparisonPeriod: previous.window,
    eligibleOrdersCount: cur.eligibleOrdersCount,
    excludedOrdersCount: cur.excludedOrdersCount,
    netSalesRevenue: cur.netSalesRevenue,
    knownGrossProfit: cur.knownGrossProfit,
    grossProfitMarginPct: cur.grossProfitMarginPct,
    unitsSold: cur.unitsSold,
    totalKnownCogs: cur.totalKnownCogs,
    costCoveredRevenue: cur.costCoveredRevenue,
    incompleteCostRevenue: cur.incompleteCostRevenue,
    incompleteCostLineCount: cur.incompleteCostLineCount,
    costCoveragePct,
    hasPartialCostData: cur.incompleteCostLineCount > 0,
    bestSellersByQuantity,
    bestSellersByRevenue,
    mostProfitableProducts,
    lowOrNegativeProfitProducts,
    discountImpact: cur.discountImpact,
    periodComparison,
    dataLimitations: cur.limitations,
  };
}

export function validateGeminiSummary(raw: unknown): GeminiExecutiveSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.performance_summary !== 'string' || !obj.performance_summary.trim()) {
    return null;
  }
  if (!Array.isArray(obj.what_is_working) || !Array.isArray(obj.areas_of_concern) || !Array.isArray(obj.recommendations)) {
    return null;
  }

  const recommendations = obj.recommendations
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r) => {
      const p = String(r.priority || 'medium').toLowerCase();
      const priority: 'high' | 'medium' | 'low' =
        p === 'high' || p === 'low' ? p : 'medium';
      return {
        title: String(r.title || '').trim(),
        priority,
        rationale: String(r.rationale || '').trim(),
        suggested_action: String(r.suggested_action || '').trim(),
      };
    })
    .filter((r) => r.title && r.suggested_action);

  if (recommendations.length === 0) return null;

  return {
    performance_summary: obj.performance_summary.trim(),
    what_is_working: obj.what_is_working.map((s) => String(s)).filter(Boolean).slice(0, 6),
    areas_of_concern: obj.areas_of_concern.map((s) => String(s)).filter(Boolean).slice(0, 6),
    recommendations: recommendations.slice(0, 6),
    data_limitations: Array.isArray(obj.data_limitations)
      ? obj.data_limitations.map((s) => String(s)).filter(Boolean).slice(0, 6)
      : [],
  };
}
