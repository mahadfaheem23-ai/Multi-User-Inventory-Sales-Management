import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  DollarSign,
  PackageCheck,
  AlertTriangle,
  Percent,
  RefreshCw,
  Calendar,
  Award,
  AlertCircle,
  CheckCircle2,
  Info,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiInsightsService } from '@/services/firebase/aiInsightsService';
import { DateFilterPreset, Phase1InsightsResponse } from '@/types/aiInsights';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

const DATE_PRESETS: { key: DateFilterPreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'last_7_days', label: 'Last 7 Days' },
  { key: 'last_30_days', label: 'Last 30 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'custom', label: 'Custom' },
];

export const AIInsightsPage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { error: toastError } = useToast();

  const [preset, setPreset] = useState<DateFilterPreset>('last_30_days');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const [data, setData] = useState<Phase1InsightsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bestSellerRankBy, setBestSellerRankBy] = useState<'quantity' | 'revenue'>('quantity');

  const runAnalysis = async (forceRefresh = false) => {
    if (!activeBusiness) return;

    if (preset === 'custom') {
      if (!customStart || !customEnd) {
        toastError('Please select both start and end dates.');
        return;
      }
      if (customStart > customEnd) {
        toastError('Start date cannot be after end date.');
        return;
      }
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await aiInsightsService.generatePhase1Insights({
        businessId: activeBusiness.id,
        currency: activeBusiness.currency || 'PKR',
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        preset,
        customStart: preset === 'custom' ? customStart : undefined,
        customEnd: preset === 'custom' ? customEnd : undefined,
        forceRefresh,
      });
      setData(res);
    } catch (err: any) {
      const msg = err?.message || 'Failed to generate AI Business Insights.';
      setErrorMsg(msg);
      toastError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeBusiness && preset !== 'custom') {
      runAnalysis(false);
    }
  }, [activeBusiness?.id, preset]);

  const currency = activeBusiness?.currency || 'PKR';
  const timezone = activeBusiness?.timezone || 'Asia/Karachi';
  const metrics = data?.metrics;

  const renderMovementBadge = (absVal: number | null, pctVal: number | null, isCurrency = true) => {
    if (absVal === null) {
      return <span className="text-xs text-slate-400">Unavailable</span>;
    }
    const isUp = absVal > 0;
    const isDown = absVal < 0;
    const formattedAbs = isCurrency
      ? `${isUp ? '+' : ''}${formatCurrency(absVal, currency)}`
      : `${isUp ? '+' : ''}${absVal}`;
    const pctText = pctVal !== null ? ` (${isUp ? '+' : ''}${pctVal}%)` : ' (N/A % — prior was 0)';

    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-semibold ${
          isUp ? 'text-emerald-700' : isDown ? 'text-rose-600' : 'text-slate-600'
        }`}
      >
        {isUp && <TrendingUp className="w-3.5 h-3.5" />}
        {isDown && <TrendingDown className="w-3.5 h-3.5" />}
        <span>
          {formattedAbs}
          {pctText}
        </span>
      </span>
    );
  };

  const bestSellersList =
    bestSellerRankBy === 'quantity'
      ? metrics?.bestSellersByQuantity || []
      : metrics?.bestSellersByRevenue || [];

  const comparisonChartData = metrics
    ? [
        {
          name: 'Previous Period',
          NetSales: metrics.periodComparison.previousNetSales,
          GrossProfit: metrics.periodComparison.previousGrossProfit ?? 0,
        },
        {
          name: 'Selected Period',
          NetSales: metrics.periodComparison.currentNetSales,
          GrossProfit: metrics.periodComparison.currentGrossProfit ?? 0,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#071B2B] text-[#B9E4E8] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-[#071B2B]">AI Insights — Sales &amp; Profit Intelligence</h1>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Verified sales performance, product profitability, discount impact, and AI-assisted recommendations for{' '}
            <strong>{activeBusiness?.name}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.generatedAt && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
              <Clock className="w-3.5 h-3.5 text-[#167D8D]" />
              <span>Analyzed: {formatDateTime(data.generatedAt, timezone)}</span>
              {data.cached && (
                <Badge variant="info">Cached</Badge>
              )}
            </span>
          )}
          <Button
            size="sm"
            onClick={() => runAnalysis(true)}
            isLoading={loading}
            className="bg-[#167D8D] hover:bg-[#126471] text-white"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Analyze Now</span>
          </Button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <Card>
        <div className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {DATE_PRESETS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setPreset(tab.key)}
                className={`px-3 py-1.5 rounded-md font-medium transition-all cursor-pointer ${
                  preset === tab.key
                    ? 'bg-[#167D8D] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#071B2B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Calendar className="w-4 h-4 text-[#167D8D]" />
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 px-2.5 border border-slate-300 rounded-md bg-white text-[#071B2B]"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 px-2.5 border border-slate-300 rounded-md bg-white text-[#071B2B]"
              />
              <Button size="sm" onClick={() => runAnalysis(true)}>
                Apply Range
              </Button>
            </div>
          )}

          {metrics && (
            <div className="text-[11px] text-slate-600 font-medium">
              Period: <span className="text-[#071B2B] font-semibold">{metrics.analyzedPeriod.label}</span> ({timezone})
            </div>
          )}
        </div>
      </Card>

      {/* Loading State */}
      {loading && !data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 p-4">
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-6 w-32 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <Card>
          <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-rose-50/70 border border-rose-200 rounded-xl">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-rose-900">Could not load AI Insights</h3>
                <p className="text-xs text-rose-700 mt-0.5">{errorMsg}</p>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => runAnalysis(true)}>
              Retry Analysis
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Empty Dataset State */}
      {!loading && !errorMsg && metrics && metrics.eligibleOrdersCount === 0 && (
        <Card>
          <CardContent className="p-8">
            <EmptyState
              icon={<Sparkles className="w-6 h-6" />}
              title="No eligible sales in this period"
              description={`No completed sales were found for ${metrics.analyzedPeriod.label}. Record sales via Speed POS or select a broader date range to generate insights.`}
              actionText="View Sales History"
              onAction={() => (window.location.href = '/sales')}
            />
          </CardContent>
        </Card>
      )}

      {/* Populated Insights View */}
      {!errorMsg && metrics && metrics.eligibleOrdersCount > 0 && (
        <>
          {/* Partial Cost Warning */}
          {metrics.hasPartialCostData && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Partial Cost Coverage ({metrics.costCoveragePct}%): </span>
                {metrics.incompleteCostLineCount} sale line(s) totaling{' '}
                <strong>{formatCurrency(metrics.incompleteCostRevenue, currency)}</strong> had missing/invalid unit cost
                and were excluded from calculated gross profit.
              </div>
            </div>
          )}

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                  <span className="text-xs font-semibold">Net Sales Revenue</span>
                  <DollarSign className="w-4 h-4 text-[#167D8D]" />
                </div>
                <div className="text-lg font-bold text-[#071B2B]">
                  {formatCurrency(metrics.netSalesRevenue, currency)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {metrics.eligibleOrdersCount} eligible order(s)
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                  <span className="text-xs font-semibold">Known Gross Profit</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-lg font-bold text-emerald-700">
                  {metrics.knownGrossProfit !== null
                    ? formatCurrency(metrics.knownGrossProfit, currency)
                    : 'Cost Unavailable'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  COGS: {formatCurrency(metrics.totalKnownCogs, currency)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                  <span className="text-xs font-semibold">Gross Profit Margin</span>
                  <Percent className="w-4 h-4 text-[#167D8D]" />
                </div>
                <div className="text-lg font-bold text-[#071B2B]">
                  {metrics.grossProfitMarginPct !== null ? `${metrics.grossProfitMarginPct}%` : 'Unavailable'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {metrics.hasPartialCostData ? 'Calculated on cost-covered sales' : 'Full cost coverage'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                  <span className="text-xs font-semibold">Net Units Sold</span>
                  <PackageCheck className="w-4 h-4 text-[#167D8D]" />
                </div>
                <div className="text-lg font-bold text-[#071B2B]">{metrics.unitsSold}</div>
                <div className="text-[11px] text-slate-500 mt-1">After recognized returns</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                  <span className="text-xs font-semibold">Cost-Data Coverage</span>
                  <Info className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-lg font-bold text-[#071B2B]">{metrics.costCoveragePct}%</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {metrics.incompleteCostLineCount === 0
                    ? 'All sale lines have unit cost'
                    : `${metrics.incompleteCostLineCount} line(s) missing cost`}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* AI Executive Summary & Recommendations */}
          <Card className="border-[#167D8D]/30">
            <CardHeader className="bg-[#071B2B] text-white rounded-t-xl px-5 py-3.5 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B9E4E8]" />
                <CardTitle className="text-white text-sm">
                  Gemini AI Executive Summary &amp; Recommendations
                </CardTitle>
              </div>
              {data?.modelId ? (
                <span className="text-[10px] font-mono bg-white/10 text-[#B9E4E8] px-2 py-0.5 rounded">
                  Gemini AI • {data.modelId}
                </span>
              ) : data?.aiSource === 'deterministic' ? (
                <span className="text-[10px] font-mono bg-white/10 text-[#B9E4E8] px-2 py-0.5 rounded">
                  Verified Deterministic Analysis
                </span>
              ) : null}
            </CardHeader>
            <CardContent className="p-5">
              {data?.aiStatus === 'success' && data.aiSummary ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#071B2B] leading-relaxed bg-[#B9E4E8]/25 p-3.5 rounded-lg border border-[#167D8D]/20">
                    {data.aiSummary.performance_summary}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
                      <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>What Is Working</span>
                      </h4>
                      <ul className="space-y-1.5 text-xs text-emerald-900 list-disc list-inside">
                        {data.aiSummary.what_is_working.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200">
                      <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Areas of Concern</span>
                      </h4>
                      <ul className="space-y-1.5 text-xs text-amber-900 list-disc list-inside">
                        {data.aiSummary.areas_of_concern.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-[#071B2B] uppercase tracking-wider mb-2">
                      Prioritized Recommendations (Hypotheses to Review)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {data.aiSummary.recommendations.map((rec, idx) => (
                        <div key={idx} className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#071B2B]">{rec.title}</span>
                            <Badge
                              variant={
                                rec.priority === 'high'
                                  ? 'danger'
                                  : rec.priority === 'low'
                                  ? 'default'
                                  : 'warning'
                              }
                            >
                              {rec.priority.toUpperCase()}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-slate-600">{rec.rationale}</p>
                          <p className="text-[11px] font-semibold text-[#167D8D]">
                            Action: {rec.suggested_action}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#167D8D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#071B2B]">AI Narrative Summary Unavailable</p>
                    <p className="mt-0.5">
                      {data?.aiMessage ||
                        'Gemini AI summary could not be generated right now. All deterministic sales, profit, and discount metrics below remain verified.'}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Period Comparison & Discount Impact */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Period Comparison</CardTitle>
                <span className="text-[11px] text-slate-500">
                  vs {metrics.comparisonPeriod.label}
                </span>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Net Sales Change</p>
                    <p className="mt-1">
                      {renderMovementBadge(
                        metrics.periodComparison.netSalesChangeAbs,
                        metrics.periodComparison.netSalesChangePct,
                        true
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Prev: {formatCurrency(metrics.periodComparison.previousNetSales, currency)}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Gross Profit Change</p>
                    <p className="mt-1">
                      {renderMovementBadge(
                        metrics.periodComparison.grossProfitChangeAbs,
                        metrics.periodComparison.grossProfitChangePct,
                        true
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Prev:{' '}
                      {metrics.periodComparison.previousGrossProfit !== null
                        ? formatCurrency(metrics.periodComparison.previousGrossProfit, currency)
                        : 'Unavailable'}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Units Sold Change</p>
                    <p className="mt-1">
                      {renderMovementBadge(
                        metrics.periodComparison.unitsSoldChangeAbs,
                        metrics.periodComparison.unitsSoldChangePct,
                        false
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Prev: {metrics.periodComparison.previousUnitsSold} units
                    </p>
                  </div>
                </div>

                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparisonChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="NetSales" name="Net Sales" fill="#071B2B" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="GrossProfit" name="Known Gross Profit" fill="#167D8D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Discount Impact */}
            <Card>
              <CardHeader>
                <CardTitle>Discount Impact Analysis</CardTitle>
                <Badge variant="teal">{metrics.discountImpact.discountedOrdersCount} Discounted Order(s)</Badge>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Total Discount Given</p>
                    <p className="text-base font-bold text-rose-600 mt-1">
                      {formatCurrency(metrics.discountImpact.totalDiscountAmount, currency)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Calculated Gross-Profit Reduction</p>
                    <p className="text-base font-bold text-amber-700 mt-1">
                      {metrics.discountImpact.grossProfitReduction !== null
                        ? formatCurrency(metrics.discountImpact.grossProfitReduction, currency)
                        : 'Unavailable'}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Revenue Before Discount</p>
                    <p className="text-sm font-bold text-[#071B2B] mt-1">
                      {formatCurrency(metrics.discountImpact.revenueBeforeDiscount, currency)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500 font-semibold">Revenue After Discount</p>
                    <p className="text-sm font-bold text-[#167D8D] mt-1">
                      {formatCurrency(metrics.discountImpact.revenueAfterDiscount, currency)}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#B9E4E8]/25 border border-[#167D8D]/20 text-[11px] text-slate-700 space-y-1">
                  <p className="font-bold text-[#071B2B]">Assumptions &amp; Coverage ({metrics.discountImpact.discountCoveragePct}%)</p>
                  {metrics.discountImpact.assumptions.map((a, idx) => (
                    <p key={idx}>• {a}</p>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Best-Selling Products */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#167D8D]" />
                <span>Best-Selling Products</span>
              </CardTitle>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                <button
                  onClick={() => setBestSellerRankBy('quantity')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    bestSellerRankBy === 'quantity' ? 'bg-[#167D8D] text-white' : 'text-slate-600'
                  }`}
                >
                  Rank by Quantity
                </button>
                <button
                  onClick={() => setBestSellerRankBy('revenue')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    bestSellerRankBy === 'revenue' ? 'bg-[#167D8D] text-white' : 'text-slate-600'
                  }`}
                >
                  Rank by Net Revenue
                </button>
              </div>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Units Sold</th>
                    <th className="px-4 py-2.5 text-right">Net Revenue</th>
                    <th className="px-4 py-2.5 text-right">Known Profit</th>
                    <th className="px-4 py-2.5">Explanation &amp; Suggested Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bestSellersList.map((p) => (
                    <tr key={p.productId} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#071B2B]">{p.productName}</p>
                        {p.sku && <p className="text-[11px] font-mono text-slate-400">{p.sku}</p>}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{p.quantitySold}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#167D8D]">
                        {formatCurrency(p.netRevenue, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {p.knownGrossProfit !== null
                          ? formatCurrency(p.knownGrossProfit, currency)
                          : 'Cost Unavailable'}
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        <p className="text-slate-700">{p.explanation}</p>
                        <p className="text-[#167D8D] font-medium mt-0.5">Next: {p.suggestedAction}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Most Profitable & Low/Negative-Profit Products */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Most Profitable Products</CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                {metrics.mostProfitableProducts.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 text-center">
                    No profitable products with valid cost data in this period.
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5 text-right">Gross Profit</th>
                        <th className="px-4 py-2.5 text-right">Margin</th>
                        <th className="px-4 py-2.5 text-right">Coverage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {metrics.mostProfitableProducts.map((p) => (
                        <tr key={p.productId} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#071B2B]">{p.productName}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{p.suggestedAction}</p>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">
                            {formatCurrency(p.knownGrossProfit, currency)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {p.grossMarginPct !== null ? `${p.grossMarginPct}%` : '--'}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-500">{p.costCoveragePct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Low or Negative-Profit Products</span>
                </CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                {metrics.lowOrNegativeProfitProducts.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 text-center">
                    No low-margin (&lt;15%) or negative-profit products detected in this period.
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5 text-right">Net Rev</th>
                        <th className="px-4 py-2.5 text-right">COGS</th>
                        <th className="px-4 py-2.5 text-right">Profit / Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {metrics.lowOrNegativeProfitProducts.map((p) => {
                        const isNeg = (p.knownGrossProfit || 0) < 0;
                        return (
                          <tr key={p.productId} className="hover:bg-rose-50/30">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-[#071B2B]">{p.productName}</span>
                                <Badge variant={isNeg ? 'danger' : 'warning'}>
                                  {isNeg ? 'LOSS' : 'LOW MARGIN'}
                                </Badge>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">{p.suggestedAction}</p>
                            </td>
                            <td className="px-4 py-3 text-right">{formatCurrency(p.netRevenue, currency)}</td>
                            <td className="px-4 py-3 text-right">{formatCurrency(p.knownCogs, currency)}</td>
                            <td className="px-4 py-3 text-right font-bold text-rose-600">
                              {formatCurrency(p.knownGrossProfit, currency)} ({p.grossMarginPct}%)
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
