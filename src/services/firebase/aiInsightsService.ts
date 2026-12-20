import { httpsCallable } from 'firebase/functions';
import { collection, getDocs, query, Timestamp, where } from 'firebase/firestore';
import { db, functions, isFirebaseConfigured } from './config';
import {
  DateFilterPreset,
  GeminiExecutiveSummary,
  Phase1DeterministicMetrics,
  Phase1InsightsResponse,
} from '@/types/aiInsights';
import { formatCurrency } from '@/utils/formatters';
import {
  calculatePhase1Insights,
  CalcReturnInput,
  CalcSaleInput,
  resolveDatePeriods,
} from '@/utils/aiCalculations';
import { mockStore } from '../mock/mockStore';

export interface FetchPhase1InsightsParams {
  businessId: string;
  currency: string;
  timezone: string;
  preset: DateFilterPreset;
  customStart?: string;
  customEnd?: string;
  forceRefresh?: boolean;
}

function buildDeterministicExecutiveSummary(
  metrics: Phase1DeterministicMetrics
): GeminiExecutiveSummary {
  const ccy = metrics.currency || 'PKR';
  const netSalesStr = formatCurrency(metrics.netSalesRevenue, ccy);
  const profitStr =
    metrics.knownGrossProfit !== null
      ? formatCurrency(metrics.knownGrossProfit, ccy)
      : 'unavailable (missing unit cost)';
  const marginStr =
    metrics.grossProfitMarginPct !== null ? `${metrics.grossProfitMarginPct}%` : 'N/A';

  const comp = metrics.periodComparison;
  const salesDeltaStr =
    comp.netSalesChangePct !== null
      ? `${comp.netSalesChangeAbs >= 0 ? '+' : ''}${comp.netSalesChangePct}% vs previous period`
      : `${comp.netSalesChangeAbs >= 0 ? '+' : ''}${formatCurrency(comp.netSalesChangeAbs, ccy)} vs previous period`;

  const performance_summary = `During ${metrics.analyzedPeriod.label}, the business recorded ${metrics.eligibleOrdersCount} eligible order(s) with ${metrics.unitsSold} net unit(s) sold, generating ${netSalesStr} in net sales (${salesDeltaStr}). Known gross profit is ${profitStr} (margin: ${marginStr}, cost coverage: ${metrics.costCoveragePct}%).`;

  const what_is_working: string[] = [];
  if (metrics.bestSellersByQuantity.length > 0) {
    const top = metrics.bestSellersByQuantity[0];
    what_is_working.push(
      `Top seller by volume: "${top.productName}" with ${top.quantitySold} unit(s) sold (${formatCurrency(top.netRevenue, ccy)} net sales).`
    );
  }
  if (metrics.mostProfitableProducts.length > 0) {
    const topP = metrics.mostProfitableProducts[0];
    what_is_working.push(
      `Highest profit contributor: "${topP.productName}" generating ${formatCurrency(topP.knownGrossProfit, ccy)} gross profit (${topP.grossMarginPct}% margin).`
    );
  }
  if (comp.netSalesChangeAbs > 0) {
    what_is_working.push(`Net sales increased by ${formatCurrency(comp.netSalesChangeAbs, ccy)} compared to ${metrics.comparisonPeriod.label}.`);
  }
  if (what_is_working.length === 0) {
    what_is_working.push(`Recorded ${metrics.eligibleOrdersCount} completed order(s) totaling ${netSalesStr}.`);
  }

  const areas_of_concern: string[] = [];
  if (metrics.lowOrNegativeProfitProducts.length > 0) {
    const low = metrics.lowOrNegativeProfitProducts[0];
    areas_of_concern.push(
      `"${low.productName}" has ${ (low.knownGrossProfit || 0) < 0 ? 'negative' : 'low' } gross profit (${formatCurrency(low.knownGrossProfit, ccy)}, ${low.grossMarginPct}% margin).`
    );
  }
  if (metrics.discountImpact.totalDiscountAmount > 0) {
    areas_of_concern.push(
      `Discounts reduced revenue by ${formatCurrency(metrics.discountImpact.totalDiscountAmount, ccy)} across ${metrics.discountImpact.discountedOrdersCount} order(s).`
    );
  }
  if (metrics.hasPartialCostData) {
    areas_of_concern.push(
      `${metrics.incompleteCostLineCount} sale line(s) (${formatCurrency(metrics.incompleteCostRevenue, ccy)}) lacked valid unit cost and were excluded from profit.`
    );
  }
  if (comp.netSalesChangeAbs < 0) {
    areas_of_concern.push(
      `Net sales declined by ${formatCurrency(Math.abs(comp.netSalesChangeAbs), ccy)} compared to the prior period.`
    );
  }
  if (areas_of_concern.length === 0) {
    areas_of_concern.push('No critical margin or cost-coverage issues detected in this period.');
  }

  const recommendations: GeminiExecutiveSummary['recommendations'] = [];
  if (metrics.lowOrNegativeProfitProducts.length > 0) {
    const low = metrics.lowOrNegativeProfitProducts[0];
    recommendations.push({
      title: `Review Pricing for ${low.productName}`,
      priority: 'high',
      rationale: `Current gross profit is ${formatCurrency(low.knownGrossProfit, ccy)} (${low.grossMarginPct}% margin).`,
      suggested_action: 'Stop discounting this SKU and verify unit cost vs selling price in Pricing & Discounts.',
    });
  }
  if (metrics.mostProfitableProducts.length > 0) {
    const topP = metrics.mostProfitableProducts[0];
    recommendations.push({
      title: `Scale Top Margin Item: ${topP.productName}`,
      priority: 'medium',
      rationale: `Generated ${formatCurrency(topP.knownGrossProfit, ccy)} at ${topP.grossMarginPct}% margin.`,
      suggested_action: 'Ensure adequate stock levels in Stock Forecast and prioritize it at checkout.',
    });
  }
  if (metrics.hasPartialCostData) {
    recommendations.push({
      title: 'Complete Missing Product Unit Costs',
      priority: 'high',
      rationale: `Only ${metrics.costCoveragePct}% of revenue has recorded unit cost.`,
      suggested_action: 'Update missing cost prices in the Products catalog for accurate margin reporting.',
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      title: 'Monitor Period Trends & Discounts',
      priority: 'low',
      rationale: 'Margins and cost coverage are healthy in the current window.',
      suggested_action: 'Use the Discount Impact Simulator before launching new promotions.',
    });
  }

  return {
    performance_summary,
    what_is_working,
    areas_of_concern,
    recommendations,
    data_limitations: metrics.dataLimitations,
  };
}

export const aiInsightsService = {
  async generatePhase1Insights(params: FetchPhase1InsightsParams): Promise<Phase1InsightsResponse> {
    if (!isFirebaseConfigured) {
      const sales = mockStore.getSales(params.businessId) as unknown as CalcSaleInput[];
      const returns = mockStore.getReturns(params.businessId) as unknown as CalcReturnInput[];
      const metrics = calculatePhase1Insights({
        businessId: params.businessId,
        currency: params.currency,
        timezone: params.timezone,
        preset: params.preset,
        customStart: params.customStart,
        customEnd: params.customEnd,
        sales,
        returns,
      });

      const nowIso = new Date().toISOString();
      const hasSales = metrics.eligibleOrdersCount > 0;
      return {
        metrics,
        aiSummary: hasSales ? buildDeterministicExecutiveSummary(metrics) : null,
        aiStatus: hasSales ? 'success' : 'skipped_empty',
        aiSource: hasSales ? 'deterministic' : undefined,
        aiMessage: hasSales
          ? undefined
          : 'No eligible sales recorded in the selected period.',
        generatedAt: nowIso,
        dataAsOf: nowIso,
        cached: false,
      };
    }

    // 1. Call authenticated Firebase Cloud Function
    try {
      const callable = httpsCallable<
        {
          businessId: string;
          preset: DateFilterPreset;
          customStart?: string;
          customEnd?: string;
          forceRefresh?: boolean;
        },
        Phase1InsightsResponse
      >(functions, 'generateBusinessInsights');

      const result = await callable({
        businessId: params.businessId,
        preset: params.preset,
        customStart: params.customStart,
        customEnd: params.customEnd,
        forceRefresh: params.forceRefresh,
      });

      return result.data;
    } catch (err: any) {
      const code = String(err?.code || '');
      // Never swallow auth, permission, validation, or rate-limit errors
      if (
        code.includes('unauthenticated') ||
        code.includes('permission-denied') ||
        code.includes('invalid-argument') ||
        code.includes('resource-exhausted')
      ) {
        throw new Error(err?.message || 'Access denied or invalid request.');
      }

      // If Cloud Function is not deployed yet / unreachable, fall back to deterministic Firestore calculation
      const resolved = resolveDatePeriods(
        params.preset,
        params.timezone,
        params.customStart,
        params.customEnd
      );
      const qStart = Timestamp.fromDate(resolved.previous.start);
      const qEnd = Timestamp.fromDate(resolved.current.end);

      const [salesSnap, returnsSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'businesses', params.businessId, 'sales'),
            where('soldAt', '>=', qStart),
            where('soldAt', '<=', qEnd)
          )
        ),
        getDocs(
          query(
            collection(db, 'businesses', params.businessId, 'returns'),
            where('returnedAt', '>=', qStart),
            where('returnedAt', '<=', qEnd)
          )
        ),
      ]);

      const sales: CalcSaleInput[] = await Promise.all(
        salesSnap.docs.map(async (sDoc) => {
          const sData = sDoc.data();
          const itemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'sales', sDoc.id, 'items')
          );
          const items = itemsSnap.docs.map((iDoc) => iDoc.data() as any);
          return {
            id: sDoc.id,
            saleNumber: sData.saleNumber,
            status: sData.status,
            subtotal: sData.subtotal,
            discount: sData.discount,
            tax: sData.tax,
            total: sData.total,
            soldAt: sData.soldAt,
            items,
          };
        })
      );

      const returns: CalcReturnInput[] = await Promise.all(
        returnsSnap.docs.map(async (rDoc) => {
          const rData = rDoc.data();
          const rItemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'returns', rDoc.id, 'items')
          );
          const items = rItemsSnap.docs.map((iDoc) => iDoc.data() as any);
          return {
            id: rDoc.id,
            saleId: rData.saleId,
            status: rData.status,
            refundAmount: rData.refundAmount,
            returnedAt: rData.returnedAt,
            items,
          };
        })
      );

      const metrics = calculatePhase1Insights({
        businessId: params.businessId,
        currency: params.currency,
        timezone: params.timezone,
        preset: params.preset,
        customStart: params.customStart,
        customEnd: params.customEnd,
        sales,
        returns,
      });

      const nowIso = new Date().toISOString();
      const hasSales = metrics.eligibleOrdersCount > 0;
      return {
        metrics,
        aiSummary: hasSales ? buildDeterministicExecutiveSummary(metrics) : null,
        aiStatus: hasSales ? 'success' : 'skipped_empty',
        aiSource: hasSales ? 'deterministic' : undefined,
        aiMessage: hasSales
          ? undefined
          : 'No eligible sales recorded in the selected period.',
        generatedAt: nowIso,
        dataAsOf: nowIso,
        cached: false,
      };
    }
  },
};
