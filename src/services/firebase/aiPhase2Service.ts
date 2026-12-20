import { collection, doc, getDoc, getDocs, query, Timestamp, updateDoc, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions, isFirebaseConfigured } from './config';
import { DateFilterPreset } from '@/types/aiInsights';
import {
  PricingPolicy,
  PricingRecommendation,
  ProfitAndLossReport,
} from '@/types/aiPhase2';
import {
  calculateProfitAndLossAndLeakage,
  CalcExpenseInput,
  CalcMovementInput,
  CalcProductInput,
  DEFAULT_PRICING_POLICY,
  generatePricingRecommendations,
} from '@/utils/aiPhase2Calculations';
import { CalcReturnInput, CalcSaleInput, resolveDatePeriods } from '@/utils/aiCalculations';
import { mockStore } from '../mock/mockStore';
import { productService } from './productService';
import { auditService } from './auditService';

const POLICY_STORAGE_PREFIX = 'stockwise_pricing_policy_';

export const aiPhase2Service = {
  async getProfitAndLossReport(params: {
    businessId: string;
    currency: string;
    timezone: string;
    preset: DateFilterPreset;
    customStart?: string;
    customEnd?: string;
  }): Promise<ProfitAndLossReport> {
    if (!isFirebaseConfigured) {
      const sales = mockStore.getSales(params.businessId) as unknown as CalcSaleInput[];
      const returns = mockStore.getReturns(params.businessId) as unknown as CalcReturnInput[];
      const expenses = mockStore.getExpenses(params.businessId) as unknown as CalcExpenseInput[];
      const products = mockStore.getProducts(params.businessId) as unknown as CalcProductInput[];
      const movements = mockStore.getStockMovements(params.businessId) as unknown as CalcMovementInput[];
      const categories = mockStore.getCategories(params.businessId);

      return calculateProfitAndLossAndLeakage({
        ...params,
        sales,
        returns,
        expenses,
        products,
        movements,
        categories,
      });
    }

    try {
      const callable = httpsCallable<typeof params, Partial<ProfitAndLossReport>>(
        functions,
        'generateProfitAndLossAnalysis'
      );
      await callable(params);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (
        code.includes('unauthenticated') ||
        code.includes('permission-denied') ||
        code.includes('invalid-argument')
      ) {
        throw new Error(err?.message || 'Access denied or invalid request.');
      }
    }

    // Compute full breakdown & leakage report from authorized Firestore collections
    {
      const resolved = resolveDatePeriods(
        params.preset,
        params.timezone,
        params.customStart,
        params.customEnd
      );
      const qStart = Timestamp.fromDate(resolved.current.start);
      const qEnd = Timestamp.fromDate(resolved.current.end);

      const [salesSnap, returnsSnap, expensesSnap, productsSnap, movementsSnap, catsSnap] =
        await Promise.all([
          getDocs(
            query(
              collection(db, 'businesses', params.businessId, 'sales'),
              where('soldAt', '>=', qStart),
              where('soldAt', '<=', qEnd)
            )
          ),
          getDocs(
            query(
              collection(db, 'businesses', params.businessId, 'returns'),
              where('returnedAt', '>=', qStart),
              where('returnedAt', '<=', qEnd)
            )
          ),
          getDocs(
            query(
              collection(db, 'businesses', params.businessId, 'expenses'),
              where('expenseDate', '>=', qStart),
              where('expenseDate', '<=', qEnd)
            )
          ),
          getDocs(collection(db, 'businesses', params.businessId, 'products')),
          getDocs(
            query(
              collection(db, 'businesses', params.businessId, 'stockMovements'),
              where('createdAt', '>=', qStart),
              where('createdAt', '<=', qEnd)
            )
          ),
          getDocs(collection(db, 'businesses', params.businessId, 'categories')),
        ]);

      const sales = await Promise.all(
        salesSnap.docs.map(async (sDoc) => {
          const sData = sDoc.data();
          const itemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'sales', sDoc.id, 'items')
          );
          return {
            id: sDoc.id,
            ...sData,
            items: itemsSnap.docs.map((i) => i.data()),
          } as unknown as CalcSaleInput;
        })
      );

      const returns = await Promise.all(
        returnsSnap.docs.map(async (rDoc) => {
          const rData = rDoc.data();
          const itemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'returns', rDoc.id, 'items')
          );
          return {
            id: rDoc.id,
            ...rData,
            items: itemsSnap.docs.map((i) => i.data()),
          } as unknown as CalcReturnInput;
        })
      );

      const expenses = expensesSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcExpenseInput));
      const products = productsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcProductInput));
      const movements = movementsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcMovementInput));
      const categories = catsSnap.docs.map((d) => ({ id: d.id, name: String(d.data().name || 'General') }));

      return calculateProfitAndLossAndLeakage({
        ...params,
        sales,
        returns,
        expenses,
        products,
        movements,
        categories,
      });
    }
  },

  async getPricingPolicy(businessId: string): Promise<PricingPolicy> {
    if (!isFirebaseConfigured) {
      try {
        const raw = localStorage.getItem(`${POLICY_STORAGE_PREFIX}${businessId}`);
        if (raw) return { ...DEFAULT_PRICING_POLICY, ...JSON.parse(raw) };
      } catch {
        // ignore
      }
      return DEFAULT_PRICING_POLICY;
    }

    const snap = await getDoc(doc(db, 'businesses', businessId));
    if (snap.exists() && snap.data().pricingPolicy) {
      return { ...DEFAULT_PRICING_POLICY, ...snap.data().pricingPolicy };
    }
    return DEFAULT_PRICING_POLICY;
  },

  async savePricingPolicy(businessId: string, policy: PricingPolicy): Promise<void> {
    if (!isFirebaseConfigured) {
      localStorage.setItem(`${POLICY_STORAGE_PREFIX}${businessId}`, JSON.stringify(policy));
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId), {
      pricingPolicy: policy,
    });
  },

  async getPricingRecommendations(params: {
    businessId: string;
    timezone: string;
    policy: PricingPolicy;
  }): Promise<PricingRecommendation[]> {
    const resolved = resolveDatePeriods('last_30_days', params.timezone);
    let products: CalcProductInput[] = [];
    let sales: CalcSaleInput[] = [];

    if (!isFirebaseConfigured) {
      products = mockStore.getProducts(params.businessId) as unknown as CalcProductInput[];
      sales = mockStore.getSales(params.businessId) as unknown as CalcSaleInput[];
    } else {
      const qStart = Timestamp.fromDate(resolved.current.start);
      const qEnd = Timestamp.fromDate(resolved.current.end);
      const [prodsSnap, salesSnap] = await Promise.all([
        getDocs(collection(db, 'businesses', params.businessId, 'products')),
        getDocs(
          query(
            collection(db, 'businesses', params.businessId, 'sales'),
            where('soldAt', '>=', qStart),
            where('soldAt', '<=', qEnd)
          )
        ),
      ]);
      products = prodsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as CalcProductInput));
      sales = await Promise.all(
        salesSnap.docs.map(async (sDoc) => {
          const itemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'sales', sDoc.id, 'items')
          );
          return {
            id: sDoc.id,
            ...sDoc.data(),
            items: itemsSnap.docs.map((i) => i.data()),
          } as unknown as CalcSaleInput;
        })
      );
    }

    return generatePricingRecommendations({
      products,
      sales,
      policy: params.policy,
      periodStart: resolved.current.start,
      periodEnd: resolved.current.end,
    });
  },

  async applyPricingRecommendation(params: {
    businessId: string;
    productId: string;
    productName: string;
    oldPrice: number;
    newPrice: number;
    userId: string;
    userName: string;
    decision: 'accepted' | 'rejected';
  }): Promise<void> {
    if (params.decision === 'accepted') {
      await productService.updateProduct(params.businessId, params.productId, {
        sellingPrice: params.newPrice,
      });
    }

    await auditService.log(
      params.businessId,
      params.userId,
      params.userName,
      params.decision === 'accepted' ? 'pricing_recommendation_accepted' : 'pricing_recommendation_rejected',
      'product',
      params.productId,
      params.decision === 'accepted'
        ? `Accepted pricing recommendation for "${params.productName}": ${params.oldPrice} -> ${params.newPrice}`
        : `Rejected pricing recommendation for "${params.productName}" (kept ${params.oldPrice})`
    );
  },
};
