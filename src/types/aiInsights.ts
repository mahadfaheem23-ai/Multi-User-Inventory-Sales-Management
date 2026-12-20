export type DateFilterPreset =
  | 'today'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'custom';

export interface DateRangeSelection {
  preset: DateFilterPreset;
  customStart?: string; // YYYY-MM-DD
  customEnd?: string;   // YYYY-MM-DD
}

export interface PeriodWindow {
  startIso: string;
  endIso: string;
  label: string;
  timezone: string;
}

export interface ProductPerformanceMetric {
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
  knownCogs: number | null;
  knownGrossProfit: number | null;
  grossMarginPct: number | null;
  missingCostLineCount: number;
  missingCostRevenue: number;
  hasIncompleteCost: boolean;
  costCoveragePct: number;
  explanation: string;
  suggestedAction: string;
}

export interface DiscountImpactSummary {
  totalDiscountAmount: number;
  revenueBeforeDiscount: number;
  revenueAfterDiscount: number;
  coveredRevenueBeforeDiscount: number;
  coveredRevenueAfterDiscount: number;
  coveredCogs: number;
  counterfactualGrossProfit: number | null;
  actualGrossProfit: number | null;
  grossProfitReduction: number | null;
  discountedOrdersCount: number;
  discountCoveragePct: number;
  assumptions: string[];
}

export interface PeriodComparisonMetrics {
  currentPeriod: PeriodWindow;
  previousPeriod: PeriodWindow;
  currentNetSales: number;
  previousNetSales: number;
  netSalesChangeAbs: number;
  netSalesChangePct: number | null;
  currentGrossProfit: number | null;
  previousGrossProfit: number | null;
  grossProfitChangeAbs: number | null;
  grossProfitChangePct: number | null;
  currentUnitsSold: number;
  previousUnitsSold: number;
  unitsSoldChangeAbs: number;
  unitsSoldChangePct: number | null;
}

export interface Phase1DeterministicMetrics {
  businessId: string;
  currency: string;
  timezone: string;
  analyzedPeriod: PeriodWindow;
  comparisonPeriod: PeriodWindow;
  eligibleOrdersCount: number;
  excludedOrdersCount: number;
  netSalesRevenue: number;
  knownGrossProfit: number | null;
  grossProfitMarginPct: number | null;
  unitsSold: number;
  totalKnownCogs: number;
  costCoveredRevenue: number;
  incompleteCostRevenue: number;
  incompleteCostLineCount: number;
  costCoveragePct: number;
  hasPartialCostData: boolean;
  bestSellersByQuantity: ProductPerformanceMetric[];
  bestSellersByRevenue: ProductPerformanceMetric[];
  mostProfitableProducts: ProductPerformanceMetric[];
  lowOrNegativeProfitProducts: ProductPerformanceMetric[];
  discountImpact: DiscountImpactSummary;
  periodComparison: PeriodComparisonMetrics;
  dataLimitations: string[];
}

export interface GeminiExecutiveSummary {
  performance_summary: string;
  what_is_working: string[];
  areas_of_concern: string[];
  recommendations: {
    title: string;
    priority: 'high' | 'medium' | 'low';
    rationale: string;
    suggested_action: string;
  }[];
  data_limitations: string[];
}

export interface Phase1InsightsResponse {
  metrics: Phase1DeterministicMetrics;
  aiSummary: GeminiExecutiveSummary | null;
  aiStatus: 'success' | 'unavailable' | 'skipped_empty';
  aiSource?: 'gemini' | 'deterministic';
  aiMessage?: string;
  modelId?: string;
  generatedAt: string;
  dataAsOf: string;
  cached?: boolean;
}
