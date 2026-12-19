import React, { useState, useEffect } from 'react';
import { RotateCcw, Plus, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { returnService } from '@/services/firebase/returnService';
import { salesService } from '@/services/firebase/salesService';
import { SaleReturn, Sale, SaleItem } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export const ReturnsPage: React.FC = () => {
  const { activeBusiness, currentBusiness, currentUser, userProfile } = useAuth();
  const business = currentBusiness || activeBusiness;
  const { success, error: toastError } = useToast();

  const [returns, setReturns] = useState<SaleReturn[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Return Form State
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [returnItems, setReturnItems] = useState<
    { productId: string; productName: string; originalSaleItemId: string; quantity: number; refundAmount: number; restock: boolean }[]
  >([]);
  const [reason, setReason] = useState('Defective / Damaged Product');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [business?.id]);

  const loadData = async () => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [rList, sList] = await Promise.all([
        returnService.getReturns(bizId),
        salesService.getSales(bizId, 50),
      ]);
      setReturns(rList);
      setSales(sList.filter(s => s.status !== 'returned'));
    } catch {
      toastError('Failed to load returns.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaleSelect = async (saleId: string) => {
    setSelectedSaleId(saleId);
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId || !saleId) {
      setSelectedSale(null);
      setReturnItems([]);
      return;
    }

    try {
      const fullSale = await salesService.getSaleWithItems(bizId, saleId);
      setSelectedSale(fullSale);

      if (fullSale && fullSale.items && fullSale.items.length > 0) {
        setReturnItems(
          fullSale.items.map(item => ({
            productId: item.productId,
            productName: item.productName,
            originalSaleItemId: item.id || '',
            quantity: item.quantity || 1,
            refundAmount: item.lineTotal || (item.unitPrice * (item.quantity || 1)),
            restock: true,
          }))
        );
      } else if (fullSale) {
        setReturnItems([
          {
            productId: 'prod_general',
            productName: `${fullSale.saleNumber} - Order Items`,
            originalSaleItemId: 'item_1',
            quantity: 1,
            refundAmount: fullSale.total,
            restock: true,
          }
        ]);
      }
    } catch {
      toastError('Failed to load sale details.');
    }
  };

  const handleProcessReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    const userId = userProfile?.id || (currentUser as any)?.uid || 'owner';
    const userName = userProfile?.fullName || (currentUser as any)?.displayName || 'Admin';

    if (!bizId || !selectedSaleId) {
      toastError('Please choose a valid sales invoice.');
      return;
    }
    if (returnItems.length === 0) {
      toastError('Please select items to return.');
      return;
    }

    setIsSubmitting(true);
    try {
      await returnService.processReturn(
        bizId,
        {
          saleId: selectedSaleId,
          reason,
          items: returnItems,
        },
        userId,
        userName
      );

      success('Return processed and refund recorded.');
      setIsModalOpen(false);
      setSelectedSaleId('');
      setSelectedSale(null);
      setReturnItems([]);
      loadData();
    } catch (err: any) {
      toastError(err.message || 'Error processing return.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Sales Returns & Refunds</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            Process authorized customer returns, issue refunds, and restore sellable inventory
          </p>
        </div>

        <Button size="sm" onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Process Return</span>
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          {returns.length === 0 ? (
            <EmptyState
              icon={<RotateCcw className="w-6 h-6" />}
              title="No returns recorded"
              description="Customer returns and refund audit records will appear here."
              actionText="Process Return"
              onAction={() => setIsModalOpen(true)}
            />
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-5 py-3">Return #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Original Sale</th>
                  <th className="px-4 py-3">Return Reason</th>
                  <th className="px-4 py-3 text-right">Refund Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {returns.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-semibold text-brand-navy">{r.returnNumber}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(r.returnedAt, business?.timezone)}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-brand-teal">
                      {r.saleNumber || r.saleId}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.reason}</td>
                    <td className="px-4 py-3 text-right font-bold text-rose-700">
                      {formatCurrency(r.refundAmount, business?.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">Completed</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Process Return Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Process Sales Return"
        size="lg"
      >
        <form onSubmit={handleProcessReturn} className="space-y-4">
          <Select
            label="Select Original Sale *"
            value={selectedSaleId}
            onChange={e => handleSaleSelect(e.target.value)}
          >
            <option value="">-- Choose Sale Invoice --</option>
            {sales.map(s => (
              <option key={s.id} value={s.id}>
                {s.saleNumber} - {s.customerName || 'Walk-in'} (
                {formatCurrency(s.total, business?.currency)})
              </option>
            ))}
          </Select>

          {selectedSale && returnItems.length > 0 && (
            <div className="space-y-2 p-3 bg-slate-50 rounded border border-brand-border">
              <label className="text-xs font-semibold text-brand-navy block">
                Items to Return:
              </label>
              {returnItems.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs p-2 bg-white rounded border">
                  <div>
                    <div className="font-semibold text-brand-navy">{item.productName}</div>
                    <div className="text-[11px] text-slate-500">
                      Qty: {item.quantity} &bull; Refund: {formatCurrency(item.refundAmount, business?.currency)}
                    </div>
                  </div>

                  <label className="flex items-center gap-1.5 cursor-pointer text-xs text-brand-teal font-medium">
                    <input
                      type="checkbox"
                      checked={item.restock}
                      onChange={e => {
                        const newItems = [...returnItems];
                        newItems[idx].restock = e.target.checked;
                        setReturnItems(newItems);
                      }}
                      className="rounded text-brand-teal focus:ring-brand-teal"
                    />
                    <span>Restore Stock</span>
                  </label>
                </div>
              ))}
            </div>
          )}

          <Select
            label="Return Reason *"
            value={reason}
            onChange={e => setReason(e.target.value)}
          >
            <option value="Customer Changed Mind">Customer Changed Mind</option>
            <option value="Defective / Damaged Product">Defective / Damaged Product</option>
            <option value="Incorrect Item Sold">Incorrect Item Sold</option>
            <option value="Expired Product">Expired Product</option>
          </Select>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-brand-border">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting} disabled={!selectedSaleId}>
              Confirm Return & Refund
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
