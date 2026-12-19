import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supplierService } from '@/services/firebase/purchaseService';
import { Supplier } from '@/types';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/utils/formatters';
import {
  Truck,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle
} from 'lucide-react';

export const SuppliersPage: React.FC = () => {
  const { currentBusiness, activeBusiness } = useAuth();
  const business = currentBusiness || activeBusiness;
  const { showToast } = useToast();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const loadSuppliers = async () => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await supplierService.getSuppliers(bizId);
      setSuppliers(data);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to load suppliers', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, [business?.id]);

  const openCreateModal = () => {
    setEditingSupplier(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (s: Supplier) => {
    setEditingSupplier(s);
    setName(s.name);
    setPhone(s.phone || '');
    setEmail(s.email || '');
    setAddress(s.address || '');
    setNotes(s.notes || '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) {
      showToast('No active store selected', 'error');
      return;
    }

    if (!name.trim()) {
      showToast('Supplier name is required', 'error');
      return;
    }

    try {
      setSubmitting(true);
      if (editingSupplier) {
        await supplierService.updateSupplier(bizId, editingSupplier.id, {
          name: name.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        showToast('Supplier updated successfully', 'success');
      } else {
        await supplierService.addSupplier(bizId, {
          name: name.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          notes: notes.trim() || undefined,
          isActive: true,
        });
        showToast('Supplier created successfully', 'success');
      }
      setIsModalOpen(false);
      loadSuppliers();
    } catch (err: any) {
      showToast(err.message || 'Failed to save supplier', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (s: Supplier) => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) return;
    try {
      await supplierService.updateSupplier(bizId, s.id, {
        isActive: !s.isActive,
      });
      showToast(
        `Supplier ${s.isActive ? 'deactivated' : 'activated'}`,
        'success'
      );
      loadSuppliers();
    } catch (err: any) {
      showToast('Failed to update status', 'error');
    }
  };

  const handleDelete = async (s: Supplier) => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) return;
    if (!confirm(`Are you sure you want to delete supplier "${s.name}"?`)) return;

    try {
      await supplierService.deleteSupplier(bizId, s.id);
      showToast('Supplier deleted', 'success');
      loadSuppliers();
    } catch (err: any) {
      showToast('Failed to delete supplier', 'error');
    }
  };

  const filteredSuppliers = suppliers.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.phone && s.phone.includes(searchQuery)) ||
      (s.email && s.email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Suppliers Directory</h1>
          <p className="text-sm text-gray-500">
            Manage vendors, procurement contacts, and distributor agreements
          </p>
        </div>
        <Button onClick={openCreateModal} leftIcon={<Plus className="w-4 h-4" />}>
          Add Supplier
        </Button>
      </div>

      <Card>
        <CardHeader className="border-b border-gray-100 pb-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search vendors by name, phone, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <span className="text-xs text-gray-500 self-end sm:self-center font-medium">
              Total Vendors: <span className="text-navy font-bold">{suppliers.length}</span>
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading suppliers...</div>
          ) : filteredSuppliers.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Truck className="w-6 h-6" />}
                title="No suppliers found"
                description={
                  searchQuery
                    ? 'No vendor matches your filter.'
                    : 'Add your wholesalers and suppliers to easily create Purchase Orders.'
                }
                actionLabel={searchQuery ? undefined : 'Add First Supplier'}
                onAction={searchQuery ? undefined : openCreateModal}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Contact Info</th>
                    <th className="py-3 px-4">Address</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-4">Registered</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredSuppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-cyan-50/20 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-teal/10 text-teal flex items-center justify-center font-semibold text-sm">
                            <Truck className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-navy">{s.name}</p>
                            <span className="text-xs text-gray-400">ID: {s.id.substring(0, 8)}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={s.isActive ? 'success' : 'default'}>
                          {s.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-1 text-xs">
                          {s.phone && (
                            <div className="flex items-center gap-1.5 text-gray-600">
                              <Phone className="w-3.5 h-3.5 text-gray-400" />
                              <span>{s.phone}</span>
                            </div>
                          )}
                          {s.email && (
                            <div className="flex items-center gap-1.5 text-gray-600">
                              <Mail className="w-3.5 h-3.5 text-gray-400" />
                              <span>{s.email}</span>
                            </div>
                          )}
                          {!s.phone && !s.email && <span className="text-gray-400 italic">No contact details</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600 max-w-xs truncate">
                        {s.address ? (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="truncate">{s.address}</span>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500 max-w-xs truncate">
                        {s.notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {formatDate(s.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditModal(s)}
                            title="Edit Supplier"
                            className="p-1.5 text-gray-500 hover:text-teal hover:bg-teal/5 rounded transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleStatus(s)}
                            title={s.isActive ? 'Deactivate' : 'Activate'}
                            className="p-1.5 text-gray-500 hover:text-navy hover:bg-gray-100 rounded transition-colors"
                          >
                            {s.isActive ? (
                              <XCircle className="w-4 h-4 text-amber-500" />
                            ) : (
                              <CheckCircle className="w-4 h-4 text-teal" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDelete(s)}
                            title="Delete Supplier"
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Supplier Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSupplier ? 'Edit Supplier' : 'Register New Supplier'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Supplier / Company Name *"
            placeholder="e.g. Al-Madina Wholesale Distributors"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone Number"
              placeholder="e.g. 0321-9876543"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="e.g. sales@almadina.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Warehouse / Office Address
            </label>
            <textarea
              className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal resize-none"
              rows={2}
              placeholder="Warehouse #5, Industrial Area, Karachi..."
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Terms & Notes
            </label>
            <textarea
              className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal resize-none"
              rows={2}
              placeholder="30 days net credit, 5% cash discount on bulk orders..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              {editingSupplier ? 'Save Changes' : 'Register Supplier'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
