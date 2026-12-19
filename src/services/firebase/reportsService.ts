import {
  collection,
  getDocs,
  query,
  where,
  Timestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { Sale, Expense, Product, SaleItem } from '@/types';
import { toDate } from '@/utils/formatters';
import { mockStore } from '../mock/mockStore';

export interface ReturnedProductItem {
  returnNumber: string;
  saleNumber: string;
  productId: string;
  productName: string;
  sku?: string;
  quantityReturned: number;
  refundAmount: number;
  reason: string;
  restocked: boolean;
  returnedAt: Date | string;
}

export interface FinancialReportData {
  grossSales: number;
  totalOrders: number;
  avgOrderValue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPct: number;
  totalExpenses: number;
  estimatedNetProfit: number;
  outstandingBalance: number;
  totalReturns?: number;
  returnedProfit?: number;
  topProducts: { productId?: string; name: string; revenue: number; quantity: number }[];
  returnedProducts?: ReturnedProductItem[];
  salesByDay: { date: string; sales: number; orders: number }[];
  expensesByCategory: { category: string; amount: number }[];
  paymentMethodTotals: { method: string; amount: number }[];
}

export const reportsService = {
  /**
   * Calculate financial and inventory metrics across a date range
   */
  async getFinancialReport(
    businessId: string,
    startDate: Date,
    endDate: Date
  ): Promise<FinancialReportData> {
    if (!isFirebaseConfigured) {
      const sales = mockStore.getSales(businessId);
      const expenses = mockStore.getExpenses(businessId);
      const prods = mockStore.getProducts(businessId);
      const returns = mockStore.getReturns(businessId);

      let rawGrossSales = 0;
      let totalCogs = 0;
      let outstandingBalance = 0;
      let totalOrders = 0;
      const salesByDayMap: Record<string, { sales: number; orders: number }> = {};
      const productStats: Record<string, { productId?: string; name: string; revenue: number; quantity: number }> = {};

      for (const sale of sales) {
        if (sale.status === 'voided') continue;

        const sDate = toDate(sale.soldAt);
        if (sDate < startDate || sDate > endDate) continue;

        totalOrders += 1;
        rawGrossSales += sale.total;
        outstandingBalance += sale.balanceDue || 0;

        let saleCogs = 0;
        if (sale.items && sale.items.length > 0) {
          for (const item of sale.items) {
            const itemQty = item.quantity || 1;
            const itemCost = item.unitCost || 0;
            saleCogs += itemCost * itemQty;

            const pKey = item.productName;
            if (!productStats[pKey]) {
              productStats[pKey] = {
                productId: item.productId,
                name: item.productName,
                revenue: 0,
                quantity: 0
              };
            }
            productStats[pKey].revenue += item.lineTotal || (item.unitPrice * itemQty);
            productStats[pKey].quantity += itemQty;
          }
        } else {
          saleCogs = sale.total * 0.65;
        }
        totalCogs += saleCogs;

        const dStr = sDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        if (!salesByDayMap[dStr]) salesByDayMap[dStr] = { sales: 0, orders: 0 };
        salesByDayMap[dStr].sales += sale.total;
        salesByDayMap[dStr].orders += 1;
      }

      // Calculate Returns & Deduct from Product Stats
      let totalReturnsAmount = 0;
      let returnedCogs = 0;
      const returnedProductsList: ReturnedProductItem[] = [];

      for (const ret of returns) {
        if (ret.status === 'cancelled') continue;

        const rDate = toDate(ret.returnedAt);
        if (rDate < startDate || rDate > endDate) continue;

        totalReturnsAmount += ret.refundAmount || 0;

        if (ret.items && ret.items.length > 0) {
          for (const item of ret.items) {
            const prod = prods.find((p) => p.id === item.productId || p.name === item.productName);
            const itemQty = item.quantity || 1;
            const unitCost = prod?.costPrice || ((item.refundAmount / Math.max(1, itemQty)) * 0.65);
            returnedCogs += unitCost * itemQty;

            // DEDUCT from productStats: Units Sold and Revenue Generated
            const pKey = item.productName || prod?.name;
            if (pKey && productStats[pKey]) {
              productStats[pKey].quantity = Math.max(0, productStats[pKey].quantity - itemQty);
              productStats[pKey].revenue = Math.max(0, productStats[pKey].revenue - (item.refundAmount || 0));
            }

            returnedProductsList.push({
              returnNumber: ret.returnNumber,
              saleNumber: ret.saleNumber || 'INV',
              productId: item.productId || prod?.id || 'PROD-N/A',
              productName: item.productName || prod?.name || 'Returned Product',
              sku: prod?.sku || '',
              quantityReturned: itemQty,
              refundAmount: item.refundAmount || 0,
              reason: ret.reason || 'Customer Return',
              restocked: item.restock !== false,
              returnedAt: rDate,
            });
          }
        } else {
          returnedCogs += (ret.refundAmount || 0) * 0.65;
        }
      }

      // Fallback for sales explicitly marked returned if not in returns collection
      for (const sale of sales) {
        if (sale.status === 'returned' && !returns.some(r => r.saleId === sale.id)) {
          const sDate = toDate(sale.soldAt);
          if (sDate >= startDate && sDate <= endDate) {
            totalReturnsAmount += sale.total;
            let saleCogs = 0;
            if (sale.items && sale.items.length > 0) {
              for (const item of sale.items) {
                const itemQty = item.quantity || 1;
                const prod = prods.find((p) => p.id === item.productId || p.name === item.productName);
                saleCogs += (item.unitCost || 0) * itemQty;

                // Deduct from productStats
                const pKey = item.productName;
                if (pKey && productStats[pKey]) {
                  productStats[pKey].quantity = Math.max(0, productStats[pKey].quantity - itemQty);
                  productStats[pKey].revenue = Math.max(0, productStats[pKey].revenue - (item.lineTotal || (item.unitPrice * itemQty)));
                }

                returnedProductsList.push({
                  returnNumber: `RET-${sale.saleNumber || 'LEGACY'}`,
                  saleNumber: sale.saleNumber || 'INV',
                  productId: item.productId || prod?.id || 'PROD-N/A',
                  productName: item.productName,
                  sku: prod?.sku || '',
                  quantityReturned: itemQty,
                  refundAmount: item.lineTotal || (item.unitPrice * itemQty),
                  reason: 'Customer Return',
                  restocked: true,
                  returnedAt: sDate,
                });
              }
            } else {
              saleCogs = sale.total * 0.65;
            }
            returnedCogs += saleCogs;
          }
        }
      }

      // Deduct returned value from Gross Sales and returned profit from Gross Profit
      const returnedProfit = Math.max(0, totalReturnsAmount - returnedCogs);
      const recognizedGrossSales = Math.max(0, rawGrossSales - totalReturnsAmount);
      const netCogs = Math.max(0, totalCogs - returnedCogs);
      const grossProfit = Math.max(0, recognizedGrossSales - netCogs);

      let totalExpenses = 0;
      const expCatMap: Record<string, number> = {};
      for (const exp of expenses) {
        const eDate = toDate(exp.expenseDate);
        if (eDate < startDate || eDate > endDate) continue;

        totalExpenses += exp.amount;
        expCatMap[exp.category] = (expCatMap[exp.category] || 0) + exp.amount;
      }

      const avgOrderValue = totalOrders > 0 ? recognizedGrossSales / totalOrders : 0;
      const grossMarginPct = recognizedGrossSales > 0 ? (grossProfit / recognizedGrossSales) * 100 : 0;
      const estimatedNetProfit = grossProfit - totalExpenses;

      const topProducts = Object.values(productStats)
        .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
        .slice(0, 10);

      return {
        grossSales: Number(recognizedGrossSales.toFixed(2)),
        totalOrders,
        avgOrderValue: Number(avgOrderValue.toFixed(2)),
        costOfGoodsSold: Number(netCogs.toFixed(2)),
        grossProfit: Number(grossProfit.toFixed(2)),
        grossMarginPct: Number(grossMarginPct.toFixed(1)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        estimatedNetProfit: Number(estimatedNetProfit.toFixed(2)),
        outstandingBalance: Number(outstandingBalance.toFixed(2)),
        totalReturns: Number(totalReturnsAmount.toFixed(2)),
        returnedProfit: Number(returnedProfit.toFixed(2)),
        topProducts,
        returnedProducts: returnedProductsList.sort(
          (a, b) => new Date(b.returnedAt).getTime() - new Date(a.returnedAt).getTime()
        ),
        salesByDay: Object.entries(salesByDayMap).map(([date, val]) => ({
          date,
          sales: val.sales,
          orders: val.orders,
        })),
        expensesByCategory: Object.entries(expCatMap).map(([category, amount]) => ({
          category,
          amount,
        })),
        paymentMethodTotals: [{ method: 'Cash', amount: recognizedGrossSales }],
      };
    }

    const startTimestamp = Timestamp.fromDate(startDate);
    const endTimestamp = Timestamp.fromDate(endDate);

    // 1. Fetch sales within range
    const salesQ = query(
      collection(db, 'businesses', businessId, 'sales'),
      where('soldAt', '>=', startTimestamp),
      where('soldAt', '<=', endTimestamp)
    );
    const salesSnap = await getDocs(salesQ);
    const sales = salesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Sale));

    // 2. Fetch expenses within range
    const expensesQ = query(
      collection(db, 'businesses', businessId, 'expenses'),
      where('expenseDate', '>=', startTimestamp),
      where('expenseDate', '<=', endTimestamp)
    );
    const expensesSnap = await getDocs(expensesQ);
    const expenses = expensesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Expense));

    // 3. Fetch returns within range
    const returnsQ = query(
      collection(db, 'businesses', businessId, 'returns'),
      where('returnedAt', '>=', startTimestamp),
      where('returnedAt', '<=', endTimestamp)
    );
    const returnsSnap = await getDocs(returnsQ);
    let totalReturnsAmount = 0;
    let returnedCogs = 0;
    const returnedProductsList: ReturnedProductItem[] = [];

    // Calculate Sales Metrics
    let rawGrossSales = 0;
    let totalCogs = 0;
    let outstandingBalance = 0;
    const paymentMethods: Record<string, number> = {};
    const productStats: Record<string, { productId?: string; name: string; revenue: number; quantity: number }> = {};
    const salesByDayMap: Record<string, { sales: number; orders: number }> = {};

    for (const sale of sales) {
      if (sale.status === 'voided') continue;

      rawGrossSales += sale.total;
      outstandingBalance += sale.balanceDue || 0;

      // Group by payment method
      const pMethod = sale.items ? 'Various' : 'Cash';
      paymentMethods[pMethod] = (paymentMethods[pMethod] || 0) + sale.amountPaid;

      // Group sales by day
      const dStr = toDate(sale.soldAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      if (!salesByDayMap[dStr]) {
        salesByDayMap[dStr] = { sales: 0, orders: 0 };
      }
      salesByDayMap[dStr].sales += sale.total;
      salesByDayMap[dStr].orders += 1;

      // Fetch items for accurate COGS snapshot
      try {
        const itemsSnap = await getDocs(
          collection(db, 'businesses', businessId, 'sales', sale.id, 'items')
        );
        for (const iDoc of itemsSnap.docs) {
          const item = iDoc.data() as SaleItem;
          totalCogs += (item.unitCost || 0) * (item.quantity || 1);

          if (!productStats[item.productName]) {
            productStats[item.productName] = {
              productId: item.productId,
              name: item.productName,
              revenue: 0,
              quantity: 0
            };
          }
          productStats[item.productName].revenue += item.lineTotal;
          productStats[item.productName].quantity += item.quantity;
        }
      } catch (err) {
        totalCogs += sale.total * 0.65;
      }
    }

    // Process returns in Firestore mode
    for (const rDoc of returnsSnap.docs) {
      const rData = rDoc.data();
      if (rData.status === 'cancelled') continue;
      const refAmt = Number(rData.refundAmount) || 0;
      totalReturnsAmount += refAmt;

      try {
        const rItemsSnap = await getDocs(
          collection(db, 'businesses', businessId, 'returns', rDoc.id, 'items')
        );
        for (const itemDoc of rItemsSnap.docs) {
          const item = itemDoc.data();
          const qReturned = Number(item.quantity) || 1;
          const iRefund = Number(item.refundAmount) || 0;
          const unitCost = Number(item.unitCost) || ((iRefund / Math.max(1, qReturned)) * 0.65);
          returnedCogs += unitCost * qReturned;

          // Deduct from productStats
          const pName = item.productName;
          if (pName && productStats[pName]) {
            productStats[pName].quantity = Math.max(0, productStats[pName].quantity - qReturned);
            productStats[pName].revenue = Math.max(0, productStats[pName].revenue - iRefund);
          }

          returnedProductsList.push({
            returnNumber: rData.returnNumber || 'RET',
            saleNumber: rData.saleNumber || '',
            productId: item.productId || 'PROD-N/A',
            productName: item.productName || 'Returned Item',
            sku: item.sku || '',
            quantityReturned: qReturned,
            refundAmount: iRefund,
            reason: rData.reason || 'Customer Return',
            restocked: item.restock !== false,
            returnedAt: toDate(rData.returnedAt || rData.createdAt),
          });
        }
      } catch {
        returnedCogs += refAmt * 0.65;
      }
    }

    // Deduct returns from Gross Sales & Gross Profit
    const returnedProfit = Math.max(0, totalReturnsAmount - returnedCogs);
    const recognizedGrossSales = Math.max(0, rawGrossSales - totalReturnsAmount);
    const netCogs = Math.max(0, totalCogs - returnedCogs);
    const grossProfit = Math.max(0, recognizedGrossSales - netCogs);

    const totalOrders = sales.length;
    const avgOrderValue = totalOrders > 0 ? recognizedGrossSales / totalOrders : 0;
    const grossMarginPct = recognizedGrossSales > 0 ? (grossProfit / recognizedGrossSales) * 100 : 0;

    // Calculate Expenses Metrics
    let totalExpenses = 0;
    const expenseCatMap: Record<string, number> = {};
    for (const exp of expenses) {
      totalExpenses += exp.amount;
      expenseCatMap[exp.category] = (expenseCatMap[exp.category] || 0) + exp.amount;
    }

    const estimatedNetProfit = grossProfit - totalExpenses;

    const topProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
      .slice(0, 10);

    const salesByDay = Object.entries(salesByDayMap).map(([date, val]) => ({
      date,
      sales: Number(val.sales.toFixed(2)),
      orders: val.orders,
    }));

    const expensesByCategory = Object.entries(expenseCatMap).map(([category, amount]) => ({
      category,
      amount,
    }));

    const paymentMethodTotals = Object.entries(paymentMethods).map(([method, amount]) => ({
      method,
      amount: Number(amount.toFixed(2)),
    }));

    return {
      grossSales: Number(recognizedGrossSales.toFixed(2)),
      totalOrders,
      avgOrderValue: Number(avgOrderValue.toFixed(2)),
      costOfGoodsSold: Number(netCogs.toFixed(2)),
      grossProfit: Number(grossProfit.toFixed(2)),
      grossMarginPct: Number(grossMarginPct.toFixed(1)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      estimatedNetProfit: Number(estimatedNetProfit.toFixed(2)),
      outstandingBalance: Number(outstandingBalance.toFixed(2)),
      totalReturns: Number(totalReturnsAmount.toFixed(2)),
      returnedProfit: Number(returnedProfit.toFixed(2)),
      topProducts,
      returnedProducts: returnedProductsList.sort(
        (a, b) => new Date(b.returnedAt).getTime() - new Date(a.returnedAt).getTime()
      ),
      salesByDay,
      expensesByCategory,
      paymentMethodTotals,
    };
  },
};
