import React, { useEffect, useState } from 'react';
import { Boxes, AlertTriangle, RefreshCw, Calendar } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiPhase3Service } from '@/services/firebase/aiPhase3Service';
import { StockForecastItem } from '@/types/aiPhase3';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';

export const StockForecastPage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { error: toastError } = useToast();

  const [leadTimeDays, setLeadTimeDays] = useState<number>(7);
  const [safetyStockUnits, setSafetyStockUnits] = useState<number>(5);
  const [forecast, setForecast] = useState<StockForecastItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadForecast = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    try {
      const items = await aiPhase3Service.getStockForecast({
        businessId: activeBusiness.id,
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        leadTimeDays,
        safetyStockUnits,
      });
      setForecast(items);
    } catch (err: any) {
      toastError(err?.message || 'Failed to compute stock forecast.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecast();
  }, [activeBusiness?.id]);

  const getStatusBadge = (status: StockForecastItem['status']) => {
    switch (status) {
      case 'stockout_risk':
        return <Badge variant="danger">STOCKOUT RISK</Badge>;
      case 'reorder_soon':
        return <Badge variant="warning">REORDER SOON</Badge>;
      case 'excess_slow_moving':
        return <Badge variant="info">EXCESS / SLOW</Badge>;
      case 'insufficient_history':
        return <Badge variant="default">SHORT HISTORY</Badge>;
      default:
        return <Badge variant="success">HEALTHY</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071B2B] flex items-center gap-2">
            <Boxes className="w-5 h-5 text-[#167D8D]" />
            <span>Stock Forecast &amp; Reorder Intelligence</span>
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Formula: <strong>Reorder Point = (Avg Daily Demand × Supplier Lead Time) + Safety Stock</strong>
          </p>
        </div>

        <Button size="sm" onClick={loadForecast} isLoading={loading} className="bg-[#167D8D] text-white">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Recalculate Forecast</span>
        </Button>
      </div>

      {/* Policy Inputs */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <Input
            label="Supplier Lead Time (Days)"
            type="number"
            min={1}
            max={90}
            value={leadTimeDays}
            onChange={(e) => setLeadTimeDays(Number(e.target.value))}
          />
          <Input
            label="Safety Stock Buffer (Units)"
            type="number"
            min={0}
            max={500}
            value={safetyStockUnits}
            onChange={(e) => setSafetyStockUnits(Number(e.target.value))}
          />
          <Button size="sm" variant="outline" onClick={loadForecast}>
            Apply Lead Time &amp; Safety Stock
          </Button>
        </CardContent>
      </Card>

      {/* Forecast Table */}
      <Card>
        <CardHeader>
          <CardTitle>30-Day Moving Average Inventory Forecast</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Calculating demand forecasts...</div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5 text-right">On Hand</th>
                  <th className="px-4 py-2.5 text-right">Avg Daily Sales</th>
                  <th className="px-4 py-2.5 text-right">Est. Days Left</th>
                  <th className="px-4 py-2.5 text-right">Reorder Point</th>
                  <th className="px-4 py-2.5 text-right">Suggested Reorder</th>
                  <th className="px-4 py-2.5">Status &amp; Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {forecast.map((f) => (
                  <tr key={f.productId} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#071B2B]">{f.productName}</p>
                      <p className="text-[11px] font-mono text-slate-400">{f.sku}</p>
                      {f.warning && (
                        <p className="text-[10px] text-amber-700 mt-0.5 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{f.warning}</span>
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{f.currentStock}</td>
                    <td className="px-4 py-3 text-right">
                      {f.avgDailySales} / day
                      <p className="text-[10px] text-slate-400">7d: {f.recent7dDailySales}/d</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {f.estimatedDaysUntilStockout !== null ? `${f.estimatedDaysUntilStockout} days` : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-right">{f.reorderPoint} units</td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold text-[#167D8D]">{f.suggestedReorderQty} units</span>
                      {f.recommendedReorderDate && (
                        <p className="text-[10px] text-slate-500 flex items-center justify-end gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>{f.recommendedReorderDate}</span>
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <div>{getStatusBadge(f.status)}</div>
                      <div className="text-[10px] text-slate-500 uppercase">
                        Confidence: {f.confidence}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
};
