import React, { useState, useEffect } from 'react';
import { Boxes, Plus, AlertTriangle, ArrowUpDown, History, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { productService } from '@/services/firebase/productService';
import { inventoryService } from '@/services/firebase/inventoryService';
import { Product, StockMovement, MovementType } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export const InventoryPage: React.FC = () => {
  const { activeBusiness, currentUser, userProfile } = useAuth();
  const { success, error: toastError } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [activeTab, setActiveTab] = useState<'current_stock' | 'movements'>('current_stock');
  const [movementFilter, setMovementFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Adjustment Modal
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState<MovementType>('adjustment');
  const [quantityChange, setQuantityChange] = useState<number>(0);
  const [reason, setReason] = useState('Physical count audit');
  const [reference, setReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (activeBusiness) {
      loadData();
    }
  }, [activeBusiness, activeTab]);

  const loadData = async () => {
    if (!activeBusiness) return;
    setIsLoading(true);
    try {
      const [pList, mList] = await Promise.all([
        productService.getProducts(activeBusiness.id),
        inventoryService.getMovements(activeBusiness.id, { limitCount: 75 }),
      ]);
      setProducts(pList.filter(p => p.isActive));
      setMovements(mList);
      if (pList.length > 0 && !selectedProductId) {
        setSelectedProductId(pList[0].id);
      }
    } catch {
      toastError('Failed to load inventory data.');
    } finally {
      setIsLoading(false);
    }
  };

  const openAdjustmentModal = (prodId?: string) => {
    if (prodId) setSelectedProductId(prodId);
    setQuantityChange(0);
    setReason('Physical count audit');
    setReference('');
    setIsAdjustOpen(true);
  };

  const handleConfirmAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !currentUser || !selectedProductId) return;
    if (quantityChange === 0) {
      toastError('Quantity change cannot be 0.');
      return;
    }
    if (!reason.trim()) {
      toastError('A reason is mandatory for stock audit adjustments.');
      return;
    }

    setIsSubmitting(true);
    try {
      await inventoryService.adjustStock(
        activeBusiness.id,
        selectedProductId,
        quantityChange,
        adjustmentType,
        reason.trim(),
        currentUser.uid,
        userProfile?.fullName || currentUser.email || 'Admin',
        reference.trim(),
        activeBusiness.preventNegativeStock ?? true
      );

      success('Inventory adjusted and audit record logged.');
      setIsAdjustOpen(false);
      loadData();
    } catch (err: any) {
      toastError(err.message || 'Failed to adjust stock.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalCostValuation = products.reduce(
    (acc, p) => acc + (p.quantity || 0) * (p.costPrice || 0),
    0
  );
  const totalRetailValuation = products.reduce(
    (acc, p) => acc + (p.quantity || 0) * (p.sellingPrice || 0),
    0
  );
  const totalUnits = products.reduce((acc, p) => acc + (p.quantity || 0), 0);

  const filteredMovements = movements.filter(m => {
    if (movementFilter !== 'all' && m.type !== movementFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Inventory & Movements</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            Audit inventory levels, track valuation, and log physical count corrections
          </p>
        </div>

        <Button size="sm" onClick={() => openAdjustmentModal()}>
          <Plus className="w-4 h-4" />
          <span>Adjust Stock</span>
        </Button>
      </div>

      {/* Valuation Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-brand-textMuted">Total Stock Units</span>
            <div className="text-xl font-bold text-brand-navy mt-1">{totalUnits} Units</div>
            <span className="text-[11px] text-slate-500">Across {products.length} catalog items</span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-brand-textMuted">Stock Valuation (Cost)</span>
            <div className="text-xl font-bold text-brand-teal mt-1">
              {formatCurrency(totalCostValuation, activeBusiness?.currency)}
            </div>
            <span className="text-[11px] text-slate-500">Total investment in inventory</span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-brand-textMuted">Retail Valuation</span>
            <div className="text-xl font-bold text-brand-navy mt-1">
              {formatCurrency(totalRetailValuation, activeBusiness?.currency)}
            </div>
            <span className="text-[11px] text-slate-500">Potential retail turnover</span>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-brand-border">
        <button
          onClick={() => setActiveTab('current_stock')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'current_stock'
              ? 'border-brand-teal text-brand-teal'
              : 'border-transparent text-brand-textMuted hover:text-brand-textPrimary'
          }`}
        >
          Current Stock Levels
        </button>
        <button
          onClick={() => setActiveTab('movements')}
          className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'movements'
              ? 'border-brand-teal text-brand-teal'
              : 'border-transparent text-brand-textMuted hover:text-brand-textPrimary'
          }`}
        >
          Stock Movement Audit Trail
        </button>
      </div>

      {/* View 1: Current Stock */}
      {activeTab === 'current_stock' ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-5 py-3">Product Name</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3 text-right">Available Qty</th>
                  <th className="px-4 py-3 text-right">Cost Value</th>
                  <th className="px-4 py-3 text-right">Threshold</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {products.map(p => {
                  const stockVal = p.quantity * p.costPrice;
                  const isOut = p.quantity <= 0;
                  const isLow = !isOut && p.quantity <= p.lowStockThreshold;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-semibold text-brand-navy">{p.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">{p.sku}</td>
                      <td className="px-4 py-3 text-right font-bold text-sm">
                        {p.quantity} {p.unit || 'pcs'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {formatCurrency(stockVal, activeBusiness?.currency)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-400">{p.lowStockThreshold}</td>
                      <td className="px-4 py-3">
                        {isOut ? (
                          <Badge variant="danger" dot>
                            Out of Stock
                          </Badge>
                        ) : isLow ? (
                          <Badge variant="warning" dot>
                            Low Stock
                          </Badge>
                        ) : (
                          <Badge variant="success" dot>
                            Healthy
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAdjustmentModal(p.id)}
                        >
                          Adjust
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* View 2: Movement History Audit Trail */
        <Card>
          <div className="p-3 border-b border-brand-border flex items-center justify-between">
            <span className="text-xs font-semibold text-brand-navy">Movement Audit Log</span>
            <select
              value={movementFilter}
              onChange={e => setMovementFilter(e.target.value)}
              className="h-8 px-2 text-xs border border-brand-border rounded outline-none"
            >
              <option value="all">All Movement Types</option>
              <option value="purchase">Purchase In</option>
              <option value="sale">Sale Out</option>
              <option value="adjustment">Adjustments</option>
              <option value="return">Returns In</option>
              <option value="damaged">Damaged</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Qty Change</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Reason / Reference</th>
                  <th className="px-4 py-3">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filteredMovements.map(m => {
                  const isPos = m.quantityChange > 0;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(m.createdAt, activeBusiness?.timezone)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-brand-navy">{m.productName}</td>
                      <td className="px-4 py-3">
                        <span className="capitalize font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                          {m.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          isPos ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isPos ? `+${m.quantityChange}` : m.quantityChange}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {m.quantityAfter}
                      </td>
                      <td className="px-4 py-3 text-brand-textMuted">
                        <span>{m.reason || '--'}</span>
                        {m.referenceId && (
                          <span className="font-mono text-[10px] ml-1.5 text-slate-400">
                            ({m.referenceId})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{m.createdByName || 'Admin'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={isAdjustOpen}
        onClose={() => setIsAdjustOpen(false)}
        title="Stock Adjustment & Audit"
      >
        <form onSubmit={handleConfirmAdjustment} className="space-y-4">
          <Select
            label="Select Product *"
            value={selectedProductId}
            onChange={e => setSelectedProductId(e.target.value)}
          >
            {products.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} (Current: {p.quantity} {p.unit || 'pcs'})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Adjustment Type"
              value={adjustmentType}
              onChange={e => setAdjustmentType(e.target.value as MovementType)}
            >
              <option value="adjustment">Manual Adjustment</option>
              <option value="damaged">Damaged / Expired</option>
              <option value="purchase">Stock In Receipt</option>
            </Select>

            <Input
              label="Quantity Change (+ or -) *"
              type="number"
              step="1"
              value={quantityChange}
              onChange={e => setQuantityChange(parseInt(e.target.value, 10) || 0)}
              required
            />
          </div>

          <Select
            label="Audit Reason *"
            value={reason}
            onChange={e => setReason(e.target.value)}
          >
            <option value="Physical count audit">Physical count audit</option>
            <option value="Damaged / broken in transit">Damaged / broken in transit</option>
            <option value="Expired batch removal">Expired batch removal</option>
            <option value="Supplier return / refund">Supplier return / refund</option>
            <option value="Internal store sample use">Internal store sample use</option>
            <option value="Other count correction">Other count correction</option>
          </Select>

          <Input
            label="Reference # / Notes"
            value={reference}
            onChange={e => setReference(e.target.value)}
            placeholder="e.g. AUDIT-2026-11 or note"
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-brand-border">
            <Button variant="outline" type="button" onClick={() => setIsAdjustOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Apply & Log Audit
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
