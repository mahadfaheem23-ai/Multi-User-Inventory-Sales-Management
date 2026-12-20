import React, { useEffect, useState } from 'react';
import { Compass, TrendingUp, TrendingDown, Users, Info, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiPhase3Service } from '@/services/firebase/aiPhase3Service';
import { SalesStrategyReport } from '@/types/aiPhase3';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils/formatters';

export const SalesStrategyPage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { error: toastError } = useToast();

  const [report, setReport] = useState<SalesStrategyReport | null>(null);
  const [periodLabel, setPeriodLabel] = useState('');
  const [loading, setLoading] = useState(true);

  const loadStrategy = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    try {
      const res = await aiPhase3Service.getSalesStrategy({
        businessId: activeBusiness.id,
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        preset: 'last_30_days',
      });
      setReport(res.report);
      setPeriodLabel(res.periodLabel);
    } catch (err: any) {
      toastError(err?.message || 'Failed to load sales strategy.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStrategy();
  }, [activeBusiness?.id]);

  const currency = activeBusiness?.currency || 'PKR';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071B2B] flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#167D8D]" />
            <span>Sales Strategy &amp; Customer Pattern Analysis</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Demand shifts, co-purchase bundle opportunities, and prioritized hypotheses ({periodLabel})
          </p>
        </div>

        <Button size="sm" variant="outline" onClick={loadStrategy} isLoading={loading}>
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Strategy</span>
        </Button>
      </div>

      {loading || !report ? (
        <div className="p-8 text-center text-xs text-slate-500">Generating sales strategy...</div>
      ) : (
        <>
          <div className="p-3 rounded-xl bg-[#B9E4E8]/30 border border-[#167D8D]/20 text-xs text-[#071B2B] flex items-center gap-2">
            <Info className="w-4 h-4 text-[#167D8D] shrink-0" />
            <span>{report.hypothesisDisclaimer}</span>
          </div>

          {/* Customer & Order Patterns */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <Card>
              <CardContent className="p-4">
                <p className="text-slate-500 font-semibold flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#167D8D]" /> Repeat Customers
                </p>
                <p className="text-lg font-bold text-[#071B2B] mt-1">
                  {report.customerPatterns.repeatCustomersCount} / {report.customerPatterns.totalNamedCustomers}
                </p>
                <p className="text-[11px] text-slate-500">
                  {report.customerPatterns.repeatCustomerRatePct}% repeat rate
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-slate-500 font-semibold">Average Order Value</p>
                <p className="text-lg font-bold text-[#167D8D] mt-1">
                  {formatCurrency(report.customerPatterns.avgOrderValue, currency)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-slate-500 font-semibold">Strongest Sales Day</p>
                <p className="text-lg font-bold text-emerald-700 mt-1">
                  {report.customerPatterns.strongestDayOfWeek}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-slate-500 font-semibold">Weakest Sales Day</p>
                <p className="text-lg font-bold text-amber-700 mt-1">
                  {report.customerPatterns.weakestDayOfWeek}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Rising vs Declining Demand */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Rising Demand Products</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-2 text-xs">
                {report.risingDemandProducts.length === 0 ? (
                  <p className="text-slate-400">No strong rising-demand products detected yet.</p>
                ) : (
                  report.risingDemandProducts.map((p) => (
                    <div key={p.productId} className="flex justify-between p-2.5 rounded bg-emerald-50/60 border border-emerald-200">
                      <span className="font-semibold text-[#071B2B]">{p.name}</span>
                      <span className="font-bold text-emerald-700">
                        {p.currentUnits} vs {p.prevUnits} prev (+{p.growthPct}%)
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-rose-600" />
                  <span>Declining Demand Products</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-2 text-xs">
                {report.decliningDemandProducts.length === 0 ? (
                  <p className="text-slate-400">No declining-demand products flagged.</p>
                ) : (
                  report.decliningDemandProducts.map((p) => (
                    <div key={p.productId} className="flex justify-between p-2.5 rounded bg-rose-50/60 border border-rose-200">
                      <span className="font-semibold text-[#071B2B]">{p.name}</span>
                      <span className="font-bold text-rose-600">
                        {p.currentUnits} vs {p.prevUnits} prev ({p.dropPct}%)
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Prioritized Action Plan */}
          <Card>
            <CardHeader>
              <CardTitle>Prioritized Action Plan</CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.actionPlan.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Record more sales history to generate prioritized growth hypotheses.
                </p>
              ) : (
                report.actionPlan.map((act) => (
                  <div key={act.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[#071B2B] text-sm">{act.title}</h3>
                      <Badge variant={act.priority === 'high' ? 'danger' : 'warning'}>
                        {act.priority.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-slate-600"><strong>Objective:</strong> {act.objective}</p>
                    <p className="text-slate-600"><strong>Evidence:</strong> {act.evidence}</p>
                    <p className="text-[#167D8D] font-semibold"><strong>Action:</strong> {act.suggestedAction}</p>
                    <p className="text-slate-500"><strong>Risks:</strong> {act.risks}</p>
                    <div className="pt-1 border-t border-slate-100 flex justify-between text-[11px] text-slate-500">
                      <span>Window: {act.measurementPeriod}</span>
                      <span>KPI: {act.kpi}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};
