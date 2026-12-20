import React, { useEffect, useMemo, useState } from 'react';
import { Package, RotateCcw, TrendingUp, AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiPhase3Service } from '@/services/firebase/aiPhase3Service';
import { DateFilterPreset } from '@/types/aiInsights';
import {
  ProductCategoryBucket,
  ProductIntelligenceItem,
  ReturnsIntelligenceSummary,
} from '@/types/aiPhase3';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils/formatters';

const BUCKETS: { key: 'all' | ProductCategoryBucket; label: string }[] = [
  { key: 'all', label: 'All Products' },
  { key: 'best_sellers', label: 'Best Sellers' },
  { key: 'most_profitable', label: 'Most Profitable' },
  { key: 'high_rev_low_profit', label: 'High Rev, Low Profit' },
  { key: 'loss_making', label: 'Loss-Making' },
  { key: 'slow_moving', label: 'Slow-Moving' },
  { key: 'high_return', label: 'High-Return' },
  { key: 'potential_winners', label: 'Potential Winners' },
];

export const ProductPerformancePage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { error: toastError } = useToast();

  const [preset, setPreset] = useState<DateFilterPreset>('last_30_days');
  const [bucket, setBucket] = useState<'all' | ProductCategoryBucket>('all');
  const [items, setItems] = useState<ProductIntelligenceItem[]>([]);
  const [returnsSummary, setReturnsSummary] = useState<ReturnsIntelligenceSummary | null>(null);
  const [periodLabel, setPeriodLabel] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    try {
      const res = await aiPhase3Service.getProductPerformance({
        businessId: activeBusiness.id,
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        preset,
      });
      setItems(res.items);
      setReturnsSummary(res.returnsSummary);
      setPeriodLabel(res.periodLabel);
    } catch (err: any) {
      toastError(err?.message || 'Failed to load product intelligence.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeBusiness?.id, preset]);

  const filtered = useMemo(() => {
    if (bucket === 'all') return items;
    return items.filter((i) => i.buckets.includes(bucket));
  }, [items, bucket]);

  const currency = activeBusiness?.currency || 'PKR';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071B2B] flex items-center gap-2">
            <Package className="w-5 h-5 text-[#167D8D]" />
            <span>Product Performance &amp; Returns Intelligence</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Multi-metric product ranking, sample-size confidence, and return rate analysis ({periodLabel})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DateFilterPreset)}
            className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="today">Today</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
          </select>
          <Button size="sm" variant="outline" onClick={loadData} isLoading={loading}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Category Buckets */}
      <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-xl border border-slate-200 text-xs">
        {BUCKETS.map((b) => (
          <button
            key={b.key}
            onClick={() => setBucket(b.key)}
            className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
              bucket === b.key
                ? 'bg-[#167D8D] text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>

      {/* Product Table */}
      <Card>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Analyzing product intelligence...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No products match the selected performance category in this period.
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Product / SKU</th>
                  <th className="px-4 py-2.5 text-right">Units</th>
                  <th className="px-4 py-2.5 text-right">Net Sales</th>
                  <th className="px-4 py-2.5 text-right">Profit / Margin</th>
                  <th className="px-4 py-2.5 text-right">Return Rate</th>
                  <th className="px-4 py-2.5 text-right">Stock / Days Left</th>
                  <th className="px-4 py-2.5">Insight &amp; Next Step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.productId} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#071B2B]">{p.productName}</p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {p.sku || 'N/A'} • {p.categoryName}
                      </p>
                      <div className="mt-1">
                        <Badge
                          variant={
                            p.confidence === 'high' ? 'success' : p.confidence === 'medium' ? 'info' : 'warning'
                          }
                        >
                          {p.confidence.toUpperCase()} CONFIDENCE
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold">{p.unitsSold}</span>
                      {p.salesTrendPct !== null && (
                        <p className={`text-[10px] ${p.salesTrendPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {p.salesTrendPct >= 0 ? '+' : ''}{p.salesTrendPct}% vs prev
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#167D8D]">
                      {formatCurrency(p.netSales, currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.grossProfit !== null ? (
                        <>
                          <span className={`font-bold ${p.grossProfit < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {formatCurrency(p.grossProfit, currency)}
                          </span>
                          <p className="text-[10px] text-slate-500">{p.grossMarginPct}%</p>
                        </>
                      ) : (
                        <span className="text-slate-400">Cost N/A</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={p.returnRatePct >= 15 ? 'text-rose-600 font-bold' : 'text-slate-600'}>
                        {p.returnRatePct}%
                      </span>
                      <p className="text-[10px] text-slate-400">{p.returnsCount} ret</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-semibold">{p.currentStock}</span>
                      <p className="text-[10px] text-slate-400">
                        {p.estimatedDaysRemaining !== null ? `~${p.estimatedDaysRemaining}d left` : 'No velocity'}
                      </p>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-slate-700">{p.explanation}</p>
                      <p className="text-[11px] text-[#167D8D] font-medium mt-0.5">
                        Action: {p.recommendedAction}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{p.sampleSizeNote}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Returns & Refund Intelligence */}
      {returnsSummary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#167D8D]" />
              <span>Returns &amp; Refund Intelligence</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Total Returns</p>
                <p className="text-lg font-bold text-[#071B2B] mt-0.5">{returnsSummary.totalReturnsCount}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Total Refund Amount</p>
                <p className="text-lg font-bold text-rose-600 mt-0.5">
                  {formatCurrency(returnsSummary.totalRefundAmount, currency)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Overall Return Rate</p>
                <p className="text-lg font-bold text-[#071B2B] mt-0.5">
                  {returnsSummary.overallReturnRatePct}%
                </p>
              </div>
            </div>

            {returnsSummary.reasonsBreakdown.length > 0 && (
              <div className="text-xs">
                <h4 className="font-bold text-[#071B2B] mb-2">Recorded Return Reasons</h4>
                <div className="space-y-1.5">
                  {returnsSummary.reasonsBreakdown.map((r) => (
                    <div key={r.reason} className="flex items-center justify-between p-2 rounded bg-slate-50">
                      <span className="font-medium text-slate-700">{r.reason}</span>
                      <span className="text-slate-600">
                        {r.count} return(s) • {formatCurrency(r.refundAmount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
