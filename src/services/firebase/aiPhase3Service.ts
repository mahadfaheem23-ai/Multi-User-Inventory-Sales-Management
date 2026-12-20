import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions, isFirebaseConfigured } from './config';
import { DateFilterPreset } from '@/types/aiInsights';
import {
  AskAIChatMessage,
  ProductIntelligenceItem,
  ReturnsIntelligenceSummary,
  SalesStrategyReport,
  StockForecastItem,
} from '@/types/aiPhase3';
import {
  calculatePhase1Insights,
  CalcReturnInput,
  CalcSaleInput,
  resolveDatePeriods,
} from '@/utils/aiCalculations';
import {
  calculateProfitAndLossAndLeakage,
  CalcExpenseInput,
  CalcMovementInput,
  CalcProductInput,
  simulateDiscountScenario,
} from '@/utils/aiPhase2Calculations';
import {
  computeProductPerformanceIntelligence,
  computeSalesStrategyReport,
  computeStockForecast,
} from '@/utils/aiPhase3Calculations';
import { mockStore } from '../mock/mockStore';
import { formatCurrency } from '@/utils/formatters';

const CHAT_STORAGE_PREFIX = 'stockwise_ai_chat_';

async function loadBusinessDataset(
  businessId: string,
  startDate: Date,
  endDate: Date
): Promise<{
  products: CalcProductInput[];
  sales: (CalcSaleInput & { customerId?: string; customerName?: string; amountPaid?: number; balanceDue?: number; paymentMethod?: string; createdBy?: string; createdByName?: string })[];
  returns: CalcReturnInput[];
  expenses: CalcExpenseInput[];
  movements: CalcMovementInput[];
  categories: { id: string; name: string }[];
}> {
  if (!isFirebaseConfigured) {
    return {
      products: mockStore.getProducts(businessId) as unknown as CalcProductInput[],
      sales: mockStore.getSales(businessId) as unknown as any[],
      returns: mockStore.getReturns(businessId) as unknown as CalcReturnInput[],
      expenses: mockStore.getExpenses(businessId) as unknown as CalcExpenseInput[],
      movements: mockStore.getStockMovements(businessId) as unknown as CalcMovementInput[],
      categories: mockStore.getCategories(businessId),
    };
  }

  const qStart = Timestamp.fromDate(startDate);
  const qEnd = Timestamp.fromDate(endDate);

  const [prodsSnap, salesSnap, returnsSnap, expSnap, movSnap, catsSnap] = await Promise.all([
    getDocs(collection(db, 'businesses', businessId, 'products')),
    getDocs(
      query(
        collection(db, 'businesses', businessId, 'sales'),
        where('soldAt', '>=', qStart),
        where('soldAt', '<=', qEnd)
      )
    ),
    getDocs(
      query(
        collection(db, 'businesses', businessId, 'returns'),
        where('returnedAt', '>=', qStart),
        where('returnedAt', '<=', qEnd)
      )
    ),
    getDocs(
      query(
        collection(db, 'businesses', businessId, 'expenses'),
        where('expenseDate', '>=', qStart),
        where('expenseDate', '<=', qEnd)
      )
    ),
    getDocs(
      query(
        collection(db, 'businesses', businessId, 'stockMovements'),
        where('createdAt', '>=', qStart),
        where('createdAt', '<=', qEnd)
      )
    ),
    getDocs(collection(db, 'businesses', businessId, 'categories')),
  ]);

  const sales = await Promise.all(
    salesSnap.docs.map(async (sDoc) => {
      const itemsSnap = await getDocs(
        collection(db, 'businesses', businessId, 'sales', sDoc.id, 'items')
      );
      return {
        id: sDoc.id,
        ...sDoc.data(),
        items: itemsSnap.docs.map((i) => i.data()),
      } as any;
    })
  );

  const returns = await Promise.all(
    returnsSnap.docs.map(async (rDoc) => {
      const itemsSnap = await getDocs(
        collection(db, 'businesses', businessId, 'returns', rDoc.id, 'items')
      );
      return {
        id: rDoc.id,
        ...rDoc.data(),
        items: itemsSnap.docs.map((i) => i.data()),
      } as CalcReturnInput;
    })
  );

  return {
    products: prodsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcProductInput)),
    sales,
    returns,
    expenses: expSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcExpenseInput)),
    movements: movSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcMovementInput)),
    categories: catsSnap.docs.map((d) => ({ id: d.id, name: String(d.data().name || 'General') })),
  };
}

export const aiPhase3Service = {
  async getProductPerformance(params: {
    businessId: string;
    timezone: string;
    preset: DateFilterPreset;
    customStart?: string;
    customEnd?: string;
  }): Promise<{
    items: ProductIntelligenceItem[];
    returnsSummary: ReturnsIntelligenceSummary;
    periodLabel: string;
  }> {
    const resolved = resolveDatePeriods(
      params.preset,
      params.timezone,
      params.customStart,
      params.customEnd
    );
    const ds = await loadBusinessDataset(
      params.businessId,
      resolved.previous.start,
      resolved.current.end
    );
    const result = computeProductPerformanceIntelligence({
      products: ds.products,
      sales: ds.sales,
      returns: ds.returns,
      categories: ds.categories,
      periodStart: resolved.current.start,
      periodEnd: resolved.current.end,
      prevStart: resolved.previous.start,
      prevEnd: resolved.previous.end,
    });
    return { ...result, periodLabel: resolved.current.window.label };
  },

  async getStockForecast(params: {
    businessId: string;
    timezone: string;
    leadTimeDays: number;
    safetyStockUnits: number;
  }): Promise<StockForecastItem[]> {
    const resolved = resolveDatePeriods('last_30_days', params.timezone);
    const ds = await loadBusinessDataset(
      params.businessId,
      resolved.current.start,
      resolved.current.end
    );
    return computeStockForecast({
      products: ds.products,
      sales: ds.sales,
      leadTimeDays: params.leadTimeDays,
      safetyStockUnits: params.safetyStockUnits,
    });
  },

  async getSalesStrategy(params: {
    businessId: string;
    timezone: string;
    preset: DateFilterPreset;
  }): Promise<{ report: SalesStrategyReport; periodLabel: string }> {
    const resolved = resolveDatePeriods(params.preset, params.timezone);
    const ds = await loadBusinessDataset(
      params.businessId,
      resolved.previous.start,
      resolved.current.end
    );
    const report = computeSalesStrategyReport({
      products: ds.products,
      sales: ds.sales,
      returns: ds.returns,
      periodStart: resolved.current.start,
      periodEnd: resolved.current.end,
      prevStart: resolved.previous.start,
      prevEnd: resolved.previous.end,
    });
    return { report, periodLabel: resolved.current.window.label };
  },

  async getChatHistory(businessId: string, userId: string): Promise<AskAIChatMessage[]> {
    if (!isFirebaseConfigured) {
      try {
        const raw = localStorage.getItem(`${CHAT_STORAGE_PREFIX}${businessId}_${userId}`);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }
    const q = query(
      collection(db, 'businesses', businessId, 'aiChatHistory', userId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as AskAIChatMessage));
  },

  async askBusinessAnalyst(params: {
    businessId: string;
    userId: string;
    currency: string;
    timezone: string;
    question: string;
    preset?: DateFilterPreset;
  }): Promise<AskAIChatMessage> {
    const preset = params.preset || 'last_30_days';
    const qLower = params.question.toLowerCase();
    const resolved = resolveDatePeriods(preset, params.timezone);
    const ds = await loadBusinessDataset(
      params.businessId,
      resolved.previous.start,
      resolved.current.end
    );

    // Execute approved read-only analysis tools deterministically
    const toolsUsed: string[] = [];
    const supportingMetrics: string[] = [];
    const limitations: string[] = [];
    const suggestedLinks: { label: string; to: string }[] = [];

    const phase1 = calculatePhase1Insights({
      businessId: params.businessId,
      currency: params.currency,
      timezone: params.timezone,
      preset,
      sales: ds.sales,
      returns: ds.returns,
    });
    const pnl = calculateProfitAndLossAndLeakage({
      businessId: params.businessId,
      currency: params.currency,
      timezone: params.timezone,
      preset,
      sales: ds.sales,
      returns: ds.returns,
      expenses: ds.expenses,
      products: ds.products,
      movements: ds.movements,
      categories: ds.categories,
    });
    const prodIntel = computeProductPerformanceIntelligence({
      products: ds.products,
      sales: ds.sales,
      returns: ds.returns,
      categories: ds.categories,
      periodStart: resolved.current.start,
      periodEnd: resolved.current.end,
      prevStart: resolved.previous.start,
      prevEnd: resolved.previous.end,
    });
    const forecast = computeStockForecast({
      products: ds.products,
      sales: ds.sales,
      leadTimeDays: 7,
      safetyStockUnits: 5,
    });

    const ccy = params.currency || 'PKR';
    let answerParts: string[] = [];

    if (qLower.includes('return') || qLower.includes('refund')) {
      toolsUsed.push('getReturnAnalysis');
      supportingMetrics.push(`Total Returns: ${prodIntel.returnsSummary.totalReturnsCount} (${formatCurrency(prodIntel.returnsSummary.totalRefundAmount, ccy)})`);
      supportingMetrics.push(`Overall Return Rate: ${prodIntel.returnsSummary.overallReturnRatePct}%`);
      const topRet = [...prodIntel.items].sort((a, b) => b.returnRatePct - a.returnRatePct)[0];
      answerParts.push(
        prodIntel.returnsSummary.totalReturnsCount === 0
          ? `No returns were recorded during ${resolved.current.window.label}.`
          : `You recorded ${prodIntel.returnsSummary.totalReturnsCount} return(s) totaling ${formatCurrency(prodIntel.returnsSummary.totalRefundAmount, ccy)} (${prodIntel.returnsSummary.overallReturnRatePct}% overall return rate).${topRet && topRet.returnsCount > 0 ? ` Highest return product: ${topRet.productName} (${topRet.returnRatePct}% return rate, ${topRet.returnsCount} returned).` : ''}`
      );
      suggestedLinks.push({ label: 'Product Performance', to: '/product-performance' });
    } else if (qLower.includes('expense') || qLower.includes('cost')) {
      toolsUsed.push('getExpenseAnalysis', 'getProfitAndLoss');
      supportingMetrics.push(`Operating Expenses: ${formatCurrency(pnl.operatingExpenses, ccy)}`);
      supportingMetrics.push(`Estimated Net Profit: ${pnl.estimatedNetOperatingProfit !== null ? formatCurrency(pnl.estimatedNetOperatingProfit, ccy) : 'Unavailable'}`);
      const topExp = pnl.expensesByCategory[0];
      answerParts.push(
        pnl.operatingExpenses === 0
          ? `No operating expenses were recorded in ${resolved.current.window.label}.`
          : `Total recorded operating expenses are ${formatCurrency(pnl.operatingExpenses, ccy)}.${topExp ? ` Highest category: ${topExp.category} (${formatCurrency(topExp.amount, ccy)}, ${topExp.pct}% of expenses).` : ''}`
      );
      suggestedLinks.push({ label: 'Profit & Loss Analysis', to: '/profit-loss' });
    } else if (qLower.includes('run out') || qLower.includes('reorder') || qLower.includes('stock')) {
      toolsUsed.push('getInventoryStatus');
      const atRisk = forecast.filter((f) => f.status === 'stockout_risk' || f.status === 'reorder_soon');
      supportingMetrics.push(`Products at Stockout/Reorder Risk: ${atRisk.length}`);
      answerParts.push(
        atRisk.length === 0
          ? `All active products appear above their reorder points based on the past 30 days of sales (7-day lead time, 5-unit safety stock).`
          : `${atRisk.length} product(s) need attention: ${atRisk.slice(0, 3).map((a) => `${a.productName} (Stock: ${a.currentStock}, Est. ${a.estimatedDaysUntilStockout ?? '?'} days left, Suggest Reorder: ${a.suggestedReorderQty})`).join('; ')}.`
      );
      suggestedLinks.push({ label: 'Stock Forecast', to: '/stock-forecast' });
    } else if (qLower.includes('discount') || qLower.includes('10%')) {
      toolsUsed.push('getSalesSummary', 'simulateDiscount');
      supportingMetrics.push(`Total Discounts Given: ${formatCurrency(phase1.discountImpact.totalDiscountAmount, ccy)}`);
      supportingMetrics.push(`Calculated Profit Reduction: ${phase1.discountImpact.grossProfitReduction !== null ? formatCurrency(phase1.discountImpact.grossProfitReduction, ccy) : 'Unavailable'}`);
      const sampleProd = ds.products.find((p) => p.isActive !== false && p.costPrice > 0);
      if (qLower.includes('10%') && sampleProd) {
        const sim = simulateDiscountScenario({
          currentPrice: sampleProd.sellingPrice,
          unitCost: sampleProd.costPrice,
          additionalCostPerUnit: 0,
          proposedDiscountPct: 10,
          expectedUnitsSold: 10,
          minGrossMarginPct: 15,
        });
        answerParts.push(
          `Discounts reduced revenue by ${formatCurrency(phase1.discountImpact.totalDiscountAmount, ccy)} in ${resolved.current.window.label}. As a sample 10% simulation on "${sampleProd.name}": price drops from ${formatCurrency(sampleProd.sellingPrice, ccy)} to ${formatCurrency(sim.discountedPrice, ccy)}, yielding ${sim.proposedMarginPct}% margin and requiring +${sim.extraUnitsRequiredToBreakEven ?? 'N/A'} extra units per 10 sold to match original contribution.`
        );
      } else {
        answerParts.push(
          `Discounts reduced revenue by ${formatCurrency(phase1.discountImpact.totalDiscountAmount, ccy)} across ${phase1.discountImpact.discountedOrdersCount} order(s) during ${resolved.current.window.label}.`
        );
      }
      suggestedLinks.push({ label: 'Pricing & Discounts Simulator', to: '/pricing-discounts' });
    } else if (qLower.includes('compare') || qLower.includes('previous') || qLower.includes('last month') || qLower.includes('lower')) {
      toolsUsed.push('comparePeriods', 'getProfitAndLoss');
      supportingMetrics.push(`Current Net Sales: ${formatCurrency(phase1.periodComparison.currentNetSales, ccy)}`);
      supportingMetrics.push(`Previous Net Sales: ${formatCurrency(phase1.periodComparison.previousNetSales, ccy)}`);
      supportingMetrics.push(`Known Gross Profit: ${phase1.knownGrossProfit !== null ? formatCurrency(phase1.knownGrossProfit, ccy) : 'Unavailable'}`);
      answerParts.push(
        `Comparing ${phase1.analyzedPeriod.label} vs ${phase1.comparisonPeriod.label}: Net Sales changed by ${formatCurrency(phase1.periodComparison.netSalesChangeAbs, ccy)}${phase1.periodComparison.netSalesChangePct !== null ? ` (${phase1.periodComparison.netSalesChangePct}%)` : ''}. Known Gross Profit is ${phase1.knownGrossProfit !== null ? formatCurrency(phase1.knownGrossProfit, ccy) : 'unavailable'}${phase1.periodComparison.grossProfitChangeAbs !== null ? ` (change: ${formatCurrency(phase1.periodComparison.grossProfitChangeAbs, ccy)})` : ''}.`
      );
      suggestedLinks.push({ label: 'AI Insights', to: '/ai-insights' });
    } else {
      toolsUsed.push('getSalesSummary', 'getProductPerformance', 'getProfitAndLoss');
      const topProf = phase1.mostProfitableProducts[0];
      supportingMetrics.push(`Net Sales: ${formatCurrency(phase1.netSalesRevenue, ccy)}`);
      supportingMetrics.push(`Known Gross Profit: ${phase1.knownGrossProfit !== null ? formatCurrency(phase1.knownGrossProfit, ccy) : 'Unavailable'}`);
      supportingMetrics.push(`Estimated Net Profit: ${pnl.estimatedNetOperatingProfit !== null ? formatCurrency(pnl.estimatedNetOperatingProfit, ccy) : 'Unavailable'}`);
      answerParts.push(
        phase1.eligibleOrdersCount === 0
          ? `No completed sales were found for ${resolved.current.window.label}. Record sales via Speed POS to generate insights.`
          : `During ${resolved.current.window.label}, you recorded ${phase1.eligibleOrdersCount} order(s) with Net Sales of ${formatCurrency(phase1.netSalesRevenue, ccy)}, Known Gross Profit of ${phase1.knownGrossProfit !== null ? formatCurrency(phase1.knownGrossProfit, ccy) : 'unavailable'}, and Estimated Net Operating Profit of ${pnl.estimatedNetOperatingProfit !== null ? formatCurrency(pnl.estimatedNetOperatingProfit, ccy) : 'unavailable'}.${topProf ? ` Top profit contributor: ${topProf.productName} (${formatCurrency(topProf.knownGrossProfit, ccy)}).` : ''}`
      );
      suggestedLinks.push({ label: 'AI Insights', to: '/ai-insights' }, { label: 'Profit & Loss', to: '/profit-loss' });
    }

    if (phase1.dataLimitations.length > 0) {
      limitations.push(...phase1.dataLimitations);
    }

    // Optionally enrich with server-side Gemini conversational phrasing if Cloud Function is deployed
    let finalContent = answerParts.join(' ');
    if (isFirebaseConfigured) {
      try {
        const callable = httpsCallable<
          { businessId: string; question: string; verifiedSummary: Record<string, unknown> },
          { answer?: string }
        >(functions, 'askBusinessAnalyst');
        const aiRes = await callable({
          businessId: params.businessId,
          question: params.question,
          verifiedSummary: {
            period: resolved.current.window.label,
            currency: ccy,
            toolsUsed,
            supportingMetrics,
            deterministicAnswer: finalContent,
            limitations,
          },
        });
        if (aiRes.data?.answer) {
          finalContent = aiRes.data.answer;
        }
      } catch {
        // Keep deterministic verified answer if Cloud Function is not deployed yet
      }
    }

    const userMsg: AskAIChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: params.question,
      createdAt: new Date().toISOString(),
    };

    const assistantMsg: AskAIChatMessage = {
      id: `msg_a_${Date.now() + 1}`,
      role: 'assistant',
      content: finalContent,
      periodAnalyzed: resolved.current.window.label,
      supportingMetrics,
      limitations,
      toolsUsed,
      suggestedLinks,
      createdAt: new Date().toISOString(),
    };

    if (!isFirebaseConfigured) {
      const existing = await this.getChatHistory(params.businessId, params.userId);
      const updated = [...existing, userMsg, assistantMsg].slice(-50);
      localStorage.setItem(
        `${CHAT_STORAGE_PREFIX}${params.businessId}_${params.userId}`,
        JSON.stringify(updated)
      );
    } else {
      try {
        const colRef = collection(db, 'businesses', params.businessId, 'aiChatHistory', params.userId, 'messages');
        await addDoc(colRef, { ...userMsg, createdAt: serverTimestamp() });
        await addDoc(colRef, { ...assistantMsg, createdAt: serverTimestamp() });
      } catch {
        // Do not block chat response if history write fails
      }
    }

    return assistantMsg;
  },
};
