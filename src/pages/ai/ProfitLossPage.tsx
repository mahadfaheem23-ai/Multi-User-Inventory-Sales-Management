import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  DollarSign,
  Receipt,
  AlertTriangle,
  ShieldAlert,
  Wallet,
  Calendar,
  RefreshCw,
  CheckCircle2,
  Info,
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
import { aiPhase2Service } from '@/services/firebase/aiPhase2Service';
import { DateFilterPreset } from '@/types/aiInsights';
import { ProfitAndLossReport, PnLBreakdownRow } from '@/types/aiPhase2';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils/formatters';

const DATE_PRESETS: { key: DateFilterPreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'last_7_days', label: 'Last 7 Days' },
  { key: 'last_30_days', label: 'Last 30 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'custom', label: 'Custom' },
];

type BreakdownTab = 'day' | 'week' | 'month' | 'product' | 'category' | 'payment' | 'member';

export const ProfitLossPage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { error: toastError } = useToast();

  const [preset, setPreset] = useState<DateFilterPreset>('last_30_days');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const [report, setReport] = useState<ProfitAndLossReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('day');

  const loadReport = async () => {
    if (!activeBusiness) return;
    if (preset === 'custom' && customStart > customEnd) {
      toastError('Start date cannot be after end date.');
      return;
    }

    setLoading(true);
    try {
      const data = await aiPhase2Service.getProfitAndLossReport({
        businessId: activeBusiness.id,
        currency: activeBusiness.currency || 'PKR',
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        preset,
        customStart: preset === 'custom' ? customStart : undefined,
        customEnd: preset === 'custom' ? customEnd : undefined,
      });
      setReport(data);
    } catch (err: any) {
      toastError(err?.message || 'Failed to load Profit & Loss report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeBusiness && preset !== 'custom') {
      loadReport();
    }
  }, [activeBusiness?.id, preset]);

  const currency = activeBusiness?.currency || 'PKR';

  const getBreakdownRows = (): PnLBreakdownRow[] => {
    if (!report) return [];
    switch (breakdownTab) {
      case 'day':
        return report.byDay;
      case 'week':
        return report.byWeek;
      case 'month':
        return report.byMonth;
      case 'product':
        return report.byProduct;
      case 'category':
        return report.byCategory;
      case 'payment':
        return report.byPaymentMethod;
      case 'member':
        return report.byTeamMember;
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'critical':
        return <Badge variant="danger">CRITICAL</Badge>;
      case 'high':
        return <Badge variant="warning">HIGH</Badge>;
      case 'medium':
        return <Badge variant="info">MEDIUM</Badge>;
      default:
        return <Badge variant="default">LOW</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071B2B]">
            Profit &amp; Loss Analysis &amp; Money Leakage Detector
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Deterministic P&amp;L statement, expense anomaly checks, and revenue/margin leakage findings for{' '}
            <strong>{activeBusiness?.name}</strong>
          </p>
        </div>

        <Button
          size="sm"
          onClick={loadReport}
          isLoading={loading}
          className="bg-[#167D8D] hover:bg-[#126471] text-white self-start lg:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Recalculate P&amp;L</span>
        </Button>
      </div>

      {/* Date Filter */}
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
              <Button size="sm" onClick={loadReport}>
                Apply
              </Button>
            </div>
          )}

          {report && (
            <div className="text-[11px] text-slate-600 font-medium">
              Period: <span className="font-semibold text-[#071B2B]">{report.analyzedPeriod.label}</span>
            </div>
          )}
        </div>
      </Card>

      {loading && !report ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
      ) : (
        report && (
          <>
            {/* P&L Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-xs font-semibold">Net Sales (Excl. Tax)</span>
                    <DollarSign className="w-4 h-4 text-[#167D8D]" />
                  </div>
                  <div className="text-xl font-bold text-[#071B2B]">
                    {formatCurrency(report.netSales, currency)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Discounts: -{formatCurrency(report.discountsTotal, currency)} • Returns: -
                    {formatCurrency(report.returnsTotal, currency)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-xs font-semibold">Known Gross Profit</span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-xl font-bold text-emerald-700">
                    {report.grossProfit !== null
                      ? formatCurrency(report.grossProfit, currency)
                      : 'Cost Unavailable'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    COGS: {formatCurrency(report.cogs, currency)} • Margin:{' '}
                    {report.grossMarginPct !== null ? `${report.grossMarginPct}%` : 'N/A'} (Coverage:{' '}
                    {report.costCoveragePct}%)
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-xs font-semibold">Operating Expenses</span>
                    <Receipt className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="text-xl font-bold text-rose-600">
                    {formatCurrency(report.operatingExpenses, currency)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {report.expensesByCategory.length} expense categor(ies)
                  </div>
                </CardContent>
              </Card>

              <Card className="border-[#167D8D]/30 bg-[#071B2B] text-white">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-[#B9E4E8] mb-1">
                    <span className="text-xs font-semibold">Estimated Net Operating Profit</span>
                    <Badge variant="teal">ESTIMATED</Badge>
                  </div>
                  <div className="text-xl font-bold text-white">
                    {report.estimatedNetOperatingProfit !== null
                      ? formatCurrency(report.estimatedNetOperatingProfit, currency)
                      : 'Unavailable'}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">
                    Gross Profit minus recorded Operating Expenses
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-xs font-semibold">Cash Collected vs Unpaid</span>
                    <Wallet className="w-4 h-4 text-[#167D8D]" />
                  </div>
                  <div className="text-lg font-bold text-[#071B2B]">
                    {formatCurrency(report.cashCollected, currency)}
                  </div>
                  <div className="text-[11px] text-amber-700 font-medium mt-1">
                    Outstanding Balances: {formatCurrency(report.outstandingBalances, currency)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="text-xs font-semibold">Confirmed Money Leakage</span>
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="text-lg font-bold text-rose-600">
                    {formatCurrency(report.totalConfirmedLeakage, currency)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {report.leakageFindings.length} total finding(s) flagged
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Accounting Disclosure Note */}
            <div className="p-3 rounded-xl bg-[#B9E4E8]/30 border border-[#167D8D]/20 text-xs text-[#071B2B] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#167D8D] shrink-0 mt-0.5" />
              <span>{report.isEstimatedNote}</span>
            </div>

            {/* Charts: Day Trend & Expense Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Daily Net Sales &amp; Gross Profit Trend</CardTitle>
                </CardHeader>
                <CardContent className="p-4 h-64">
                  {report.byDay.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No daily sales in this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.byDay}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="netSales" name="Net Sales" fill="#071B2B" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="grossProfit" name="Gross Profit" fill="#167D8D" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Operating Expense Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="p-4 h-64">
                  {report.expensesByCategory.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No operating expenses recorded in this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.expensesByCategory} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis type="number" tick={{ fontSize: 10 }} />
                        <YAxis dataKey="category" type="category" width={100} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="amount" name="Expense Amount" fill="#E11D48" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Multi-Dimensional P&L Breakdown Table */}
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle>Profit &amp; Loss Breakdown</CardTitle>
                <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                  {(
                    [
                      { key: 'day', label: 'Day' },
                      { key: 'week', label: 'Week' },
                      { key: 'month', label: 'Month' },
                      { key: 'product', label: 'Product' },
                      { key: 'category', label: 'Category' },
                      { key: 'payment', label: 'Payment' },
                      { key: 'member', label: 'Team Member' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      onClick={() => setBreakdownTab(t.key)}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        breakdownTab === t.key ? 'bg-[#167D8D] text-white' : 'text-slate-600'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-2.5">Segment</th>
                      <th className="px-4 py-2.5 text-right">Orders / Lines</th>
                      <th className="px-4 py-2.5 text-right">Net Sales</th>
                      <th className="px-4 py-2.5 text-right">COGS</th>
                      <th className="px-4 py-2.5 text-right">Known Profit</th>
                      <th className="px-4 py-2.5 text-right">Discounts</th>
                      <th className="px-4 py-2.5 text-right">Returns</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {getBreakdownRows().length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                          No records for this breakdown.
                        </td>
                      </tr>
                    ) : (
                      getBreakdownRows().map((row) => (
                        <tr key={row.key} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-semibold text-[#071B2B]">{row.label}</td>
                          <td className="px-4 py-2.5 text-right">{row.ordersCount}</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-[#167D8D]">
                            {formatCurrency(row.netSales, currency)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {row.cogs !== null ? formatCurrency(row.cogs, currency) : 'N/A'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold">
                            {row.grossProfit !== null ? (
                              <span className={row.grossProfit < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                {formatCurrency(row.grossProfit, currency)}
                              </span>
                            ) : (
                              'Cost Unavailable'
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-500">
                            {formatCurrency(row.discounts, currency)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-rose-600">
                            {formatCurrency(row.returns, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Money Leakage Analyzer */}
            <Card className="border-rose-200">
              <CardHeader className="bg-[#071B2B] text-white rounded-t-xl px-5 py-3.5">
                <CardTitle className="text-white text-sm flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#B9E4E8]" />
                  <span>Money Leakage Analyzer</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                {report.leakageFindings.length === 0 ? (
                  <div className="p-6 text-center text-xs text-emerald-700 flex flex-col items-center gap-2">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    <span>No money leakage or anomaly risks detected in this period.</span>
                  </div>
                ) : (
                  report.leakageFindings.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {getSeverityBadge(f.severity)}
                          <Badge variant={f.kind === 'confirmed_loss' ? 'danger' : 'warning'}>
                            {f.kind === 'confirmed_loss' ? 'Confirmed Loss' : 'Potential Risk'}
                          </Badge>
                          <h3 className="text-sm font-bold text-[#071B2B]">{f.title}</h3>
                        </div>
                        <div className="text-xs font-bold text-rose-600">
                          {f.estimatedImpact !== null
                            ? `Est. Impact: ${formatCurrency(f.estimatedImpact, currency)}`
                            : 'Impact not calculable from records'}
                        </div>
                      </div>

                      <p className="text-xs text-slate-700">{f.explanation}</p>
                      <p className="text-xs font-semibold text-[#167D8D]">
                        Recommended Action: {f.suggestedAction}
                      </p>

                      {f.affectedEntities.length > 0 && (
                        <div className="bg-slate-50 rounded-lg p-2.5 text-[11px] text-slate-600 space-y-1">
                          {f.affectedEntities.map((ae, i) => (
                            <div key={i} className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#071B2B]">{ae.name}</span>
                              <span>{ae.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {f.limitations && (
                        <p className="text-[11px] text-amber-700">Note: {f.limitations}</p>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Expense Anomalies */}
            {report.expenseAnomalies.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Flagged Expense Anomalies</span>
                  </CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-2.5">Expense</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                        <th className="px-4 py-2.5">Reason Flagged</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.expenseAnomalies.map((ea) => (
                        <tr key={ea.id}>
                          <td className="px-4 py-2.5 font-semibold text-[#071B2B]">{ea.title}</td>
                          <td className="px-4 py-2.5">{ea.category}</td>
                          <td className="px-4 py-2.5">{ea.date}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-rose-600">
                            {formatCurrency(ea.amount, currency)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{ea.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )
      )}
    </div>
  );
};
