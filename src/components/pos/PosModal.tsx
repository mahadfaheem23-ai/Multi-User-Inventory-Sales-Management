import React, { useState, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, Printer, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Product, Customer, Sale } from '@/types';
import { productService } from '@/services/firebase/productService';
import { customerService } from '@/services/firebase/customerService';
import { salesService } from '@/services/firebase/salesService';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

interface PosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaleComplete?: (sale: Sale) => void;
}

interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export const PosModal: React.FC<PosModalProps> = ({ isOpen, onClose, onSaleComplete }) => {
  const { activeBusiness, currentUser, userProfile } = useAuth();
  const { success, error: toastError } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('walk_in');
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'bank_transfer' | 'other'>('cash');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  useEffect(() => {
    if (isOpen && activeBusiness) {
      loadData();
      setCart([]);
      setDiscount(0);
      setCompletedSale(null);
    }
  }, [isOpen, activeBusiness]);

  const loadData = async () => {
    if (!activeBusiness) return;
    try {
      const [pList, cList] = await Promise.all([
        productService.getProducts(activeBusiness.id),
        customerService.getCustomers(activeBusiness.id),
      ]);
      setProducts(pList.filter(p => p.isActive));
      setCustomers(cList);
    } catch (e) {
      console.error('Error loading POS data:', e);
    }
  };

  const addToCart = (product: Product) => {
    if (product.quantity <= 0) {
      toastError(`"${product.name}" is out of stock.`);
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) {
          toastError(`Cannot exceed available stock of ${product.quantity} units.`);
          return prev;
        }
        return prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: product.sellingPrice, discount: 0 }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(item => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty > item.product.quantity) {
              toastError(`Max available stock is ${item.product.quantity}.`);
              return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter(item => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  // Financial calculations
  const subtotal = cart.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const finalDiscount = Math.min(subtotal, Math.max(0, discount || 0));
  const taxRate = 0; // Tax configurable in settings
  const taxAmount = ((subtotal - finalDiscount) * taxRate) / 100;
  const grandTotal = subtotal - finalDiscount + taxAmount;

  const handleCompleteSale = async () => {
    if (!activeBusiness || !currentUser) return;
    if (cart.length === 0) {
      toastError('Cart is empty.');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedCust = customers.find(c => c.id === selectedCustomerId);
      const customerName = selectedCust ? selectedCust.name : 'Walk-in Customer';

      const sale = await salesService.completeSale(
        activeBusiness.id,
        {
          customerId: selectedCustomerId,
          customerName,
          items: cart.map(item => ({
            productId: item.product.id,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
          })),
          discount: finalDiscount,
          taxRate,
          paymentMethod,
          amountPaid: grandTotal,
          notes,
        },
        currentUser.uid,
        userProfile?.fullName || currentUser.email || 'Cashier'
      );

      setCompletedSale(sale);
      success(`Sale completed successfully! Invoice #${sale.saleNumber}`);
      if (onSaleComplete) onSaleComplete(sale);
    } catch (err: any) {
      toastError(err.message || 'Failed to complete sale.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredProducts = products.filter(
    p =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={completedSale ? 'Transaction Receipt' : 'Point of Sale (POS)'}
      size="xl"
    >
      {completedSale ? (
        // Printable Receipt View
        <div className="flex flex-col items-center">
          <div className="w-full max-w-sm p-6 bg-slate-50 border border-slate-200 rounded-card text-center mb-6 font-mono text-xs text-brand-textPrimary">
            <div className="text-sm font-bold text-brand-navy mb-1">{activeBusiness?.name}</div>
            <div className="text-[11px] text-brand-textMuted mb-3">
              {activeBusiness?.address || 'Store Location'} &bull; Tel: {activeBusiness?.phone || '--'}
            </div>
            <div className="border-t border-dashed border-slate-300 my-2" />
            <div className="flex justify-between text-left mb-1">
              <span>Invoice:</span>
              <span className="font-bold">{completedSale.saleNumber}</span>
            </div>
            <div className="flex justify-between text-left mb-1">
              <span>Date:</span>
              <span>{formatDateTime(completedSale.soldAt, activeBusiness?.timezone)}</span>
            </div>
            <div className="flex justify-between text-left mb-3">
              <span>Customer:</span>
              <span>{completedSale.customerName}</span>
            </div>
            <div className="border-t border-dashed border-slate-300 my-2" />

            {/* Receipt Table */}
            <table className="w-full text-left my-2 text-xs">
              <thead>
                <tr className="border-b border-slate-300">
                  <th className="py-1">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {completedSale.items?.map((item, idx) => (
                  <tr key={idx} className="border-b border-slate-100">
                    <td className="py-1 truncate max-w-[140px]">{item.productName}</td>
                    <td className="py-1 text-right">{item.quantity}</td>
                    <td className="py-1 text-right">
                      {formatCurrency(item.lineTotal, activeBusiness?.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-dashed border-slate-300 my-2" />
            <div className="flex justify-between font-bold text-sm text-brand-navy my-1">
              <span>Total:</span>
              <span>{formatCurrency(completedSale.total, activeBusiness?.currency)}</span>
            </div>
            <div className="flex justify-between text-xs text-brand-textMuted my-0.5">
              <span>Payment:</span>
              <span className="capitalize">{completedSale.items ? 'Cash' : 'Paid'}</span>
            </div>
            <div className="border-t border-dashed border-slate-300 my-2" />
            <div className="text-[10px] text-slate-400 mt-2">
              Thank you for your business! &bull; Stockwise System
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setCompletedSale(null);
                setCart([]);
                loadData();
              }}
            >
              Record Another Sale
            </Button>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        // POS Dual Pane
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 min-h-[500px]">
          {/* Left: Product Selector */}
          <div className="md:col-span-7 flex flex-col border-r border-brand-border pr-6">
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-brand-textMuted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search products or SKU..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-brand-border rounded-card outline-none focus:bg-white focus:border-brand-teal"
                autoFocus
              />
            </div>

            <div className="flex-1 overflow-y-auto max-h-[420px] grid grid-cols-2 gap-2.5 pr-1">
              {filteredProducts.map(product => {
                const isOutOfStock = product.quantity <= 0;
                return (
                  <div
                    key={product.id}
                    onClick={() => !isOutOfStock && addToCart(product)}
                    className={`p-3 rounded-card border text-left transition-all ${
                      isOutOfStock
                        ? 'opacity-40 cursor-not-allowed border-rose-200 bg-rose-50/20'
                        : 'cursor-pointer hover:border-brand-teal hover:shadow-xs bg-white border-brand-border'
                    }`}
                  >
                    <div className="font-semibold text-xs text-brand-navy truncate">
                      {product.name}
                    </div>
                    <div className="text-[10px] text-brand-textMuted font-mono mt-0.5">
                      {product.sku}
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                      <span className="font-bold text-xs text-brand-teal">
                        {formatCurrency(product.sellingPrice, activeBusiness?.currency)}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          isOutOfStock
                            ? 'bg-rose-100 text-rose-700'
                            : product.quantity <= product.lowStockThreshold
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {product.quantity} in stock
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Cart & Checkout Summary */}
          <div className="md:col-span-5 flex flex-col justify-between">
            <div>
              <div className="mb-3">
                <label className="text-xs font-semibold text-brand-navy block mb-1">
                  Customer
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={e => setSelectedCustomerId(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs bg-white border border-brand-border rounded-card outline-none focus:border-brand-teal"
                >
                  <option value="walk_in">Walk-in Customer</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cart List */}
              <div className="border border-brand-border rounded-card bg-slate-50 p-2.5 max-h-48 overflow-y-auto mb-3">
                {cart.length === 0 ? (
                  <div className="text-center py-6 text-xs text-brand-textMuted">
                    No items added yet. Click products on the left.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {cart.map(item => (
                      <div
                        key={item.product.id}
                        className="flex items-center justify-between text-xs bg-white p-2 rounded border border-brand-border"
                      >
                        <div className="flex-1 truncate mr-2">
                          <div className="font-medium text-brand-navy truncate">
                            {item.product.name}
                          </div>
                          <div className="text-[10px] text-brand-textMuted">
                            {formatCurrency(item.unitPrice, activeBusiness?.currency)} each
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => updateQuantity(item.product.id, -1)}
                            className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center hover:bg-slate-200"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-bold text-xs">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.product.id, 1)}
                            className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center hover:bg-slate-200"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => removeFromCart(item.product.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Calculations & Tender */}
            <div className="space-y-2 pt-2 border-t border-brand-border text-xs">
              <div className="flex justify-between text-brand-textSecondary">
                <span>Subtotal:</span>
                <span>{formatCurrency(subtotal, activeBusiness?.currency)}</span>
              </div>

              <div className="flex justify-between items-center text-brand-textSecondary">
                <span>Discount:</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={discount === 0 ? '' : discount}
                  onChange={e => setDiscount(e.target.value === '' ? 0 : parseFloat(e.target.value) || 0)}
                  className="w-20 h-7 px-2 text-right text-xs border border-brand-border rounded outline-none focus:border-brand-teal"
                />
              </div>

              <div className="flex justify-between items-center font-bold text-sm text-brand-navy pt-1 border-t border-brand-border">
                <span>Grand Total:</span>
                <span className="text-brand-teal">
                  {formatCurrency(grandTotal, activeBusiness?.currency)}
                </span>
              </div>

              {/* Payment Method Selector */}
              <div className="grid grid-cols-3 gap-1.5 pt-2">
                {(['cash', 'card', 'bank_transfer'] as const).map(method => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-1.5 px-2 rounded text-[11px] font-semibold capitalize border transition-all ${
                      paymentMethod === method
                        ? 'bg-brand-cyanLight text-brand-teal border-brand-teal'
                        : 'bg-white text-slate-600 border-brand-border hover:bg-slate-50'
                    }`}
                  >
                    {method.replace('_', ' ')}
                  </button>
                ))}
              </div>

              <Button
                className="w-full mt-3"
                size="md"
                disabled={cart.length === 0 || isSubmitting}
                isLoading={isSubmitting}
                onClick={handleCompleteSale}
              >
                Complete Sale & Deduct Stock
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
