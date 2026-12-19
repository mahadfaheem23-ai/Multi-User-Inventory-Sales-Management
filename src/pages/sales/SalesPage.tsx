import React, { useState, useEffect } from 'react';
import { ShoppingCart, Search, Download, Eye, RotateCcw, Printer } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { salesService } from '@/services/firebase/salesService';
import { Sale } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import { Link } from 'react-router-dom';

export const SalesPage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { success, error: toastError } = useToast();

  const [sales, setSales] = useState<Sale[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (activeBusiness) {
      loadSales();
    }
  }, [activeBusiness]);

  const loadSales = async () => {
    if (!activeBusiness) return;
    setIsLoading(true);
    try {
      const list = await salesService.getSales(activeBusiness.id, 100);
      setSales(list);
    } catch {
      toastError('Failed to load sales history.');
    } finally {
      setIsLoading(false);
    }
  };

  const openSaleDetail = async (sale: Sale) => {
    if (!activeBusiness) return;
    try {
      const fullSale = await salesService.getSaleWithItems(activeBusiness.id, sale.id);
      setSelectedSale(fullSale || sale);
      setIsDetailModalOpen(true);
    } catch {
      setSelectedSale(sale);
      setIsDetailModalOpen(true);
    }
  };

  const handleExportCsv = () => {
    const headers = ['InvoiceNumber', 'Date', 'Customer', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Status'];
    const rows = sales.map(s => [
      s.saleNumber,
      `"${s.soldAt}"`,
      `"${s.customerName || 'Walk-in'}"`,
      s.subtotal,
      s.discount,
      s.tax,
      s.total,
      s.amountPaid,
      s.status,
    ].join(','));

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales_report_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    success('Sales records exported to CSV.');
  };

  const filtered = sales.filter(s => {
    const matchSearch =
      s.saleNumber.toLowerCase().includes(search.toLowerCase()) ||
      (s.customerName && s.customerName.toLowerCase().includes(search.toLowerCase()));

    if (!matchSearch) return false;
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Sales & Invoices</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            History of customer checkout transactions, invoice receipts, and payments
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
          <Link to="/returns">
            <Button variant="outline" size="sm">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Process Return</span>
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <div className="p-3.5 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 text-brand-textMuted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by invoice # or customer name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-brand-border rounded-card outline-none focus:bg-white focus:border-brand-teal"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-brand-border rounded-card outline-none focus:border-brand-teal"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="returned">Returned</option>
          </select>
        </div>

        <div className="overflow-x-auto border-t border-brand-border">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart className="w-6 h-6" />}
              title="No sales transactions found"
              description="Record sales using the Point of Sale (POS) button."
            />
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filtered.map(s => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-semibold text-brand-navy">{s.saleNumber}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(s.soldAt, activeBusiness?.timezone)}
                    </td>
                    <td className="px-4 py-3 font-medium text-brand-textPrimary">
                      {s.customerName || 'Walk-in Customer'}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">
                      {formatCurrency(s.subtotal, activeBusiness?.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-brand-navy">
                      {formatCurrency(s.total, activeBusiness?.currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-medium">
                      {formatCurrency(s.amountPaid, activeBusiness?.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-rose-700">
                      {s.balanceDue > 0 ? formatCurrency(s.balanceDue, activeBusiness?.currency) : '--'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          s.status === 'completed'
                            ? 'success'
                            : s.status === 'returned'
                            ? 'danger'
                            : 'neutral'
                        }
                      >
                        {s.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openSaleDetail(s)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Sale Detail & Printable Receipt Modal */}
      {selectedSale && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`Invoice ${selectedSale.saleNumber}`}
          size="md"
        >
          <div className="space-y-4 text-xs font-mono">
            <div className="p-4 bg-slate-50 border rounded-card space-y-1 text-slate-700">
              <div className="flex justify-between font-bold text-brand-navy text-sm">
                <span>{activeBusiness?.name}</span>
                <span>{selectedSale.saleNumber}</span>
              </div>
              <div className="text-[11px] text-brand-textMuted">
                {formatDateTime(selectedSale.soldAt, activeBusiness?.timezone)}
              </div>
              <div className="text-xs pt-1">
                <strong>Customer:</strong> {selectedSale.customerName || 'Walk-in Customer'}
              </div>
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-brand-textMuted">
                  <th className="py-1 text-left">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Price</th>
                  <th className="py-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedSale.items?.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5">{item.productName}</td>
                    <td className="py-1.5 text-right">{item.quantity}</td>
                    <td className="py-1.5 text-right">
                      {formatCurrency(item.unitPrice, activeBusiness?.currency)}
                    </td>
                    <td className="py-1.5 text-right font-bold">
                      {formatCurrency(item.lineTotal, activeBusiness?.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatCurrency(selectedSale.subtotal, activeBusiness?.currency)}</span>
              </div>
              {selectedSale.discount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount:</span>
                  <span>-{formatCurrency(selectedSale.discount, activeBusiness?.currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-brand-navy pt-1 border-t">
                <span>Grand Total:</span>
                <span>{formatCurrency(selectedSale.total, activeBusiness?.currency)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Amount Paid:</span>
                <span>{formatCurrency(selectedSale.amountPaid, activeBusiness?.currency)}</span>
              </div>
              {selectedSale.balanceDue > 0 && (
                <div className="flex justify-between text-rose-700 font-bold">
                  <span>Balance Due:</span>
                  <span>{formatCurrency(selectedSale.balanceDue, activeBusiness?.currency)}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </Button>
              <Button size="sm" onClick={() => setIsDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
