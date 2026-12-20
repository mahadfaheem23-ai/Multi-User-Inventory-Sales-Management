import { DateFilterPreset, PeriodWindow } from './aiInsights';

export type LeakageSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface MoneyLeakageFinding {
  id: string;
  category:
    | 'below_cost_sale'
    | 'negative_contribution'
    | 'excessive_discount'
    | 'high_returns'
    | 'damaged_or_missing_stock'
    | 'unexplained_adjustment'
    | 'voided_sales'
    | 'unpaid_balances'
    | 'unusual_expense'
    | 'duplicate_expense'
    | 'slow_moving_stock'
    | 'missing_cost_records';
  title: string;
  severity: LeakageSeverity;
  kind: 'confirmed_loss' | 'potential_risk';
  estimatedImpact: number | null;
  dateRange: string;
  affectedEntities: { id: string; name: string; detail?: string }[];
  explanation: string;
  suggestedAction: string;
  confidence: 'high' | 'medium' | 'low';
  limitations?: string;
}

export interface PnLBreakdownRow {
  key: string;
  label: string;
  ordersCount: number;
  netSales: number;
  cogs: number | null;
  grossProfit: number | null;
  discounts: number;
  returns: number;
}

export interface ExpenseAnomaly {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  reason: string;
}

export interface ProfitAndLossReport {
  businessId: string;
  currency: string;
  timezone: string;
  analyzedPeriod: PeriodWindow;
  netSales: number;
  discountsTotal: number;
  returnsTotal: number;
  taxCollected: number;
  cogs: number;
  grossProfit: number | null;
  grossMarginPct: number | null;
  operatingExpenses: number;
  estimatedNetOperatingProfit: number | null;
  cashCollected: number;
  outstandingBalances: number;
  costCoveragePct: number;
  incompleteCostRevenue: number;
  isEstimatedNote: string;
  byDay: PnLBreakdownRow[];
  byWeek: PnLBreakdownRow[];
  byMonth: PnLBreakdownRow[];
  byProduct: PnLBreakdownRow[];
  byCategory: PnLBreakdownRow[];
  byPaymentMethod: PnLBreakdownRow[];
  byTeamMember: PnLBreakdownRow[];
  expensesByCategory: { category: string; amount: number; pct: number }[];
  expenseAnomalies: ExpenseAnomaly[];
  leakageFindings: MoneyLeakageFinding[];
  totalConfirmedLeakage: number;
  aiNarrative?: string | null;
}

export interface PricingPolicy {
  minGrossMarginPct: number;
  maxDiscountPct: number;
  minContributionPerSale: number;
  requireDiscountApproval: boolean;
  allowClearancePricing: boolean;
}

export type PricingActionType =
  | 'keep_price'
  | 'test_discount'
  | 'stop_discounting'
  | 'increase_price'
  | 'clear_excess'
  | 'investigate_costs';

export interface PricingRecommendation {
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  currentSellingPrice: number;
  recordedUnitCost: number | null;
  currentContributionPerUnit: number | null;
  currentGrossMarginPct: number | null;
  actionType: PricingActionType;
  actionLabel: string;
  suggestedPrice: number | null;
  suggestedDiscountPct: number | null;
  estimatedContributionAtProposed: number | null;
  minimumSafePrice: number | null;
  floorNote: string;
  evidence: string;
  risksAndAssumptions: string;
  unitsSoldInPeriod: number;
  discountGivenInPeriod: number;
}

export interface DiscountSimulationInput {
  currentPrice: number;
  unitCost: number;
  additionalCostPerUnit: number;
  proposedDiscountPct: number;
  expectedUnitsSold: number;
  minGrossMarginPct: number;
}

export interface DiscountSimulationResult {
  discountedPrice: number;
  currentContributionPerUnit: number;
  proposedContributionPerUnit: number;
  currentMarginPct: number;
  proposedMarginPct: number;
  currentTotalRevenue: number;
  proposedTotalRevenue: number;
  currentTotalContribution: number;
  proposedTotalContribution: number;
  extraUnitsRequiredToBreakEven: number | null;
  maxDiscountAllowedByPolicyPct: number;
  exceedsMarginPolicy: boolean;
}

export interface Phase2PnLRequest {
  businessId: string;
  currency: string;
  timezone: string;
  preset: DateFilterPreset;
  customStart?: string;
  customEnd?: string;
}
