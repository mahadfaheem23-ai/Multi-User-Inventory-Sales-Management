import {
  DateFilterPreset,
} from '@/types/aiInsights';
import {
  DiscountSimulationInput,
  DiscountSimulationResult,
  ExpenseAnomaly,
  MoneyLeakageFinding,
  PnLBreakdownRow,
  PricingActionType,
  PricingPolicy,
  PricingRecommendation,
  ProfitAndLossReport,
} from '@/types/aiPhase2';
import {
  CalcReturnInput,
  CalcSaleInput,
  normalizeDateValue,
  resolveDatePeriods,
} from './aiCalculations';

export interface CalcExpenseInput {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: Date | string | { seconds: number };
}

export interface CalcProductInput {
  id: string;
  name: string;
  sku?: string;
  categoryId?: string;
  categoryName?: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  lowStockThreshold?: number;
  isActive?: boolean;
}

export interface CalcMovementInput {
  id: string;
  productId: string;
  productName?: string;
  type: string;
  quantityChange: number;
  unitCost?: number;
  reason?: string;
  createdAt: Date | string | { seconds: number };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function isValidCost(c: unknown): c is number {
  return typeof c === 'number' && Number.isFinite(c) && c > 0;
}

export const DEFAULT_PRICING_POLICY: PricingPolicy = {
  minGrossMarginPct: 15,
  maxDiscountPct: 20,
  minContributionPerSale: 0,
  requireDiscountApproval: true,
  allowClearancePricing: true,
};

function getIsoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function calculateProfitAndLossAndLeakage(params: {
  businessId: string;
  currency: string;
  timezone: string;
  preset: DateFilterPreset;
  customStart?: string;
  customEnd?: string;
  sales: (CalcSaleInput & {
    amountPaid?: number;
    balanceDue?: number;
    paymentMethod?: string;
    createdBy?: string;
    createdByName?: string;
    customerName?: string;
  })[];
  returns: CalcReturnInput[];
  expenses: CalcExpenseInput[];
  products: CalcProductInput[];
  movements: CalcMovementInput[];
  categories?: { id: string; name: string }[];
  now?: Date;
}): ProfitAndLossReport {
  const { current } = resolveDatePeriods(
    params.preset,
    params.timezone,
    params.customStart,
    params.customEnd,
    params.now
  );
  const start = current.start;
  const end = current.end;

  let netSales = 0;
  let discountsTotal = 0;
  let returnsTotal = 0;
  let taxCollected = 0;
  let totalKnownCogs = 0;
  let costCoveredRevenue = 0;
  let incompleteCostRevenue = 0;
  let cashCollected = 0;
  let outstandingBalances = 0;

  let voidedSalesCount = 0;
  let voidedSalesValue = 0;
  const unpaidSalesList: { id: string; name: string; detail: string; amount: number }[] = [];
  const excessiveDiscountList: { id: string; name: string; detail: string; amount: number }[] = [];
  const belowCostLines: { id: string; name: string; detail: string; loss: number }[] = [];

  const catLookup = new Map<string, string>();
  (params.categories || []).forEach((c) => catLookup.set(c.id, c.name));
  const prodLookup = new Map<string, CalcProductInput>();
  params.products.forEach((p) => prodLookup.set(p.id, p));

  type Acc = {
    label: string;
    ordersCount: number;
    netSales: number;
    knownCogs: number;
    knownRev: number;
    hasCost: boolean;
    discounts: number;
    returns: number;
  };
  const addAcc = (
    map: Map<string, Acc>,
    key: string,
    label: string,
    rev: number,
    cogs: number | null,
    disc: number,
    ret: number,
    orderInc: number
  ) => {
    let a = map.get(key);
    if (!a) {
      a = {
        label,
        ordersCount: 0,
        netSales: 0,
        knownCogs: 0,
        knownRev: 0,
        hasCost: false,
        discounts: 0,
        returns: 0,
      };
      map.set(key, a);
    }
    a.ordersCount += orderInc;
    a.netSales += rev;
    a.discounts += disc;
    a.returns += ret;
    if (cogs !== null) {
      a.knownCogs += cogs;
      a.knownRev += rev;
      a.hasCost = true;
    }
  };

  const dayMap = new Map<string, Acc>();
  const weekMap = new Map<string, Acc>();
  const monthMap = new Map<string, Acc>();
  const prodMap = new Map<string, Acc>();
  const catMap = new Map<string, Acc>();
  const payMap = new Map<string, Acc>();
  const memberMap = new Map<string, Acc>();

  for (const sale of params.sales) {
    const sDate = normalizeDateValue(sale.soldAt);
    if (sDate.getTime() < start.getTime() || sDate.getTime() > end.getTime()) continue;

    const status = (sale.status || 'completed').toLowerCase();
    if (status === 'voided' || status === 'cancelled') {
      voidedSalesCount += 1;
      voidedSalesValue += Number(sale.total) || 0;
      continue;
    }
    if (status === 'draft' || status === 'pending') continue;

    taxCollected += Math.max(0, Number(sale.tax) || 0);
    cashCollected += Math.max(0, Number(sale.amountPaid) || 0);
    const bal = Math.max(0, Number(sale.balanceDue) || 0);
    outstandingBalances += bal;
    if (bal > 0) {
      unpaidSalesList.push({
        id: sale.id,
        name: sale.saleNumber || sale.id,
        detail: `${sale.customerName || 'Customer'} — Balance: ${round2(bal)}`,
        amount: bal,
      });
    }

    const dayKey = sDate.toISOString().slice(0, 10);
    const weekKey = getIsoWeekKey(sDate);
    const monthKey = sDate.toISOString().slice(0, 7);
    const payKey = (sale.paymentMethod || 'cash').toLowerCase();
    const payLabel = payKey.replace(/_/g, ' ').toUpperCase();
    const memberKey = sale.createdBy || 'unknown';
    const memberLabel = sale.createdByName || sale.createdBy || 'Team Member';

    const items = sale.items || [];
    if (items.length === 0) {
      const sub = Math.max(0, Number(sale.subtotal) || Number(sale.total) || 0);
      const disc = Math.max(0, Number(sale.discount) || 0);
      const net = Math.max(0, sub - disc);
      netSales += net;
      discountsTotal += disc;
      incompleteCostRevenue += net;

      addAcc(dayMap, dayKey, dayKey, net, null, disc, 0, 1);
      addAcc(weekMap, weekKey, weekKey, net, null, disc, 0, 1);
      addAcc(monthMap, monthKey, monthKey, net, null, disc, 0, 1);
      addAcc(payMap, payKey, payLabel, net, null, disc, 0, 1);
      addAcc(memberMap, memberKey, memberLabel, net, null, disc, 0, 1);
      continue;
    }

    const lineInfos = items.map((item) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
      const preDiscount = qty * unitPrice;
      const explicitDisc = Math.max(0, Number(item.discount) || 0);
      const afterLine =
        typeof item.lineTotal === 'number' && item.lineTotal >= 0
          ? item.lineTotal
          : Math.max(0, preDiscount - explicitDisc);
      const lineDisc = Math.max(explicitDisc, Math.max(0, preDiscount - afterLine));
      return { item, qty, preDiscount, lineDisc, afterLine };
    });

    const sumAfterLine = lineInfos.reduce((s, l) => s + l.afterLine, 0);
    const orderDisc = Math.max(0, Number(sale.discount) || 0);

    let saleNetTotal = 0;
    let saleKnownCogs = 0;
    let saleAllCosted = true;
    let saleDiscTotal = 0;

    for (const l of lineInfos) {
      const allocDisc = sumAfterLine > 0 ? (l.afterLine / sumAfterLine) * orderDisc : 0;
      const combinedDisc = Math.min(l.preDiscount, l.lineDisc + allocDisc);
      const netLine = Math.max(0, l.preDiscount - combinedDisc);

      netSales += netLine;
      discountsTotal += combinedDisc;
      saleNetTotal += netLine;
      saleDiscTotal += combinedDisc;

      if (l.preDiscount > 0 && combinedDisc / l.preDiscount > 0.25) {
        excessiveDiscountList.push({
          id: `${sale.id}_${l.item.productId}`,
          name: l.item.productName,
          detail: `${round2((combinedDisc / l.preDiscount) * 100)}% discount on ${sale.saleNumber || sale.id} (-${round2(combinedDisc)})`,
          amount: combinedDisc,
        });
      }

      let lineCogs: number | null = null;
      if (isValidCost(l.item.unitCost)) {
        lineCogs = l.qty * l.item.unitCost;
        totalKnownCogs += lineCogs;
        costCoveredRevenue += netLine;
        saleKnownCogs += lineCogs;

        if (netLine < lineCogs) {
          belowCostLines.push({
            id: `${sale.id}_${l.item.productId}`,
            name: l.item.productName,
            detail: `Sold for ${round2(netLine)} vs cost ${round2(lineCogs)} in ${sale.saleNumber || sale.id}`,
            loss: round2(lineCogs - netLine),
          });
        }
      } else {
        incompleteCostRevenue += netLine;
        saleAllCosted = false;
      }

      const prodObj = prodLookup.get(l.item.productId);
      const catId = prodObj?.categoryId || 'uncategorized';
      const catName = prodObj?.categoryName || catLookup.get(catId) || 'General';

      addAcc(prodMap, l.item.productId || l.item.productName, l.item.productName, netLine, lineCogs, combinedDisc, 0, 1);
      addAcc(catMap, catId, catName, netLine, lineCogs, combinedDisc, 0, 0);
    }

    const cogsForOrder = saleAllCosted ? saleKnownCogs : saleKnownCogs > 0 ? saleKnownCogs : null;
    addAcc(dayMap, dayKey, dayKey, saleNetTotal, cogsForOrder, saleDiscTotal, 0, 1);
    addAcc(weekMap, weekKey, weekKey, saleNetTotal, cogsForOrder, saleDiscTotal, 0, 1);
    addAcc(monthMap, monthKey, monthKey, saleNetTotal, cogsForOrder, saleDiscTotal, 0, 1);
    addAcc(payMap, payKey, payLabel, saleNetTotal, cogsForOrder, saleDiscTotal, 0, 1);
    addAcc(memberMap, memberKey, memberLabel, saleNetTotal, cogsForOrder, saleDiscTotal, 0, 1);
  }

  // Returns adjustment
  for (const ret of params.returns) {
    const rDate = normalizeDateValue(ret.returnedAt);
    if (rDate.getTime() < start.getTime() || rDate.getTime() > end.getTime()) continue;
    if ((ret.status || 'completed').toLowerCase() === 'cancelled') continue;

    const rItems = ret.items || [];
    if (rItems.length === 0) {
      const amt = Math.max(0, Number(ret.refundAmount) || 0);
      returnsTotal += amt;
      netSales = Math.max(0, netSales - amt);
      continue;
    }

    for (const ri of rItems) {
      const amt = Math.max(0, Number(ri.refundAmount) || 0);
      const qty = Math.max(0, Number(ri.quantity) || 0);
      returnsTotal += amt;
      netSales = Math.max(0, netSales - amt);

      const prodAcc = prodMap.get(ri.productId) || prodMap.get(ri.productName || '');
      if (prodAcc) {
        prodAcc.returns += amt;
        prodAcc.netSales = Math.max(0, prodAcc.netSales - amt);
      }

      const prodObj = prodLookup.get(ri.productId);
      if (prodObj && isValidCost(prodObj.costPrice) && qty > 0) {
        const retCogs = qty * prodObj.costPrice;
        totalKnownCogs = Math.max(0, totalKnownCogs - retCogs);
        costCoveredRevenue = Math.max(0, costCoveredRevenue - amt);
      }
    }
  }

  // Expenses & Expense Anomalies
  let operatingExpenses = 0;
  const expCatMap = new Map<string, number>();
  const periodExpenses: (CalcExpenseInput & { parsedDate: Date })[] = [];
  const dupSignatureMap = new Map<string, CalcExpenseInput[]>();

  for (const exp of params.expenses) {
    const eDate = normalizeDateValue(exp.expenseDate);
    if (eDate.getTime() < start.getTime() || eDate.getTime() > end.getTime()) continue;
    const amt = Math.max(0, Number(exp.amount) || 0);
    operatingExpenses += amt;
    expCatMap.set(exp.category || 'Other', (expCatMap.get(exp.category || 'Other') || 0) + amt);
    periodExpenses.push({ ...exp, parsedDate: eDate });

    const sig = `${exp.title.trim().toLowerCase()}|${amt}|${eDate.toISOString().slice(0, 10)}`;
    const arr = dupSignatureMap.get(sig) || [];
    arr.push(exp);
    dupSignatureMap.set(sig, arr);
  }

  const avgExpense = periodExpenses.length > 0 ? operatingExpenses / periodExpenses.length : 0;
  const expenseAnomalies: ExpenseAnomaly[] = [];
  for (const exp of periodExpenses) {
    if (periodExpenses.length >= 3 && exp.amount > avgExpense * 2.5 && exp.amount > 0) {
      expenseAnomalies.push({
        id: exp.id,
        title: exp.title,
        category: exp.category,
        amount: round2(exp.amount),
        date: exp.parsedDate.toISOString().slice(0, 10),
        reason: `Unusually large expense (${round2(exp.amount)} vs period average ${round2(avgExpense)}).`,
      });
    }
  }

  const duplicateExpenseItems: { id: string; name: string; detail: string; amount: number }[] = [];
  for (const [, group] of dupSignatureMap.entries()) {
    if (group.length > 1) {
      duplicateExpenseItems.push({
        id: group[0].id,
        name: group[0].title,
        detail: `${group.length} identical entries of ${round2(group[0].amount)} on same day`,
        amount: round2(group[0].amount * (group.length - 1)),
      });
    }
  }

  // Money Leakage Analyzer
  const leakageFindings: MoneyLeakageFinding[] = [];

  if (belowCostLines.length > 0) {
    const lossSum = round2(belowCostLines.reduce((s, b) => s + b.loss, 0));
    leakageFindings.push({
      id: 'leak_below_cost',
      category: 'below_cost_sale',
      title: 'Products Sold Below Recorded Cost',
      severity: 'critical',
      kind: 'confirmed_loss',
      estimatedImpact: lossSum,
      dateRange: current.window.label,
      affectedEntities: belowCostLines.slice(0, 10).map(({ id, name, detail }) => ({ id, name, detail })),
      explanation: `${belowCostLines.length} sale line(s) generated net revenue lower than their recorded unit cost.`,
      suggestedAction: 'Audit pricing and disable discounts on these SKUs until unit cost and selling price are verified.',
      confidence: 'high',
    });
  }

  if (excessiveDiscountList.length > 0) {
    const discSum = round2(excessiveDiscountList.reduce((s, e) => s + e.amount, 0));
    leakageFindings.push({
      id: 'leak_excessive_disc',
      category: 'excessive_discount',
      title: 'Heavy Discounts (>25% of Line Price)',
      severity: 'high',
      kind: 'potential_risk',
      estimatedImpact: discSum,
      dateRange: current.window.label,
      affectedEntities: excessiveDiscountList.slice(0, 10).map(({ id, name, detail }) => ({ id, name, detail })),
      explanation: `${excessiveDiscountList.length} line item(s) had discounts exceeding 25% of list price.`,
      suggestedAction: 'Enforce maximum discount caps and require manager approval for high-discount checkouts.',
      confidence: 'high',
    });
  }

  // Damaged or unexplained stock movements
  const damagedMovs: { id: string; name: string; detail: string; impact: number | null }[] = [];
  const unexplainedAdjs: { id: string; name: string; detail: string }[] = [];
  for (const m of params.movements) {
    const mDate = normalizeDateValue(m.createdAt);
    if (mDate.getTime() < start.getTime() || mDate.getTime() > end.getTime()) continue;
    if (m.type === 'damaged' && m.quantityChange < 0) {
      const imp = isValidCost(m.unitCost) ? Math.abs(m.quantityChange) * m.unitCost : null;
      damagedMovs.push({
        id: m.id,
        name: m.productName || m.productId,
        detail: `Qty ${m.quantityChange} (${m.reason || 'Damaged'})`,
        impact: imp,
      });
    } else if (m.type === 'adjustment' && m.quantityChange < 0 && (!m.reason || m.reason.trim().length < 5)) {
      unexplainedAdjs.push({
        id: m.id,
        name: m.productName || m.productId,
        detail: `Negative adjustment ${m.quantityChange} with insufficient explanation`,
      });
    }
  }

  if (damagedMovs.length > 0) {
    const knownImpacts = damagedMovs.filter((d) => d.impact !== null).map((d) => d.impact as number);
    leakageFindings.push({
      id: 'leak_damaged_stock',
      category: 'damaged_or_missing_stock',
      title: 'Damaged / Written-Off Inventory',
      severity: 'high',
      kind: 'confirmed_loss',
      estimatedImpact: knownImpacts.length > 0 ? round2(knownImpacts.reduce((a, b) => a + b, 0)) : null,
      dateRange: current.window.label,
      affectedEntities: damagedMovs.slice(0, 10).map(({ id, name, detail }) => ({ id, name, detail })),
      explanation: `${damagedMovs.length} damaged inventory write-off(s) recorded during the period.`,
      suggestedAction: 'Inspect warehouse handling, storage conditions, and supplier packaging quality.',
      confidence: knownImpacts.length === damagedMovs.length ? 'high' : 'medium',
      limitations: knownImpacts.length < damagedMovs.length ? 'Some damaged movements lacked unit cost.' : undefined,
    });
  }

  if (unexplainedAdjs.length > 0) {
    leakageFindings.push({
      id: 'leak_unexplained_adj',
      category: 'unexplained_adjustment',
      title: 'Negative Stock Adjustments Without Clear Reason',
      severity: 'medium',
      kind: 'potential_risk',
      estimatedImpact: null,
      dateRange: current.window.label,
      affectedEntities: unexplainedAdjs.slice(0, 10),
      explanation: `${unexplainedAdjs.length} stock reduction adjustment(s) lacked a descriptive reason.`,
      suggestedAction: 'Require detailed audit notes for all manual stock reductions.',
      confidence: 'medium',
      limitations: 'Financial impact is not calculated because cost/reason context is incomplete.',
    });
  }

  if (voidedSalesCount >= 2) {
    leakageFindings.push({
      id: 'leak_voided_sales',
      category: 'voided_sales',
      title: 'Repeated Voided / Cancelled Sales',
      severity: 'medium',
      kind: 'potential_risk',
      estimatedImpact: round2(voidedSalesValue),
      dateRange: current.window.label,
      affectedEntities: [{ id: 'voided', name: `${voidedSalesCount} voided order(s)`, detail: `Total face value: ${round2(voidedSalesValue)}` }],
      explanation: `${voidedSalesCount} sale(s) were voided or cancelled in this period.`,
      suggestedAction: 'Review voided invoices in Team Activity to verify valid customer cancellations vs counter errors.',
      confidence: 'medium',
    });
  }

  if (unpaidSalesList.length > 0) {
    leakageFindings.push({
      id: 'leak_unpaid_bal',
      category: 'unpaid_balances',
      title: 'Outstanding Unpaid Customer Balances',
      severity: outstandingBalances > 10000 ? 'high' : 'medium',
      kind: 'potential_risk',
      estimatedImpact: round2(outstandingBalances),
      dateRange: current.window.label,
      affectedEntities: unpaidSalesList.slice(0, 10).map(({ id, name, detail }) => ({ id, name, detail })),
      explanation: `${unpaidSalesList.length} invoice(s) have unpaid balances totaling ${round2(outstandingBalances)}.`,
      suggestedAction: 'Follow up on credit receivables and verify payment collection records.',
      confidence: 'high',
    });
  }

  if (duplicateExpenseItems.length > 0) {
    leakageFindings.push({
      id: 'leak_dup_expenses',
      category: 'duplicate_expense',
      title: 'Potential Duplicate Expense Entries',
      severity: 'medium',
      kind: 'potential_risk',
      estimatedImpact: round2(duplicateExpenseItems.reduce((s, d) => s + d.amount, 0)),
      dateRange: current.window.label,
      affectedEntities: duplicateExpenseItems.map(({ id, name, detail }) => ({ id, name, detail })),
      explanation: 'Multiple expense entries with identical title, amount, and date were detected.',
      suggestedAction: 'Review flagged expense records and delete duplicates only after confirming with receipts.',
      confidence: 'medium',
    });
  }

  const missingCostProducts = params.products.filter((p) => p.isActive !== false && !isValidCost(p.costPrice));
  if (missingCostProducts.length > 0 || incompleteCostRevenue > 0) {
    leakageFindings.push({
      id: 'leak_missing_cost',
      category: 'missing_cost_records',
      title: 'Missing Cost Prices / Incomplete Financial Records',
      severity: 'low',
      kind: 'potential_risk',
      estimatedImpact: null,
      dateRange: current.window.label,
      affectedEntities: missingCostProducts.slice(0, 10).map((p) => ({
        id: p.id,
        name: p.name,
        detail: `SKU: ${p.sku || 'N/A'} — Cost Price: ${p.costPrice || 0}`,
      })),
      explanation: `${missingCostProducts.length} active product(s) lack a valid cost price, preventing accurate profit calculation.`,
      suggestedAction: 'Update unit cost prices in the Products catalog.',
      confidence: 'high',
    });
  }

  const hasKnownCosts = costCoveredRevenue > 0 || totalKnownCogs > 0;
  const grossProfit = hasKnownCosts ? round2(costCoveredRevenue - totalKnownCogs) : null;
  const grossMarginPct =
    grossProfit !== null && costCoveredRevenue > 0 ? round2((grossProfit / costCoveredRevenue) * 100) : null;
  const estimatedNetOperatingProfit =
    grossProfit !== null ? round2(grossProfit - operatingExpenses) : null;

  const totalRevCov = costCoveredRevenue + incompleteCostRevenue;
  const costCoveragePct = totalRevCov > 0 ? round2((costCoveredRevenue / totalRevCov) * 100) : 100;

  const toRows = (map: Map<string, Acc>, sortByDate = false): PnLBreakdownRow[] => {
    const rows = Array.from(map.entries()).map(([key, a]) => ({
      key,
      label: a.label,
      ordersCount: a.ordersCount,
      netSales: round2(a.netSales),
      cogs: a.hasCost ? round2(a.knownCogs) : null,
      grossProfit: a.hasCost ? round2(a.knownRev - a.knownCogs) : null,
      discounts: round2(a.discounts),
      returns: round2(a.returns),
    }));
    return sortByDate
      ? rows.sort((a, b) => a.key.localeCompare(b.key))
      : rows.sort((a, b) => b.netSales - a.netSales);
  };

  const totalConfirmedLeakage = round2(
    leakageFindings
      .filter((f) => f.kind === 'confirmed_loss' && f.estimatedImpact !== null)
      .reduce((s, f) => s + (f.estimatedImpact || 0), 0)
  );

  return {
    businessId: params.businessId,
    currency: params.currency || 'PKR',
    timezone: params.timezone || 'Asia/Karachi',
    analyzedPeriod: current.window,
    netSales: round2(netSales),
    discountsTotal: round2(discountsTotal),
    returnsTotal: round2(returnsTotal),
    taxCollected: round2(taxCollected),
    cogs: round2(totalKnownCogs),
    grossProfit,
    grossMarginPct,
    operatingExpenses: round2(operatingExpenses),
    estimatedNetOperatingProfit,
    cashCollected: round2(cashCollected),
    outstandingBalances: round2(outstandingBalances),
    costCoveragePct,
    incompleteCostRevenue: round2(incompleteCostRevenue),
    isEstimatedNote:
      'Estimated Net Operating Profit = Known Gross Profit minus recorded Operating Expenses. Unrecorded costs (e.g., delivery, packaging, card processing fees, or overhead) are not included unless recorded in Expenses.',
    byDay: toRows(dayMap, true),
    byWeek: toRows(weekMap, true),
    byMonth: toRows(monthMap, true),
    byProduct: toRows(prodMap).slice(0, 25),
    byCategory: toRows(catMap),
    byPaymentMethod: toRows(payMap),
    byTeamMember: toRows(memberMap),
    expensesByCategory: Array.from(expCatMap.entries())
      .map(([category, amount]) => ({
        category,
        amount: round2(amount),
        pct: operatingExpenses > 0 ? round2((amount / operatingExpenses) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount),
    expenseAnomalies,
    leakageFindings,
    totalConfirmedLeakage,
  };
}

export function generatePricingRecommendations(params: {
  products: CalcProductInput[];
  sales: CalcSaleInput[];
  policy: PricingPolicy;
  periodStart: Date;
  periodEnd: Date;
}): PricingRecommendation[] {
  const prodSales = new Map<string, { units: number; disc: number; netRev: number }>();

  for (const sale of params.sales) {
    const sDate = normalizeDateValue(sale.soldAt);
    if (sDate.getTime() < params.periodStart.getTime() || sDate.getTime() > params.periodEnd.getTime()) continue;
    const status = (sale.status || 'completed').toLowerCase();
    if (status === 'voided' || status === 'cancelled') continue;

    for (const item of sale.items || []) {
      const cur = prodSales.get(item.productId) || { units: 0, disc: 0, netRev: 0 };
      const qty = Math.max(0, Number(item.quantity) || 0);
      const pre = qty * Math.max(0, Number(item.unitPrice) || 0);
      const net = typeof item.lineTotal === 'number' ? item.lineTotal : pre;
      cur.units += qty;
      cur.disc += Math.max(0, pre - net);
      cur.netRev += net;
      prodSales.set(item.productId, cur);
    }
  }

  const targetMarginFrac = Math.min(0.95, Math.max(0, params.policy.minGrossMarginPct / 100));

  return params.products
    .filter((p) => p.isActive !== false)
    .map((p) => {
      const stats = prodSales.get(p.id) || { units: 0, disc: 0, netRev: 0 };
      const hasCost = isValidCost(p.costPrice);
      const price = Math.max(0, Number(p.sellingPrice) || 0);
      const cost = hasCost ? Number(p.costPrice) : null;
      const contrib = cost !== null ? round2(price - cost) : null;
      const marginPct = cost !== null && price > 0 ? round2(((price - cost) / price) * 100) : null;
      const minSafePrice = cost !== null ? round2(cost / (1 - targetMarginFrac)) : null;

      let actionType: PricingActionType = 'keep_price';
      let actionLabel = 'Keep Current Price';
      let suggestedPrice: number | null = price;
      let suggestedDiscountPct: number | null = null;
      let evidence = `Sold ${stats.units} unit(s) in period; current stock: ${p.quantity}.`;
      let risksAndAssumptions = 'Assumes unit cost remains unchanged and does not include unrecorded shipping/packaging fees.';

      if (cost === null) {
        actionType = 'investigate_costs';
        actionLabel = 'Investigate Costs First';
        suggestedPrice = null;
        evidence = `Unit cost is missing or zero (${p.costPrice || 0}).`;
        risksAndAssumptions = 'Cannot compute a safe price floor until unit cost is recorded.';
      } else if (contrib !== null && (contrib < params.policy.minContributionPerSale || (marginPct !== null && marginPct < params.policy.minGrossMarginPct))) {
        actionType = 'increase_price';
        actionLabel = 'Increase Price to Meet Policy';
        suggestedPrice = minSafePrice;
        evidence = `Current margin (${marginPct}%) is below policy minimum (${params.policy.minGrossMarginPct}%).`;
        risksAndAssumptions = 'Higher prices may reduce unit demand; test incrementally and monitor conversion.';
      } else if (stats.disc > 0 && marginPct !== null && marginPct < params.policy.minGrossMarginPct + 5) {
        actionType = 'stop_discounting';
        actionLabel = 'Stop Unnecessary Discounts';
        suggestedPrice = price;
        evidence = `${round2(stats.disc)} given in discounts while margin is only ${marginPct}%.`;
        risksAndAssumptions = 'Removing discounts protects margin but may require value bundling for price-sensitive buyers.';
      } else if (params.policy.allowClearancePricing && p.quantity >= 15 && stats.units <= 1 && marginPct !== null && marginPct >= params.policy.minGrossMarginPct + 10) {
        const safeDisc = Math.min(params.policy.maxDiscountPct, Math.max(5, Math.floor((marginPct - params.policy.minGrossMarginPct) / 2)));
        actionType = 'clear_excess';
        actionLabel = `Clear Excess Stock (-${safeDisc}%)`;
        suggestedDiscountPct = safeDisc;
        suggestedPrice = round2(price * (1 - safeDisc / 100));
        evidence = `High stock (${p.quantity} units) with slow movement (${stats.units} sold).`;
        risksAndAssumptions = 'Clearance discount is capped to preserve at least your configured minimum gross margin.';
      } else if (marginPct !== null && marginPct >= 35 && stats.units >= 2 && p.quantity >= 5) {
        const testDisc = Math.min(params.policy.maxDiscountPct, 5);
        actionType = 'test_discount';
        actionLabel = `Optional Promo Test (-${testDisc}%)`;
        suggestedDiscountPct = testDisc;
        suggestedPrice = round2(price * (1 - testDisc / 100));
        evidence = `Healthy margin (${marginPct}%) and ${p.quantity} units in stock can support a small volume test.`;
        risksAndAssumptions = 'Test discount only if expected unit volume lifts total contribution.';
      }

      const estContrib =
        cost !== null && suggestedPrice !== null ? round2(suggestedPrice - cost) : null;

      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku || '',
        currentStock: p.quantity,
        currentSellingPrice: price,
        recordedUnitCost: cost,
        currentContributionPerUnit: contrib,
        currentGrossMarginPct: marginPct,
        actionType,
        actionLabel,
        suggestedPrice,
        suggestedDiscountPct,
        estimatedContributionAtProposed: estContrib,
        minimumSafePrice: minSafePrice,
        floorNote:
          minSafePrice !== null
            ? 'Minimum based only on recorded unit cost (not a full break-even if shipping/fees exist).'
            : 'Unit cost missing — floor unavailable.',
        evidence,
        risksAndAssumptions,
        unitsSoldInPeriod: stats.units,
        discountGivenInPeriod: round2(stats.disc),
      };
    });
}

export function simulateDiscountScenario(input: DiscountSimulationInput): DiscountSimulationResult {
  const currentPrice = Math.max(0, Number(input.currentPrice) || 0);
  const totalUnitCost = Math.max(0, Number(input.unitCost) || 0) + Math.max(0, Number(input.additionalCostPerUnit) || 0);
  const discPct = Math.min(100, Math.max(0, Number(input.proposedDiscountPct) || 0));
  const units = Math.max(0, Number(input.expectedUnitsSold) || 0);

  const discountedPrice = round2(currentPrice * (1 - discPct / 100));
  const currentContributionPerUnit = round2(currentPrice - totalUnitCost);
  const proposedContributionPerUnit = round2(discountedPrice - totalUnitCost);

  const currentMarginPct = currentPrice > 0 ? round2((currentContributionPerUnit / currentPrice) * 100) : 0;
  const proposedMarginPct = discountedPrice > 0 ? round2((proposedContributionPerUnit / discountedPrice) * 100) : 0;

  const currentTotalRevenue = round2(currentPrice * units);
  const proposedTotalRevenue = round2(discountedPrice * units);
  const currentTotalContribution = round2(currentContributionPerUnit * units);
  const proposedTotalContribution = round2(proposedContributionPerUnit * units);

  const extraUnitsRequiredToBreakEven =
    proposedContributionPerUnit > 0 && currentTotalContribution > 0
      ? Math.max(0, Math.ceil(currentTotalContribution / proposedContributionPerUnit) - units)
      : null;

  const minMarginFrac = Math.min(0.95, Math.max(0, (Number(input.minGrossMarginPct) || 0) / 100));
  const minAllowedPrice = totalUnitCost / (1 - minMarginFrac);
  const maxDiscountAllowedByPolicyPct =
    currentPrice > 0 ? round2(Math.max(0, ((currentPrice - minAllowedPrice) / currentPrice) * 100)) : 0;

  return {
    discountedPrice,
    currentContributionPerUnit,
    proposedContributionPerUnit,
    currentMarginPct,
    proposedMarginPct,
    currentTotalRevenue,
    proposedTotalRevenue,
    currentTotalContribution,
    proposedTotalContribution,
    extraUnitsRequiredToBreakEven,
    maxDiscountAllowedByPolicyPct,
    exceedsMarginPolicy: proposedMarginPct < (Number(input.minGrossMarginPct) || 0),
  };
}
