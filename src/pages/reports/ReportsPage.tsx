import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { reportsService, FinancialReportData } from '@/services/firebase/reportsService';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate } from '@/utils/formatters';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';
import {
  FileText,
  Download,
  Printer,
  Calendar,
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Percent,
  PieChart as PieIcon,
  RotateCcw
} from 'lucide-react';

type DatePreset = 'today' | '7days' | '30days' | 'thisMonth' | 'lastMonth' | 'custom';

export const ReportsPage: React.FC = () => {
  const { currentBusiness, activeBusiness } = useAuth();
  const business = currentBusiness || activeBusiness;
  const { showToast } = useToast();

  const [preset, setPreset] = useState<DatePreset>('30days');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<FinancialReportData | null>(null);

  const calculateDates = (selectedPreset: DatePreset): { start: Date; end: Date } => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();

    if (selectedPreset === 'today') {
      start.setHours(0, 0, 0, 0);
    } else if (selectedPreset === '7days') {
      start.setDate(end.getDate() - 7);
      start.setHours(0, 0, 0, 0);
    } else if (selectedPreset === '30days') {
      start.setDate(end.getDate() - 30);
      start.setHours(0, 0, 0, 0);
    } else if (selectedPreset === 'thisMonth') {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
    } else if (selectedPreset === 'lastMonth') {
      start.setMonth(start.getMonth() - 1);
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setDate(0); // last day of previous month
      end.setHours(23, 59, 59, 999);
    } else if (selectedPreset === 'custom' && customStart && customEnd) {
      const s = new Date(customStart);
      s.setHours(0, 0, 0, 0);
      const e = new Date(customEnd);
      e.setHours(23, 59, 59, 999);
      return { start: s, end: e };
    }

    return { start, end };
  };

  const loadReport = async () => {
    const bizId = business?.id || localStorage.getItem('stockwise_active_business_id');
    if (!bizId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const { start, end } = calculateDates(preset);
      const data = await reportsService.getFinancialReport(bizId, start, end);
      setReport(data);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to generate financial report', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [business?.id, preset, customStart, customEnd]);

  const handleExportCSV = () => {
    if (!report) return;
    const rows = [
      ['Metric', 'Value'],
      ['Gross Sales', `${report.grossSales}`],
      ['Total Orders', `${report.totalOrders}`],
      ['Average Order Value', `${report.avgOrderValue}`],
      ['Cost of Goods Sold (COGS)', `${report.costOfGoodsSold}`],
      ['Gross Profit', `${report.grossProfit}`],
      ['Gross Margin %', `${report.grossMarginPct}%`],
      ['Total Operating Expenses', `${report.totalExpenses}`],
      ['Estimated Net Profit', `${report.estimatedNetProfit}`],
      ['Outstanding Balance (Receivables)', `${report.outstandingBalance}`],
      [],
      ['Product Name', 'Units Sold', 'Revenue Generated'],
      ...report.topProducts.map((p) => [p.name, `${p.quantity}`, `${p.revenue}`]),
      [],
      ['Returned Product', 'Product ID', 'Units Returned', 'Refund Amount', 'Reason'],
      ...(report.returnedProducts || []).map((r) => [r.productName, r.productId, `${r.quantityReturned}`, `${r.refundAmount}`, r.reason]),
      [],
      ['Expense Category', 'Amount Incurred'],
      ...report.expensesByCategory.map((e) => [e.category, `${e.amount}`])
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `financial-report-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Financial & Sales Intelligence</h1>
          <p className="text-sm text-gray-500">P&L statements, COGS analysis, and margin breakdown</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Preset Buttons */}
          <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1 text-xs font-semibold shadow-sm">
            {(['today', '7days', '30days', 'thisMonth', 'lastMonth'] as DatePreset[]).map((p) => (
              <button
                key={p}
                onClick={() => setPreset(p)}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  preset === p
                    ? 'bg-teal text-white shadow-sm'
                    : 'text-gray-600 hover:text-navy hover:bg-gray-100'
                }`}
              >
                {p === 'today'
                  ? 'Today'
                  : p === '7days'
                  ? '7 Days'
                  : p === '30days'
                  ? '30 Days'
                  : p === 'thisMonth'
                  ? 'This Month'
                  : 'Last Month'}
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={() => window.print()} leftIcon={<Printer className="w-4 h-4" />}>
            Print
          </Button>

          <Button variant="outline" size="sm" onClick={handleExportCSV} leftIcon={<Download className="w-4 h-4" />}>
            Export CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="p-16 text-center text-gray-500">Compiling financial ledgers...</div>
      ) : !report ? (
        <div className="p-16 text-center text-gray-500">No ledger entries available for this period.</div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-t-4 border-t-teal">
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Gross Sales</span>
                    <h3 className="text-2xl font-bold text-navy mt-1">
                      {formatCurrency(report.grossSales, currentBusiness?.currency)}
                    </h3>
                  </div>
                  <div className="p-2 bg-teal/10 text-teal rounded-lg">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Across <span className="font-semibold text-navy">{report.totalOrders}</span> orders (Avg {formatCurrency(report.avgOrderValue, currentBusiness?.currency)})
                </p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-t-cyan">
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Gross Profit</span>
                    <h3 className="text-2xl font-bold text-navy mt-1">
                      {formatCurrency(report.grossProfit, currentBusiness?.currency)}
                    </h3>
                  </div>
                  <div className="p-2 bg-cyan/20 text-navy rounded-lg">
                    <Percent className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Margin: <span className="font-semibold text-teal">{report.grossMarginPct}%</span> of sales
                </p>
              </CardContent>
            </Card>

            <Card className="border-t-4 border-t-red-400">
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Expenses</span>
                    <h3 className="text-2xl font-bold text-navy mt-1">
                      {formatCurrency(report.totalExpenses, currentBusiness?.currency)}
                    </h3>
                  </div>
                  <div className="p-2 bg-red-50 text-red-500 rounded-lg">
                    <DollarSign className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Operational overheads & bills
                </p>
              </CardContent>
            </Card>

            <Card className={`border-t-4 ${report.estimatedNetProfit >= 0 ? 'border-t-emerald-500' : 'border-t-red-600'}`}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Estimated Net Profit</span>
                    <h3 className={`text-2xl font-bold mt-1 ${report.estimatedNetProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {formatCurrency(report.estimatedNetProfit, currentBusiness?.currency)}
                    </h3>
                  </div>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                    <FileText className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Receivables Due: {formatCurrency(report.outstandingBalance, currentBusiness?.currency)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Statement of Profit & Loss Table */}
          <Card>
            <CardHeader className="border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-bold text-navy flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal" />
                Statement of Profit & Loss Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-gray-100">
                  <tr className="bg-gray-50/50">
                    <td className="py-3 px-6 font-semibold text-navy">Gross Revenue (Recognized Sales)</td>
                    <td className="py-3 px-6 text-right font-bold text-navy">
                      {formatCurrency(report.grossSales, business?.currency)}
                    </td>
                  </tr>
                  {report.totalReturns && report.totalReturns > 0 ? (
                    <tr>
                      <td className="py-3 px-6 text-gray-600 pl-10">Less: Sales Returns & Customer Refunds</td>
                      <td className="py-3 px-6 text-right text-rose-600 font-medium">
                        - {formatCurrency(report.totalReturns, business?.currency)}
                      </td>
                    </tr>
                  ) : null}
                  <tr>
                    <td className="py-3 px-6 text-gray-600 pl-10">Less: Cost of Goods Sold (COGS / Product Cost)</td>
                    <td className="py-3 px-6 text-right text-red-600">
                      - {formatCurrency(report.costOfGoodsSold, business?.currency)}
                    </td>
                  </tr>
                  <tr className="bg-cyan-50/30">
                    <td className="py-3 px-6 font-bold text-teal">Gross Operating Profit</td>
                    <td className="py-3 px-6 text-right font-bold text-teal">
                      {formatCurrency(report.grossProfit, business?.currency)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-6 text-gray-600 pl-10">Less: Total Operating Expenses (Rent, Utilities, etc.)</td>
                    <td className="py-3 px-6 text-right text-red-600">
                      - {formatCurrency(report.totalExpenses, business?.currency)}
                    </td>
                  </tr>
                  <tr className="bg-gray-100 font-bold">
                    <td className="py-3 px-6 text-navy">Estimated Net Income (Profit / Loss)</td>
                    <td className={`py-3 px-6 text-right text-base ${report.estimatedNetProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {formatCurrency(report.estimatedNetProfit, business?.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Trend */}
            <Card>
              <CardHeader className="border-b border-gray-100 pb-3">
                <CardTitle className="text-sm font-semibold text-navy">Daily Sales Timeline</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {report.salesByDay.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-sm text-gray-400">
                    No transactions recorded in this window
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={report.salesByDay}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(value: any) => [
                            formatCurrency(Number(value), currentBusiness?.currency),
                            'Sales'
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey="sales"
                          stroke="#167D8D"
                          strokeWidth={2}
                          dot={{ r: 3, fill: '#167D8D' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Expenses By Category */}
            <Card>
              <CardHeader className="border-b border-gray-100 pb-3">
                <CardTitle className="text-sm font-semibold text-navy">Expenses by Category</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {report.expensesByCategory.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-sm text-gray-400">
                    No expense vouchers recorded in this window
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.expensesByCategory}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(value: any) => [
                            formatCurrency(Number(value), currentBusiness?.currency),
                            'Expense'
                          ]}
                        />
                        <Bar dataKey="amount" fill="#071B2B" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Top Selling Products Table */}
          <Card>
            <CardHeader className="border-b border-gray-100 pb-3">
              <CardTitle className="text-sm font-semibold text-navy">Top Revenue Generating Products</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {report.topProducts.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-400">No product item data found.</div>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
                      <th className="py-2.5 px-4">Product Name</th>
                      <th className="py-2.5 px-4 text-center">Units Sold</th>
                      <th className="py-2.5 px-4 text-right">Revenue Generated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {report.topProducts.map((p, idx) => (
                      <tr key={idx} className="hover:bg-cyan-50/20">
                        <td className="py-3 px-4 font-medium text-navy">
                          <div>
                            <span className="font-semibold">{p.name}</span>
                            {p.productId && (
                              <span className="block text-[11px] text-gray-400 font-mono">ID: {p.productId}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-semibold text-gray-700">{p.quantity}</td>
                        <td className="py-3 px-4 text-right font-bold text-teal">
                          {formatCurrency(p.revenue, business?.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          {/* Returned Products Summary Table */}
          <Card>
            <CardHeader className="border-b border-gray-100 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-navy flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-rose-600" />
                  <span>Returned Products & Audit Log</span>
                </CardTitle>
                <p className="text-xs text-gray-400 mt-0.5">
                  Breakdown of returned items, product IDs, units deducted, and refunded totals
                </p>
              </div>
              {report.returnedProducts && report.returnedProducts.length > 0 && (
                <Badge variant="danger">
                  {report.returnedProducts.reduce((sum, r) => sum + r.quantityReturned, 0)} Units Returned
                </Badge>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {!report.returnedProducts || report.returnedProducts.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-400">
                  No product returns recorded in this date range.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
                        <th className="py-2.5 px-4">Product Name</th>
                        <th className="py-2.5 px-4">Product ID</th>
                        <th className="py-2.5 px-4 text-center">Units Returned</th>
                        <th className="py-2.5 px-4">Return Reason</th>
                        <th className="py-2.5 px-4">Stock Status</th>
                        <th className="py-2.5 px-4 text-right">Refund Amount</th>
                        <th className="py-2.5 px-4 text-right">Return Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {report.returnedProducts.map((retItem, idx) => (
                        <tr key={idx} className="hover:bg-rose-50/20 transition-colors">
                          <td className="py-3 px-4 font-semibold text-navy">
                            {retItem.productName}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-500">
                            {retItem.productId} {retItem.sku ? `(${retItem.sku})` : ''}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              -{retItem.quantityReturned}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {retItem.reason}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {retItem.restocked ? (
                              <span className="text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                                Restocked
                              </span>
                            ) : (
                              <span className="text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                                Damaged / Discarded
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-rose-600">
                            {formatCurrency(retItem.refundAmount, business?.currency)}
                          </td>
                          <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                            {formatDate(retItem.returnedAt, business?.timezone)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};
