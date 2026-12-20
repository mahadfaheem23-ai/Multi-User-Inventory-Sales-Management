export type ProductCategoryBucket =
  | 'best_sellers'
  | 'most_profitable'
  | 'high_rev_low_profit'
  | 'loss_making'
  | 'slow_moving'
  | 'high_return'
  | 'potential_winners';

export interface ProductIntelligenceItem {
  productId: string;
  productName: string;
  sku: string;
  categoryName: string;
  unitsSold: number;
  grossSales: number;
  discounts: number;
  returnsCount: number;
  refundAmount: number;
  netSales: number;
  cogs: number | null;
  grossProfit: number | null;
  grossMarginPct: number | null;
  avgSellingPrice: number | null;
  returnRatePct: number;
  currentStock: number;
  estimatedDaysRemaining: number | null;
  prevUnitsSold: number;
  salesTrendPct: number | null;
  buckets: ProductCategoryBucket[];
  confidence: 'high' | 'medium' | 'low';
  sampleSizeNote: string;
  explanation: string;
  recommendedAction: string;
}

export interface ReturnReasonSummary {
  reason: string;
  count: number;
  refundAmount: number;
}

export interface ReturnsIntelligenceSummary {
  totalReturnsCount: number;
  totalRefundAmount: number;
  overallReturnRatePct: number;
  reasonsBreakdown: ReturnReasonSummary[];
  highReturnProducts: ProductIntelligenceItem[];
}

export interface StockForecastItem {
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  unitsSold30d: number;
  unitsSold7d: number;
  avgDailySales: number;
  recent7dDailySales: number;
  estimatedDaysUntilStockout: number | null;
  reorderPoint: number;
  suggestedReorderQty: number;
  recommendedReorderDate: string | null;
  status: 'stockout_risk' | 'reorder_soon' | 'healthy' | 'excess_slow_moving' | 'insufficient_history';
  confidence: 'high' | 'medium' | 'low';
  warning?: string;
}

export interface StrategyActionItem {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  objective: string;
  evidence: string;
  suggestedAction: string;
  risks: string;
  measurementPeriod: string;
  kpi: string;
}

export interface CustomerPatternSummary {
  totalNamedCustomers: number;
  repeatCustomersCount: number;
  repeatCustomerRatePct: number;
  avgOrderValue: number;
  topPairs: { productA: string; productB: string; coOccurrences: number }[];
  strongestDayOfWeek: string;
  weakestDayOfWeek: string;
}

export interface SalesStrategyReport {
  risingDemandProducts: { productId: string; name: string; currentUnits: number; prevUnits: number; growthPct: number | null }[];
  decliningDemandProducts: { productId: string; name: string; currentUnits: number; prevUnits: number; dropPct: number | null }[];
  customerPatterns: CustomerPatternSummary;
  actionPlan: StrategyActionItem[];
  hypothesisDisclaimer: string;
}

export interface AskAIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  periodAnalyzed?: string;
  supportingMetrics?: string[];
  limitations?: string[];
  toolsUsed?: string[];
  suggestedLinks?: { label: string; to: string }[];
  createdAt: string;
}
