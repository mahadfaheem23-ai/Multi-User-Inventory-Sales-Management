import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Archive, Layers } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { categoryService } from '@/services/firebase/productService';
import { Category } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';

export const CategoriesPage: React.FC = () => {
  const { activeBusiness } = useAuth();
  const { success, error: toastError } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (activeBusiness) {
      loadCategories();
    }
  }, [activeBusiness]);

  const loadCategories = async () => {
    if (!activeBusiness) return;
    try {
      const list = await categoryService.getCategories(activeBusiness.id);
      setCategories(list.filter(c => c.isActive));
    } catch {
      toastError('Failed to load categories.');
    }
  };

  const openAddModal = () => {
    setEditingCategory(null);
    setName('');
    setDescription('');
    setIsModalOpen(true);
  };

  const openEditModal = (c: Category) => {
    setEditingCategory(c);
    setName(c.name);
    setDescription(c.description || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !name.trim()) return;

    setIsSubmitting(true);
    try {
      if (editingCategory) {
        await categoryService.updateCategory(activeBusiness.id, editingCategory.id, {
          name: name.trim(),
          description: description.trim(),
        });
        success(`Category "${name}" updated.`);
      } else {
        await categoryService.addCategory(activeBusiness.id, name.trim(), description.trim());
        success(`Category "${name}" created.`);
      }
      setIsModalOpen(false);
      loadCategories();
    } catch (err: any) {
      toastError(err.message || 'Error saving category.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleArchive = async (c: Category) => {
    if (!activeBusiness) return;

    // Safety check: prevent unsafe deletion if products still reference it
    const inUse = await categoryService.isCategoryInUse(activeBusiness.id, c.id);
    if (inUse) {
      toastError(
        `Cannot archive category "${c.name}": active products are currently assigned to this category. Please reassign products first.`
      );
      return;
    }

    if (confirm(`Are you sure you want to archive category "${c.name}"?`)) {
      try {
        await categoryService.archiveCategory(activeBusiness.id, c.id);
        success(`Category "${c.name}" archived.`);
        loadCategories();
      } catch {
        toastError('Failed to archive category.');
      }
    }
  };

  const filtered = categories.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Product Categories</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            Organize products into logical groups for stock counting and sales reporting
          </p>
        </div>

        <Button size="sm" onClick={openAddModal}>
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </Button>
      </div>

      <Card>
        <div className="p-3.5">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-brand-textMuted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search categories..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-brand-border rounded-card outline-none focus:bg-white focus:border-brand-teal"
            />
          </div>
        </div>

        <div className="overflow-x-auto border-t border-brand-border">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Layers className="w-6 h-6" />}
              title="No categories found"
              description="Create categories to group products in your inventory."
              actionText="Add First Category"
              onAction={openAddModal}
            />
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted uppercase font-semibold text-[11px]">
                <tr>
                  <th className="px-5 py-3">Category Name</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filtered.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-semibold text-brand-navy">{c.name}</td>
                    <td className="px-5 py-3 text-brand-textMuted">{c.description || '--'}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEditModal(c)}
                          className="p-1 rounded text-slate-500 hover:text-brand-teal"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleArchive(c)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Add / Edit Category Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCategory ? 'Edit Category' : 'Add New Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Category Name *"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Beverages & Syrups"
            required
            autoFocus
          />

          <Input
            label="Description (Optional)"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Short category note..."
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-brand-border">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingCategory ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
