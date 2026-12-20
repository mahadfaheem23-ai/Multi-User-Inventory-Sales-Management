import { httpsCallable } from 'firebase/functions';
import { collection, getDocs, query, Timestamp, where } from 'firebase/firestore';
import { db, functions, isFirebaseConfigured } from './config';
import {
  DateFilterPreset,
  Phase1InsightsResponse,
} from '@/types/aiInsights';
import {
  calculatePhase1Insights,
  CalcReturnInput,
  CalcSaleInput,
  resolveDatePeriods,
} from '@/utils/aiCalculations';
import { mockStore } from '../mock/mockStore';

export interface FetchPhase1InsightsParams {
  businessId: string;
  currency: string;
  timezone: string;
  preset: DateFilterPreset;
  customStart?: string;
  customEnd?: string;
  forceRefresh?: boolean;
}

export const aiInsightsService = {
  async generatePhase1Insights(params: FetchPhase1InsightsParams): Promise<Phase1InsightsResponse> {
    if (!isFirebaseConfigured) {
      const sales = mockStore.getSales(params.businessId) as unknown as CalcSaleInput[];
      const returns = mockStore.getReturns(params.businessId) as unknown as CalcReturnInput[];
      const metrics = calculatePhase1Insights({
        businessId: params.businessId,
        currency: params.currency,
        timezone: params.timezone,
        preset: params.preset,
        customStart: params.customStart,
        customEnd: params.customEnd,
        sales,
        returns,
      });

      const nowIso = new Date().toISOString();
      return {
        metrics,
        aiSummary: null,
        aiStatus: metrics.eligibleOrdersCount === 0 ? 'skipped_empty' : 'unavailable',
        aiMessage:
          metrics.eligibleOrdersCount === 0
            ? 'No eligible sales recorded in the selected period.'
            : 'Interactive Demo Mode: showing verified deterministic metrics. Deploy Firebase Cloud Functions with GEMINI_API_KEY for live Gemini narrative summaries.',
        generatedAt: nowIso,
        dataAsOf: nowIso,
        cached: false,
      };
    }

    // 1. Call authenticated Firebase Cloud Function
    try {
      const callable = httpsCallable<
        {
          businessId: string;
          preset: DateFilterPreset;
          customStart?: string;
          customEnd?: string;
          forceRefresh?: boolean;
        },
        Phase1InsightsResponse
      >(functions, 'generateBusinessInsights');

      const result = await callable({
        businessId: params.businessId,
        preset: params.preset,
        customStart: params.customStart,
        customEnd: params.customEnd,
        forceRefresh: params.forceRefresh,
      });

      return result.data;
    } catch (err: any) {
      const code = String(err?.code || '');
      // Never swallow auth, permission, validation, or rate-limit errors
      if (
        code.includes('unauthenticated') ||
        code.includes('permission-denied') ||
        code.includes('invalid-argument') ||
        code.includes('resource-exhausted')
      ) {
        throw new Error(err?.message || 'Access denied or invalid request.');
      }

      // If Cloud Function is not deployed yet / unreachable, fall back to deterministic Firestore calculation
      const resolved = resolveDatePeriods(
        params.preset,
        params.timezone,
        params.customStart,
        params.customEnd
      );
      const qStart = Timestamp.fromDate(resolved.previous.start);
      const qEnd = Timestamp.fromDate(resolved.current.end);

      const [salesSnap, returnsSnap] = await Promise.all([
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
      ]);

      const sales: CalcSaleInput[] = await Promise.all(
        salesSnap.docs.map(async (sDoc) => {
          const sData = sDoc.data();
          const itemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'sales', sDoc.id, 'items')
          );
          const items = itemsSnap.docs.map((iDoc) => iDoc.data() as any);
          return {
            id: sDoc.id,
            saleNumber: sData.saleNumber,
            status: sData.status,
            subtotal: sData.subtotal,
            discount: sData.discount,
            tax: sData.tax,
            total: sData.total,
            soldAt: sData.soldAt,
            items,
          };
        })
      );

      const returns: CalcReturnInput[] = await Promise.all(
        returnsSnap.docs.map(async (rDoc) => {
          const rData = rDoc.data();
          const rItemsSnap = await getDocs(
            collection(db, 'businesses', params.businessId, 'returns', rDoc.id, 'items')
          );
          const items = rItemsSnap.docs.map((iDoc) => iDoc.data() as any);
          return {
            id: rDoc.id,
            saleId: rData.saleId,
            status: rData.status,
            refundAmount: rData.refundAmount,
            returnedAt: rData.returnedAt,
            items,
          };
        })
      );

      const metrics = calculatePhase1Insights({
        businessId: params.businessId,
        currency: params.currency,
        timezone: params.timezone,
        preset: params.preset,
        customStart: params.customStart,
        customEnd: params.customEnd,
        sales,
        returns,
      });

      const nowIso = new Date().toISOString();
      return {
        metrics,
        aiSummary: null,
        aiStatus: metrics.eligibleOrdersCount === 0 ? 'skipped_empty' : 'unavailable',
        aiMessage:
          metrics.eligibleOrdersCount === 0
            ? 'No eligible sales recorded in the selected period.'
            : 'Cloud Function "generateBusinessInsights" is not deployed or unreachable. Showing verified deterministic metrics directly from Cloud Firestore.',
        generatedAt: nowIso,
        dataAsOf: nowIso,
        cached: false,
      };
    }
  },
};
