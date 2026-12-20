import React, { useState, useEffect } from 'react';
import { Truck, Plus, PackageCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { purchaseService, supplierService } from '@/services/firebase/purchaseService';
import { productService } from '@/services/firebase/productService';
import { Purchase, Supplier, Product } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export const PurchasesPage: React.FC = () => {
  const { activeBusiness, currentUser, userProfile } = useAuth();
  const { success, error: toastError } = useToast();

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // New PO State
  const [supplierId, setSupplierId] = useState('');
  const [lineItems, setLineItems] = useState<
    { productId: string; quantity: number; unitCost: number }[]
  >([]);
  const [discount, setDiscount] = useState<number>(0);
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (activeBusiness) {
      loadData();
    }
  }, [activeBusiness]);

  const loadData = async () => {
    if (!activeBusiness) return;
    setIsLoading(true);
    try {
      const [poList, sList, pList] = await Promise.all([
        purchaseService.getPurchases(activeBusiness.id),
        supplierService.getSuppliers(activeBusiness.id),
        productService.getProducts(activeBusiness.id),
      ]);
      setPurchases(poList);
      setSuppliers(sList);
      setProducts(pList.filter(p => p.isActive));

      if (sList.length > 0 && !supplierId) {
        setSupplierId(sList[0].id);
      }
      if (pList.length > 0 && lineItems.length === 0) {
        setLineItems([{ productId: pList[0].id, quantity: 10, unitCost: pList[0].costPrice }]);
      }
    } catch {
      toastError('Failed to load purchase orders.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddLineItem = () => {
    if (products.length > 0) {
      setLineItems(prev => [
        ...prev,
        { productId: products[0].id, quantity: 10, unitCost: products[0].costPrice },
      ]);
    }
  };

  const handleRemoveLineItem = (index: number) => {
    setLineItems(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !currentUser) return;
    if (lineItems.length === 0) {
      toastError('Purchase order must contain at least one item.');
      return;
    }

    const sup = suppliers.find(s => s.id === supplierId);
    if (!sup) {
      toastError('Please select a supplier.');
      return;
    }

    setIsSubmitting(true);
    try {
      await purchaseService.createPurchase(
        activeBusiness.id,
        {
          supplierId,
          supplierName: sup.name,
          items: lineItems.map(item => {
            const prod = products.find(p => p.id === item.productId);
            return {
              productId: item.productId,
              productName: prod?.name || 'Product',
              sku: prod?.sku || '',
              quantity: item.quantity,
              unitCost: item.unitCost,
            };
          }),
          discount,
          amountPaid,
        },
        currentUser.uid
      );

      success('Purchase Order created successfully.');
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      toastError(err.message || 'Error creating purchase order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceiveGoods = async (purchaseId: string) => {
    if (!activeBusiness || !currentUser) return;
    if (
      confirm(
        'Confirm receiving delivery? This will automatically increase product inventory counts and create immutable stock movement audit records.'
      )
    ) {
      try {
        await purchaseService.receivePurchase(
          activeBusiness.id,
          purchaseId,
          currentUser.uid,
          userProfile?.fullName || currentUser.email || 'Admin'
        );
        success('Goods marked as received! Product inventory has been updated.');
        loadData();
      } catch (err: any) {
        toastError(err.message || 'Failed to receive goods.');
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Purchase Orders</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            Order replenishment stock from suppliers and record warehouse inventory receipts
          </p>
        </div>

        <Button size="sm" onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>New Purchase Order</span>
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          {purchases.length === 0 ? (
            <EmptyState
              icon={<Truck className="w-6 h-6" />}
              title="No purchase orders"
              description="Create a purchase order to record inventory replenishment from suppliers."
              actionText="New Purchase Order"
              onAction={() => setIsModalOpen(true)}
            />
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-5 py-3">PO Number</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3 text-right">Total Cost</th>
                  <th className="px-4 py-3 text-right">Amount Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {purchases.map(po => (
                  <tr key={po.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-semibold text-brand-navy">{po.purchaseNumber}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(po.purchasedAt, activeBusiness?.timezone)}
                    </td>
                    <td className="px-4 py-3 font-medium text-brand-textPrimary">
                      {po.supplierName}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-brand-navy">
                      {formatCurrency(po.total, activeBusiness?.currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-medium">
                      {formatCurrency(po.amountPaid, activeBusiness?.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={po.status === 'received' ? 'success' : 'warning'}>
                        {po.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {po.status !== 'received' ? (
                        <Button
                          size="sm"
                          onClick={() => handleReceiveGoods(po.id)}
                          className="bg-emerald-600 hover:bg-emerald-700"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>Receive Stock</span>
                        </Button>
                      ) : (
                        <span className="text-slate-400 text-xs">Stock Added</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* New Purchase Order Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Purchase Order"
        size="lg"
      >
        <form onSubmit={handleCreatePO} className="space-y-4">
          <Select
            label="Select Supplier *"
            value={supplierId}
            onChange={e => setSupplierId(e.target.value)}
          >
            {suppliers.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>

          {/* Line items list */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-brand-navy block">Order Items *</label>
            {lineItems.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={item.productId}
                  onChange={e => {
                    const prod = products.find(p => p.id === e.target.value);
                    const newItems = [...lineItems];
                    newItems[idx].productId = e.target.value;
                    if (prod) newItems[idx].unitCost = prod.costPrice;
                    setLineItems(newItems);
                  }}
                  className="flex-1 h-9 px-2 text-xs border border-brand-border rounded outline-none"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={item.quantity === 0 ? '' : item.quantity}
                  onChange={e => {
                    const newItems = [...lineItems];
                    newItems[idx].quantity = e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0;
                    setLineItems(newItems);
                  }}
                  onBlur={() => {
                    if (item.quantity < 1) {
                      const newItems = [...lineItems];
                      newItems[idx].quantity = 1;
                      setLineItems(newItems);
                    }
                  }}
                  className="w-20 h-9 px-2 text-xs text-right border border-brand-border rounded outline-none"
                />

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Unit Cost"
                  value={item.unitCost === 0 ? '' : item.unitCost}
                  onChange={e => {
                    const newItems = [...lineItems];
                    newItems[idx].unitCost = e.target.value === '' ? 0 : parseFloat(e.target.value) || 0;
                    setLineItems(newItems);
                  }}
                  className="w-24 h-9 px-2 text-xs text-right border border-brand-border rounded outline-none"
                />

                {lineItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLineItem(idx)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    &times;
                  </button>
                )}
              </div>
            ))}

            <Button type="button" variant="outline" size="sm" onClick={handleAddLineItem}>
              + Add Another Item
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <Input
              label="Order Discount"
              type="number"
              min="0"
              value={discount}
              onChange={e => setDiscount(parseFloat(e.target.value) || 0)}
            />
            <Input
              label="Amount Paid to Supplier"
              type="number"
              min="0"
              value={amountPaid}
              onChange={e => setAmountPaid(parseFloat(e.target.value) || 0)}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-brand-border">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Create Purchase Order
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
