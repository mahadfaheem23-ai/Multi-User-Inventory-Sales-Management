import React, { useEffect, useMemo, useState } from 'react';
import {
  Tags,
  Calculator,
  Sliders,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiPhase2Service } from '@/services/firebase/aiPhase2Service';
import {
  PricingPolicy,
  PricingRecommendation,
} from '@/types/aiPhase2';
import {
  DEFAULT_PRICING_POLICY,
  simulateDiscountScenario,
} from '@/utils/aiPhase2Calculations';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils/formatters';

export const PricingDiscountsPage: React.FC = () => {
  const { activeBusiness, currentUser, userProfile } = useAuth();
  const { success, error: toastError } = useToast();

  const [policy, setPolicy] = useState<PricingPolicy>(DEFAULT_PRICING_POLICY);
  const [recommendations, setRecommendations] = useState<PricingRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Simulator State
  const [simProductId, setSimProductId] = useState<string>('custom');
  const [simPrice, setSimPrice] = useState<number>(1000);
  const [simUnitCost, setSimUnitCost] = useState<number>(600);
  const [simAddCost, setSimAddCost] = useState<number>(0);
  const [simDiscountPct, setSimDiscountPct] = useState<number>(10);
  const [simExpectedUnits, setSimExpectedUnits] = useState<number>(20);

  // Approval Modal State
  const [pendingApproval, setPendingApproval] = useState<PricingRecommendation | null>(null);
  const [applying, setApplying] = useState(false);

  const loadData = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    try {
      const pol = await aiPhase2Service.getPricingPolicy(activeBusiness.id);
      setPolicy(pol);
      const recs = await aiPhase2Service.getPricingRecommendations({
        businessId: activeBusiness.id,
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        policy: pol,
      });
      setRecommendations(recs);
    } catch (err: any) {
      toastError(err?.message || 'Failed to load pricing recommendations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeBusiness?.id]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setSavingPolicy(true);
    try {
      await aiPhase2Service.savePricingPolicy(activeBusiness.id, policy);
      success('Pricing policy saved and recommendations updated.');
      const recs = await aiPhase2Service.getPricingRecommendations({
        businessId: activeBusiness.id,
        timezone: activeBusiness.timezone || 'Asia/Karachi',
        policy,
      });
      setRecommendations(recs);
    } catch (err: any) {
      toastError(err?.message || 'Failed to save policy.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleSelectSimProduct = (pid: string) => {
    setSimProductId(pid);
    const found = recommendations.find((r) => r.productId === pid);
    if (found) {
      setSimPrice(found.currentSellingPrice);
      setSimUnitCost(found.recordedUnitCost || 0);
    }
  };

  const simResult = useMemo(
    () =>
      simulateDiscountScenario({
        currentPrice: simPrice,
        unitCost: simUnitCost,
        additionalCostPerUnit: simAddCost,
        proposedDiscountPct: simDiscountPct,
        expectedUnitsSold: simExpectedUnits,
        minGrossMarginPct: policy.minGrossMarginPct,
      }),
    [simPrice, simUnitCost, simAddCost, simDiscountPct, simExpectedUnits, policy.minGrossMarginPct]
  );

  const handleDecision = async (rec: PricingRecommendation, decision: 'accepted' | 'rejected') => {
    if (!activeBusiness || !currentUser) return;
    const newPrice = rec.suggestedPrice ?? rec.currentSellingPrice;
    setApplying(true);
    try {
      await aiPhase2Service.applyPricingRecommendation({
        businessId: activeBusiness.id,
        productId: rec.productId,
        productName: rec.productName,
        oldPrice: rec.currentSellingPrice,
        newPrice,
        userId: currentUser.uid,
        userName: userProfile?.fullName || currentUser.email || 'Manager',
        decision,
      });
      success(
        decision === 'accepted'
          ? `Updated "${rec.productName}" price to ${formatCurrency(newPrice, activeBusiness.currency)} (logged in Team Activity).`
          : `Dismissed recommendation for "${rec.productName}" (logged in Team Activity).`
      );
      setPendingApproval(null);
      loadData();
    } catch (err: any) {
      toastError(err?.message || 'Failed to record pricing decision.');
    } finally {
      setApplying(false);
    }
  };

  const currency = activeBusiness?.currency || 'PKR';

  const getActionBadge = (type: PricingRecommendation['actionType'], label: string) => {
    switch (type) {
      case 'increase_price':
      case 'stop_discounting':
        return <Badge variant="danger">{label}</Badge>;
      case 'clear_excess':
        return <Badge variant="warning">{label}</Badge>;
      case 'test_discount':
        return <Badge variant="teal">{label}</Badge>;
      case 'investigate_costs':
        return <Badge variant="info">{label}</Badge>;
      default:
        return <Badge variant="success">{label}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-[#071B2B] flex items-center gap-2">
          <Tags className="w-5 h-5 text-[#167D8D]" />
          <span>Pricing &amp; Discounts Intelligence</span>
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Deterministic price floor rules, discount impact simulator, and human-approved pricing recommendations
        </p>
      </div>

      {/* Policy & Discount Simulator Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Policy Config (4 cols) */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#167D8D]" />
              <span>Business Pricing Policy</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <form onSubmit={handleSavePolicy} className="space-y-3">
              <Input
                label="Minimum Acceptable Gross Margin (%)"
                type="number"
                min={0}
                max={95}
                value={policy.minGrossMarginPct}
                onChange={(e) => setPolicy({ ...policy, minGrossMarginPct: Number(e.target.value) })}
              />
              <Input
                label="Maximum Permitted Discount (%)"
                type="number"
                min={0}
                max={90}
                value={policy.maxDiscountPct}
                onChange={(e) => setPolicy({ ...policy, maxDiscountPct: Number(e.target.value) })}
              />
              <Input
                label={`Minimum Contribution / Sale (${currency})`}
                type="number"
                min={0}
                value={policy.minContributionPerSale}
                onChange={(e) => setPolicy({ ...policy, minContributionPerSale: Number(e.target.value) })}
              />

              <label className="flex items-center gap-2 text-xs text-[#071B2B] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policy.requireDiscountApproval}
                  onChange={(e) => setPolicy({ ...policy, requireDiscountApproval: e.target.checked })}
                  className="rounded border-slate-300 text-[#167D8D]"
                />
                <span>Require human approval before price changes</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-[#071B2B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={policy.allowClearancePricing}
                  onChange={(e) => setPolicy({ ...policy, allowClearancePricing: e.target.checked })}
                  className="rounded border-slate-300 text-[#167D8D]"
                />
                <span>Allow slow-moving stock clearance pricing</span>
              </label>

              <Button type="submit" size="sm" isLoading={savingPolicy} className="w-full bg-[#167D8D] text-white">
                Save Policy &amp; Refresh
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Interactive Discount Impact Simulator (8 cols) */}
        <Card className="lg:col-span-8">
          <CardHeader className="bg-[#071B2B] text-white rounded-t-xl px-5 py-3.5">
            <CardTitle className="text-white text-sm flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#B9E4E8]" />
              <span>Interactive Discount Impact Simulator</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[#071B2B] mb-1">
                  Select Product (or Custom Scenario)
                </label>
                <select
                  value={simProductId}
                  onChange={(e) => handleSelectSimProduct(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="custom">Custom Values</option>
                  {recommendations.map((r) => (
                    <option key={r.productId} value={r.productId}>
                      {r.productName} (Price: {formatCurrency(r.currentSellingPrice, currency)})
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label={`Current Price (${currency})`}
                type="number"
                min={0}
                value={simPrice}
                onChange={(e) => setSimPrice(Number(e.target.value))}
              />
              <Input
                label={`Unit Cost (${currency})`}
                type="number"
                min={0}
                value={simUnitCost}
                onChange={(e) => setSimUnitCost(Number(e.target.value))}
              />
              <Input
                label={`Additional Cost / Unit (${currency})`}
                type="number"
                min={0}
                value={simAddCost}
                onChange={(e) => setSimAddCost(Number(e.target.value))}
              />
              <Input
                label="Proposed Discount (%)"
                type="number"
                min={0}
                max={100}
                value={simDiscountPct}
                onChange={(e) => setSimDiscountPct(Number(e.target.value))}
              />
              <Input
                label="Expected Units Sold (Estimate)"
                type="number"
                min={1}
                value={simExpectedUnits}
                onChange={(e) => setSimExpectedUnits(Number(e.target.value))}
              />
              <div className="flex flex-col justify-end">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <span className="text-slate-500">Policy Max Discount:</span>{' '}
                  <strong className="text-[#167D8D]">{simResult.maxDiscountAllowedByPolicyPct}%</strong>
                </div>
              </div>
            </div>

            {/* Comparison Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Discounted Price</p>
                <p className="text-base font-bold text-[#071B2B] mt-0.5">
                  {formatCurrency(simResult.discountedPrice, currency)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Contribution / Unit</p>
                <p className={`text-base font-bold mt-0.5 ${simResult.proposedContributionPerUnit < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {formatCurrency(simResult.proposedContributionPerUnit, currency)}
                </p>
                <p className="text-[10px] text-slate-400">
                  vs {formatCurrency(simResult.currentContributionPerUnit, currency)} current
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Proposed Margin</p>
                <p className={`text-base font-bold mt-0.5 ${simResult.exceedsMarginPolicy ? 'text-rose-600' : 'text-[#167D8D]'}`}>
                  {simResult.proposedMarginPct}%
                </p>
                <p className="text-[10px] text-slate-400">vs {simResult.currentMarginPct}% current</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Extra Units to Break Even</p>
                <p className="text-base font-bold text-[#071B2B] mt-0.5">
                  {simResult.extraUnitsRequiredToBreakEven !== null
                    ? `+${simResult.extraUnitsRequiredToBreakEven} units`
                    : 'N/A (Loss)'}
                </p>
              </div>
            </div>

            {simResult.exceedsMarginPolicy && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  Proposed discount drops margin ({simResult.proposedMarginPct}%) below your configured policy minimum ({policy.minGrossMarginPct}%).
                </span>
              </div>
            )}

            <p className="text-[11px] text-slate-500 italic">
              Note: Expected unit sales are estimates supplied by you, not guaranteed outcomes. All arithmetic is deterministic.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pricing Recommendations Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#167D8D]" />
            <span>Product Pricing Recommendations (Human Approval Required)</span>
          </CardTitle>
          <span className="text-xs text-slate-500">{recommendations.length} active product(s)</span>
        </CardHeader>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Analyzing catalog pricing...</div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5 text-right">Current Price / Cost</th>
                  <th className="px-4 py-2.5 text-right">Margin / Safe Floor</th>
                  <th className="px-4 py-2.5">Recommendation</th>
                  <th className="px-4 py-2.5">Evidence &amp; Risks</th>
                  <th className="px-4 py-2.5 text-right">Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recommendations.map((rec) => {
                  const hasPriceChange =
                    rec.suggestedPrice !== null && rec.suggestedPrice !== rec.currentSellingPrice;
                  return (
                    <tr key={rec.productId} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#071B2B]">{rec.productName}</p>
                        <p className="text-[11px] font-mono text-slate-400">
                          {rec.sku} • Stock: {rec.currentStock}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-bold text-[#071B2B]">
                          {formatCurrency(rec.currentSellingPrice, currency)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Cost: {rec.recordedUnitCost !== null ? formatCurrency(rec.recordedUnitCost, currency) : 'Missing'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-semibold">
                          {rec.currentGrossMarginPct !== null ? `${rec.currentGrossMarginPct}%` : 'N/A'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Floor: {rec.minimumSafePrice !== null ? formatCurrency(rec.minimumSafePrice, currency) : 'N/A'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {getActionBadge(rec.actionType, rec.actionLabel)}
                        {rec.suggestedPrice !== null && (
                          <p className="text-[11px] font-semibold text-[#071B2B] mt-1">
                            Suggested: {formatCurrency(rec.suggestedPrice, currency)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-slate-700">{rec.evidence}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{rec.risksAndAssumptions}</p>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {hasPriceChange ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => setPendingApproval(rec)}
                              className="bg-[#167D8D] text-white text-[11px] h-7 px-2.5"
                            >
                              Review &amp; Apply
                            </Button>
                            <button
                              onClick={() => handleDecision(rec, 'rejected')}
                              title="Dismiss recommendation"
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">No change needed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Human Approval Confirmation Modal */}
      <Modal
        isOpen={Boolean(pendingApproval)}
        onClose={() => setPendingApproval(null)}
        title="Confirm Price Change"
      >
        {pendingApproval && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              Review the exact price change below before updating the product catalog. This decision will be recorded in the audit log.
            </p>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Product:</span>
                <strong className="text-[#071B2B]">{pendingApproval.productName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Current Selling Price:</span>
                <span className="font-semibold">{formatCurrency(pendingApproval.currentSellingPrice, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">New Proposed Price:</span>
                <strong className="text-[#167D8D]">{formatCurrency(pendingApproval.suggestedPrice, currency)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Expected Contribution / Unit:</span>
                <strong className="text-emerald-700">
                  {pendingApproval.estimatedContributionAtProposed !== null
                    ? formatCurrency(pendingApproval.estimatedContributionAtProposed, currency)
                    : 'N/A'}
                </strong>
              </div>
            </div>
            <p className="text-[11px] text-amber-700">{pendingApproval.floorNote}</p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setPendingApproval(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                isLoading={applying}
                onClick={() => handleDecision(pendingApproval, 'accepted')}
                className="bg-[#167D8D] text-white"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve &amp; Save Price</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
