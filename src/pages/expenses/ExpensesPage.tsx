import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { expenseService } from '@/services/firebase/expenseService';
import { Expense } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, formatDate } from '@/utils/formatters';
import {
  DollarSign,
  Plus,
  Search,
  Filter,
  Trash2,
  Calendar,
  CreditCard,
  PieChart
} from 'lucide-react';

const EXPENSE_CATEGORIES = [
  'Rent',
  'Utilities (Electricity/Gas/Water)',
  'Staff Salaries & Wages',
  'Transport & Fuel',
  'Marketing & Advertising',
  'Packaging & Supplies',
  'Maintenance & Repairs',
  'Taxes & Legal Fees',
  'Miscellaneous'
];

export const ExpensesPage: React.FC = () => {
  const { currentBusiness, activeBusiness, userProfile, currentUser } = useAuth();
  const business = currentBusiness || activeBusiness;
  const { showToast } = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);

  const loadExpenses = async () => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await expenseService.getExpenses(bizId, 100);
      setExpenses(data);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to load expenses', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [business?.id]);

  const openCreateModal = () => {
    setTitle('');
    setCategory(EXPENSE_CATEGORIES[0]);
    setAmount('');
    setPaymentMethod('Cash');
    setNotes('');
    setExpenseDate(new Date().toISOString().split('T')[0]);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    const userId = userProfile?.id || (currentUser as any)?.uid || 'owner';
    if (!bizId) {
      showToast('No active store selected', 'error');
      return;
    }

    const numAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numAmount) || numAmount <= 0) {
      showToast('Please provide a valid title and positive amount', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await expenseService.addExpense(
        bizId,
        {
          title: title.trim(),
          category,
          amount: numAmount,
          paymentMethod,
          notes: notes.trim(),
          expenseDate
        },
        userId
      );

      showToast('Expense recorded successfully', 'success');
      setIsModalOpen(false);
      loadExpenses();
    } catch (err: any) {
      showToast(err.message || 'Failed to record expense', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, expTitle: string) => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) return;
    if (!confirm(`Are you sure you want to delete expense "${expTitle}"?`)) return;

    try {
      await expenseService.deleteExpense(bizId, id);
      showToast('Expense deleted', 'success');
      loadExpenses();
    } catch (err: any) {
      showToast('Failed to delete expense', 'error');
    }
  };

  const filteredExpenses = expenses.filter((e) => {
    const matchesSearch =
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.notes && e.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory =
      selectedCategory === 'ALL' || e.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalExpenseSum = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Business Expenses</h1>
          <p className="text-sm text-gray-500">Track operating costs, utility bills, rent, and staff salaries</p>
        </div>
        <Button onClick={openCreateModal} leftIcon={<Plus className="w-4 h-4" />}>
          Record Expense
        </Button>
      </div>

      {/* Summary KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Filtered Expenses</p>
              <h3 className="text-2xl font-bold text-navy mt-1">
                {formatCurrency(totalExpenseSum, currentBusiness?.currency)}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-red-50 text-red-500 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-teal">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Entries Count</p>
              <h3 className="text-2xl font-bold text-navy mt-1">
                {filteredExpenses.length} <span className="text-sm font-normal text-gray-400">records</span>
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-teal/10 text-teal flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-cyan">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Categories Active</p>
              <h3 className="text-2xl font-bold text-navy mt-1">
                {new Set(expenses.map(e => e.category)).size}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-cyan/20 text-navy flex items-center justify-center">
              <PieChart className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-gray-100 pb-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search expense titles..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="w-full sm:w-56">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Filter expenses by category"
                  className="w-full text-sm rounded-lg border border-gray-300 py-2 px-3 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
                >
                  <option value="ALL">All Categories</option>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading expense vouchers...</div>
          ) : filteredExpenses.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<DollarSign className="w-6 h-6" />}
                title="No expenses found"
                description={
                  searchQuery || selectedCategory !== 'ALL'
                    ? 'No expense vouchers match your selected filters.'
                    : 'Track your first operational expense to get accurate net profit calculations.'
                }
                actionLabel={searchQuery || selectedCategory !== 'ALL' ? undefined : 'Record Expense'}
                onAction={searchQuery || selectedCategory !== 'ALL' ? undefined : openCreateModal}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Expense Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Payment Method</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-cyan-50/20 transition-colors">
                      <td className="py-3 px-4 text-xs text-gray-600 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>{formatDate(exp.expenseDate)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-navy">
                        {exp.title}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="info">{exp.category}</Badge>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {exp.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500 max-w-xs truncate">
                        {exp.notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-red-600">
                        {formatCurrency(exp.amount, currentBusiness?.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDelete(exp.id, exp.title)}
                          title="Delete expense"
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Record Expense Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Record Operating Expense"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Expense Title *"
            placeholder="e.g. Electricity Bill - October"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm rounded-lg border border-gray-300 py-2.5 px-3 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Amount (PKR) *"
              type="number"
              step="any"
              min="0.01"
              placeholder="e.g. 15000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full text-sm rounded-lg border border-gray-300 py-2.5 px-3 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Easypaisa / JazzCash">Easypaisa / JazzCash</option>
              </select>
            </div>

            <Input
              label="Date Incurred *"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Notes / Receipt Details
            </label>
            <textarea
              className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal resize-none"
              rows={2}
              placeholder="Reference # or receipt remarks..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              Save Expense Voucher
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
