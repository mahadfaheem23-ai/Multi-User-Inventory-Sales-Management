import React, { useState, useEffect } from 'react';
import { Plus, Search, Filter, Download, Upload, Edit2, Archive, ArrowUpDown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { productService, categoryService } from '@/services/firebase/productService';
import { Product, Category } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency } from '@/utils/formatters';

export const ProductsPage: React.FC = () => {
  const { activeBusiness, currentUser, userProfile, userRole, currentMember } = useAuth();
  const { success, error: toastError } = useToast();
  const isViewer = (userRole || currentMember?.role) === 'viewer';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [costPrice, setCostPrice] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(10);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [unit, setUnit] = useState('pcs');
  const [description, setDescription] = useState('');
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
      const [pList, cList] = await Promise.all([
        productService.getProducts(activeBusiness.id),
        categoryService.getCategories(activeBusiness.id),
      ]);
      setProducts(pList);
      setCategories(cList.filter(c => c.isActive));
      if (cList.length > 0 && !categoryId) {
        setCategoryId(cList[0].id);
      }
    } catch (err: any) {
      toastError('Failed to load products catalog.');
    } finally {
      setIsLoading(false);
    }
  };

  const openAddModal = () => {
    if (isViewer) return;
    setEditingProduct(null);
    setName('');
    setSku('');
    setBarcode('');
    setCostPrice(0);
    setSellingPrice(0);
    setQuantity(10);
    setLowStockThreshold(activeBusiness?.lowStockThreshold || 5);
    setUnit('pcs');
    setDescription('');
    if (categories.length > 0) {
      setCategoryId(categories[0].id);
    }
    setIsModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    if (isViewer) return;
    setEditingProduct(p);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setCategoryId(p.categoryId);
    setCostPrice(p.costPrice);
    setSellingPrice(p.sellingPrice);
    setQuantity(p.quantity);
    setLowStockThreshold(p.lowStockThreshold);
    setUnit(p.unit || 'pcs');
    setDescription(p.description || '');
    setIsModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer || !activeBusiness || !currentUser) return;
    if (!name.trim()) {
      toastError('Product name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingProduct) {
        await productService.updateProduct(activeBusiness.id, editingProduct.id, {
          name: name.trim(),
          sku: sku.trim(),
          barcode: barcode.trim(),
          categoryId,
          costPrice: Number(costPrice),
          sellingPrice: Number(sellingPrice),
          quantity: Number(quantity),
          lowStockThreshold: Number(lowStockThreshold),
          unit,
          description: description.trim(),
        });
        success(`Product "${name}" updated.`);
      } else {
        await productService.addProduct(
          activeBusiness.id,
          {
            name: name.trim(),
            sku: sku.trim() || `SKU-${Date.now().toString().slice(-6)}`,
            barcode: barcode.trim(),
            categoryId,
            costPrice: Number(costPrice),
            sellingPrice: Number(sellingPrice),
            quantity: Number(quantity),
            lowStockThreshold: Number(lowStockThreshold),
            unit,
            description: description.trim(),
            isActive: true,
          },
          currentUser.uid,
          userProfile?.fullName || currentUser.email || 'Admin'
        );
        success(`Product "${name}" created with opening stock.`);
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      toastError(err.message || 'Error saving product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleArchive = async (productId: string, productName: string) => {
    if (isViewer || !activeBusiness) return;
    if (confirm(`Are you sure you want to archive "${productName}"? Past sales records will be preserved.`)) {
      try {
        await productService.archiveProduct(activeBusiness.id, productId);
        success(`Product "${productName}" archived.`);
        loadData();
      } catch (err: any) {
        toastError('Failed to archive product.');
      }
    }
  };

  // CSV Export
  const handleExportCsv = () => {
    const headers = ['Name', 'SKU', 'Category', 'CostPrice', 'SellingPrice', 'Quantity', 'Threshold', 'Unit'];
    const rows = products.map(p => {
      const cat = categories.find(c => c.id === p.categoryId)?.name || 'General';
      return [
        `"${p.name.replace(/"/g, '""')}"`,
        p.sku,
        `"${cat}"`,
        p.costPrice,
        p.sellingPrice,
        p.quantity,
        p.lowStockThreshold,
        p.unit || 'pcs',
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stockwise_products_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    success('Products exported to CSV.');
  };

  // Filters
  const filteredProducts = products.filter(p => {
    if (!p.isActive) return false;
    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      (p.barcode && p.barcode.includes(search));

    if (!matchSearch) return false;
    if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
    if (selectedStatus === 'in_stock' && p.quantity <= p.lowStockThreshold) return false;
    if (selectedStatus === 'low_stock' && (p.quantity > p.lowStockThreshold || p.quantity === 0)) return false;
    if (selectedStatus === 'out_of_stock' && p.quantity > 0) return false;

    return true;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Products Catalog</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            Manage product pricing, SKU barcodes, inventory counts, and reorder levels
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
          {!isViewer && (
            <Button size="sm" onClick={openAddModal}>
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <Card>
        <div className="p-3.5 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-4 h-4 text-brand-textMuted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by name, SKU, or barcode..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-brand-border rounded-card outline-none focus:bg-white focus:border-brand-teal"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-brand-border rounded-card outline-none focus:border-brand-teal"
          >
            <option value="all">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-brand-border rounded-card outline-none focus:border-brand-teal"
          >
            <option value="all">All Stock Statuses</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </Card>

      {/* Products Table */}
      <Card>
        <div className="overflow-x-auto">
          {filteredProducts.length === 0 ? (
            <EmptyState
              title="No products found"
              description="No inventory products match your active search or filter parameters."
              actionText={isViewer ? undefined : 'Add New Product'}
              onAction={isViewer ? undefined : openAddModal}
            />
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Cost Price</th>
                  <th className="px-4 py-3 text-right">Selling Price</th>
                  <th className="px-4 py-3 text-right">Profit / Unit</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3">Status</th>
                  {!isViewer && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filteredProducts.map(p => {
                  const cat = categories.find(c => c.id === p.categoryId)?.name || 'General';
                  const profitUnit = Math.max(0, p.sellingPrice - p.costPrice);
                  const isOutOfStock = p.quantity <= 0;
                  const isLowStock = !isOutOfStock && p.quantity <= p.lowStockThreshold;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-semibold text-brand-navy">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded bg-brand-cyanLight text-brand-teal flex items-center justify-center font-bold text-xs uppercase flex-shrink-0">
                            {p.name.charAt(0)}
                          </div>
                          <span className="truncate max-w-[200px]">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">{p.sku}</td>
                      <td className="px-4 py-3 text-brand-textSecondary">{cat}</td>
                      <td className="px-4 py-3 text-right text-slate-500">
                        {formatCurrency(p.costPrice, activeBusiness?.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-brand-navy">
                        {formatCurrency(p.sellingPrice, activeBusiness?.currency)}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-medium">
                        +{formatCurrency(profitUnit, activeBusiness?.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">
                        {p.quantity} {p.unit || 'pcs'}
                      </td>
                      <td className="px-4 py-3">
                        {isOutOfStock ? (
                          <Badge variant="danger" dot>
                            Out of Stock
                          </Badge>
                        ) : isLowStock ? (
                          <Badge variant="warning" dot>
                            Low Stock
                          </Badge>
                        ) : (
                          <Badge variant="success" dot>
                            In Stock
                          </Badge>
                        )}
                      </td>
                      {!isViewer && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEditModal(p)}
                              className="p-1 rounded text-slate-500 hover:text-brand-teal hover:bg-slate-100"
                              title="Edit Product"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleArchive(p.id, p.name)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-slate-100"
                              title="Archive Product"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        size="lg"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Product Name *"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Arabica Coffee Beans 250g"
              required
              autoFocus
            />

            <Select
              label="Category"
              value={categoryId}
              onChange={e => setCategoryId(e.target.value)}
            >
              {categories.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              label="SKU Code"
              value={sku}
              onChange={e => setSku(e.target.value)}
              placeholder="e.g. COF-ARB-250"
            />
            <Input
              label="Barcode (Optional)"
              value={barcode}
              onChange={e => setBarcode(e.target.value)}
              placeholder="e.g. 890123456789"
            />
            <Input
              label="Unit of Measure"
              value={unit}
              onChange={e => setUnit(e.target.value)}
              placeholder="e.g. pcs, kg, box"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label={`Cost Price (${activeBusiness?.currency || 'PKR'}) *`}
              type="number"
              min="0"
              step="0.01"
              value={costPrice}
              onChange={e => setCostPrice(parseFloat(e.target.value) || 0)}
              required
            />
            <Input
              label={`Selling Price (${activeBusiness?.currency || 'PKR'}) *`}
              type="number"
              min="0"
              step="0.01"
              value={sellingPrice}
              onChange={e => setSellingPrice(parseFloat(e.target.value) || 0)}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Stock Quantity *"
              type="number"
              min="0"
              value={quantity}
              onChange={e => setQuantity(parseInt(e.target.value, 10) || 0)}
              required
            />
            <Input
              label="Low-Stock Alert Level *"
              type="number"
              min="1"
              value={lowStockThreshold}
              onChange={e => setLowStockThreshold(parseInt(e.target.value, 10) || 5)}
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-brand-border">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
