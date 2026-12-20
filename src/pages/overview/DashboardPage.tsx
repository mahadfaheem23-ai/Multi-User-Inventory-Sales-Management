import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  ShoppingCart,
  TrendingUp,
  PackageCheck,
  AlertTriangle,
  Receipt,
  CreditCard,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import { reportsService, FinancialReportData } from '@/services/firebase/reportsService';
import { productService } from '@/services/firebase/productService';
import { salesService } from '@/services/firebase/salesService';
import { Product, Sale } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import { Link } from 'react-router-dom';

export const DashboardPage: React.FC = () => {
  const { activeBusiness, userRole, currentMember } = useAuth();
  const isOwnerOrAdmin = (userRole || currentMember?.role) === 'owner' || (userRole || currentMember?.role) === 'admin';
  const [dateRange, setDateRange] = useState<'today' | '7days' | '30days' | 'this_month'>('30days');
  const [report, setReport] = useState<FinancialReportData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (activeBusiness) {
      loadDashboard();
    }
  }, [activeBusiness, dateRange]);

  const loadDashboard = async () => {
    if (!activeBusiness) return;
    setIsLoading(true);

    const now = new Date();
    let startDate = new Date();

    if (dateRange === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    } else if (dateRange === '7days') {
      startDate.setDate(now.getDate() - 7);
    } else if (dateRange === '30days') {
      startDate.setDate(now.getDate() - 30);
    } else if (dateRange === 'this_month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    try {
      const [finData, pList, sList] = await Promise.all([
        reportsService.getFinancialReport(activeBusiness.id, startDate, now),
        productService.getProducts(activeBusiness.id),
        salesService.getSales(activeBusiness.id, 5),
      ]);

      setReport(finData);
      setProducts(pList);
      setRecentSales(sList);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const totalInStock = products.reduce((acc, p) => acc + (p.quantity || 0), 0);
  const lowStockProducts = products.filter(
    p => p.quantity <= p.lowStockThreshold && p.isActive
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Range Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-brand-navy">Dashboard Overview</h1>
          <p className="text-xs text-brand-textMuted mt-0.5">
            Key operational metrics and inventory valuation for {activeBusiness?.name}
          </p>
        </div>

        {/* Date Filter Tabs */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-card border border-brand-border self-start sm:self-auto text-xs">
          {(
            [
              { key: 'today', label: 'Today' },
              { key: '7days', label: 'Last 7 Days' },
              { key: '30days', label: 'Last 30 Days' },
              { key: 'this_month', label: 'This Month' },
            ] as const
          ).map(tab => (
            <button
              key={tab.key}
              onClick={() => setDateRange(tab.key)}
              className={`px-3 py-1.5 rounded-card font-medium transition-all ${
                dateRange === tab.key
                  ? 'bg-brand-teal text-white shadow-xs'
                  : 'text-brand-textSecondary hover:text-brand-navy'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards Grid (8 KPI metrics per Section 7) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Sales */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Total Sales</span>
              <div className="w-7 h-7 rounded bg-brand-cyanLight text-brand-teal flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-brand-navy">
              {formatCurrency(report?.grossSales, activeBusiness?.currency)}
            </div>
            <div className="text-[11px] text-brand-teal mt-1 flex items-center gap-1 font-medium">
              <span>{report?.totalOrders || 0} orders recorded</span>
            </div>
          </CardContent>
        </Card>

        {/* Gross Profit */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Gross Profit</span>
              <div className="w-7 h-7 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-emerald-700">
              {formatCurrency(report?.grossProfit, activeBusiness?.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {report?.grossMarginPct || 0}% Gross Margin
            </div>
          </CardContent>
        </Card>

        {/* Operating Expenses */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Expenses</span>
              <div className="w-7 h-7 rounded bg-rose-50 text-rose-600 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-rose-700">
              {formatCurrency(report?.totalExpenses, activeBusiness?.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Operating costs</div>
          </CardContent>
        </Card>

        {/* Estimated Net Profit */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Net Profit (Est.)</span>
              <div className="w-7 h-7 rounded bg-brand-cyan/30 text-brand-navy flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-brand-navy">
              {formatCurrency(report?.estimatedNetProfit, activeBusiness?.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Gross Profit &minus; Expenses</div>
          </CardContent>
        </Card>

        {/* Products In Stock */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">In Stock Units</span>
              <div className="w-7 h-7 rounded bg-slate-100 text-slate-600 flex items-center justify-center">
                <PackageCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-brand-navy">{totalInStock}</div>
            <div className="text-[11px] text-slate-500 mt-1">Across {products.length} products</div>
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card className={lowStockProducts.length > 0 ? 'border-amber-200 bg-amber-50/20' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Low-Stock Items</span>
              <div className="w-7 h-7 rounded bg-amber-100 text-amber-700 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-amber-800">{lowStockProducts.length} Items</div>
            <div className="text-[11px] text-amber-700 mt-1">Needs reordering</div>
          </CardContent>
        </Card>

        {/* Average Order Value */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Avg. Order Value</span>
              <div className="w-7 h-7 rounded bg-slate-100 text-slate-600 flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-brand-navy">
              {formatCurrency(report?.avgOrderValue, activeBusiness?.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Per transaction</div>
          </CardContent>
        </Card>

        {/* Outstanding Customer Balances */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-brand-textMuted mb-2">
              <span className="text-xs font-semibold">Outstanding Due</span>
              <div className="w-7 h-7 rounded bg-purple-50 text-purple-600 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
            </div>
            <div className="text-lg font-bold text-purple-900">
              {formatCurrency(report?.outstandingBalance, activeBusiness?.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Unpaid customer balances</div>
          </CardContent>
        </Card>
      </div>

      {/* AI Insights Summary Section */}
      {isOwnerOrAdmin && (
        <Card className="border-[#167D8D]/30 bg-gradient-to-r from-[#071B2B] to-[#0E314D] text-white">
          <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#B9E4E8]">
                  AI Business Analyst • Phase 1
                </span>
              </div>
              <h2 className="text-base font-bold text-white">
                Sales &amp; Profit Intelligence Ready
              </h2>
              <p className="text-xs text-slate-300">
                Inspect top-performing products, negative-margin alerts, discount impact, and Gemini executive recommendations.
              </p>
            </div>
            <Link
              to="/ai-insights"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#167D8D] hover:bg-[#126471] text-white text-xs font-semibold shrink-0 transition-colors"
            >
              <span>Open AI Insights</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sales Trend Line Chart */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Sales Trend Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            {report?.salesByDay && report.salesByDay.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={report.salesByDay}>
                    <defs>
                      <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#167D8D" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#167D8D" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <Tooltip
                      formatter={(val: any) => [
                        formatCurrency(val, activeBusiness?.currency),
                        'Revenue',
                      ]}
                      contentStyle={{
                        backgroundColor: '#071B2B',
                        color: '#fff',
                        borderRadius: '6px',
                        fontSize: '12px',
                        border: 'none',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#167D8D"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#salesGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-xs text-brand-textMuted text-center p-6">
                <p className="font-semibold text-brand-navy mb-1">No sales data for this period</p>
                <p>Record checkouts through the POS terminal to start seeing real revenue charts.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Best Selling Products */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Top Products</CardTitle>
          </CardHeader>
          <CardContent>
            {report?.topProducts && report.topProducts.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.topProducts} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      stroke="#475569"
                      fontSize={11}
                      width={90}
                      tickFormatter={val => (val.length > 12 ? `${val.slice(0, 10)}...` : val)}
                    />
                    <Tooltip
                      formatter={(val: any) => [
                        formatCurrency(val, activeBusiness?.currency),
                        'Revenue',
                      ]}
                    />
                    <Bar dataKey="revenue" fill="#167D8D" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-xs text-brand-textMuted text-center p-6">
                No product sales recorded yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dual Tables: Low Stock Reminders & Recent Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Low Stock Reminders */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>Low-Stock Alerts</span>
              {lowStockProducts.length > 0 && (
                <Badge variant="warning">{lowStockProducts.length} Reorder</Badge>
              )}
            </CardTitle>
            <Link to="/inventory" className="text-xs text-brand-teal font-semibold hover:underline">
              View All
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            {lowStockProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-brand-textMuted">
                All stock levels are above reorder thresholds.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted">
                  <tr>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5">SKU</th>
                    <th className="px-4 py-2.5 text-right">Available</th>
                    <th className="px-4 py-2.5 text-right">Threshold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {lowStockProducts.slice(0, 5).map(p => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-brand-navy">{p.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">{p.sku}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-bold text-amber-700">{p.quantity}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-400">{p.lowStockThreshold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {/* Recent Sales Table */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Sales</CardTitle>
            <Link to="/sales" className="text-xs text-brand-teal font-semibold hover:underline">
              All Sales
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            {recentSales.length === 0 ? (
              <div className="p-8 text-center text-xs text-brand-textMuted">
                No transactions recorded yet.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-brand-border text-brand-textMuted">
                  <tr>
                    <th className="px-4 py-2.5">Invoice #</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border">
                  {recentSales.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-brand-navy">{s.saleNumber}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(s.soldAt, activeBusiness?.timezone)}
                      </td>
                      <td className="px-4 py-3">{s.customerName || 'Walk-in'}</td>
                      <td className="px-4 py-3 text-right font-bold text-brand-teal">
                        {formatCurrency(s.total, activeBusiness?.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
