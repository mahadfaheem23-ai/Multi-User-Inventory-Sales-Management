"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.askBusinessAnalyst = exports.generateProfitAndLossAnalysis = exports.generateBusinessInsights = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const analyticsEngine_1 = require("./analyticsEngine");
const geminiAnalyst_1 = require("./geminiAnalyst");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
const geminiApiKey = (0, params_1.defineSecret)('GEMINI_API_KEY');
const geminiModelParam = (0, params_1.defineString)('GEMINI_MODEL', { default: 'gemini-2.5-flash' });
const ALLOWED_PRESETS = [
    'today',
    'last_7_days',
    'last_30_days',
    'this_month',
    'last_month',
    'custom',
];
const ALLOWED_ROLES = new Set(['owner', 'admin', 'manager']);
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache for equivalent requests
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window
const RATE_LIMIT_MAX_REQUESTS = 10;
exports.generateBusinessInsights = (0, https_1.onCall)({
    secrets: [geminiApiKey],
    timeoutSeconds: 60,
    memory: '512MiB',
}, async (request) => {
    // 1. Verify Firebase Authentication
    if (!request.auth || !request.auth.uid) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication is required to access AI Insights.');
    }
    const uid = request.auth.uid;
    // 2. Validate inputs
    const data = (request.data || {});
    const businessId = typeof data.businessId === 'string' ? data.businessId.trim() : '';
    const preset = (typeof data.preset === 'string' ? data.preset : 'last_30_days');
    const customStart = typeof data.customStart === 'string' ? data.customStart : undefined;
    const customEnd = typeof data.customEnd === 'string' ? data.customEnd : undefined;
    const forceRefresh = Boolean(data.forceRefresh);
    if (!businessId) {
        throw new https_1.HttpsError('invalid-argument', 'A valid businessId is required.');
    }
    if (!ALLOWED_PRESETS.includes(preset)) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid date filter preset.');
    }
    // 3. Verify active business membership and role permissions
    const memberSnap = await db.doc(`businesses/${businessId}/members/${uid}`).get();
    if (!memberSnap.exists) {
        throw new https_1.HttpsError('permission-denied', 'You are not a member of this business.');
    }
    const memberData = memberSnap.data() || {};
    if (memberData.status !== 'active') {
        throw new https_1.HttpsError('permission-denied', 'Your business membership is not active.');
    }
    if (!ALLOWED_ROLES.has(String(memberData.role || ''))) {
        throw new https_1.HttpsError('permission-denied', 'Your role is not authorized to view financial AI insights.');
    }
    // 4. Load business metadata (currency & timezone)
    const bizSnap = await db.doc(`businesses/${businessId}`).get();
    if (!bizSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Business record not found.');
    }
    const bizData = bizSnap.data() || {};
    const currency = String(bizData.currency || 'PKR');
    const timezone = String(bizData.timezone || 'Asia/Karachi');
    // 5. Validate date range & resolve period boundaries
    let resolved;
    try {
        resolved = (0, analyticsEngine_1.resolveDatePeriods)(preset, timezone, customStart, customEnd);
    }
    catch (err) {
        throw new https_1.HttpsError('invalid-argument', err instanceof Error ? err.message : 'Invalid date range.');
    }
    const cacheKey = `${preset}_${customStart || ''}_${customEnd || ''}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    // 6. Check cache unless forceRefresh
    if (!forceRefresh) {
        const cachedDoc = await db.doc(`businesses/${businessId}/aiInsights/phase1_${cacheKey}`).get();
        if (cachedDoc.exists) {
            const cachedData = cachedDoc.data() || {};
            const generatedAtMs = cachedData.generatedAt?.toMillis ? cachedData.generatedAt.toMillis() : 0;
            if (Date.now() - generatedAtMs < CACHE_TTL_MS && cachedData.response) {
                return { ...cachedData.response, cached: true };
            }
        }
    }
    // 7. Rate limit check per business
    const recentRunsSnap = await db
        .collection(`businesses/${businessId}/aiAnalysisRuns`)
        .where('startedAt', '>=', admin.firestore.Timestamp.fromMillis(Date.now() - RATE_LIMIT_WINDOW_MS))
        .get();
    if (recentRunsSnap.size >= RATE_LIMIT_MAX_REQUESTS) {
        throw new https_1.HttpsError('resource-exhausted', 'Too many analysis requests. Please wait a minute before retrying.');
    }
    const runRef = db.collection(`businesses/${businessId}/aiAnalysisRuns`).doc();
    const modelId = geminiModelParam.value() || 'gemini-2.5-flash';
    await runRef.set({
        analysisType: 'phase1_sales_profit',
        requestedPeriod: resolved.current.window.label,
        requestedBy: uid,
        startedAt: admin.firestore.FieldValue.serverTimestamp(),
        status: 'running',
        modelId,
    });
    try {
        // 8. Query only authorized business's sales & returns across [previous.start, current.end]
        const queryStart = admin.firestore.Timestamp.fromDate(resolved.previous.start);
        const queryEnd = admin.firestore.Timestamp.fromDate(resolved.current.end);
        const [salesSnap, returnsSnap] = await Promise.all([
            db
                .collection(`businesses/${businessId}/sales`)
                .where('soldAt', '>=', queryStart)
                .where('soldAt', '<=', queryEnd)
                .get(),
            db
                .collection(`businesses/${businessId}/returns`)
                .where('returnedAt', '>=', queryStart)
                .where('returnedAt', '<=', queryEnd)
                .get(),
        ]);
        // Fetch subcollection items in bounded parallel batches
        const sales = await Promise.all(salesSnap.docs.map(async (sDoc) => {
            const sData = sDoc.data();
            const itemsSnap = await sDoc.ref.collection('items').get();
            const items = itemsSnap.docs.map((iDoc) => iDoc.data());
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
        }));
        const returns = await Promise.all(returnsSnap.docs.map(async (rDoc) => {
            const rData = rDoc.data();
            const rItemsSnap = await rDoc.ref.collection('items').get();
            const items = rItemsSnap.docs.map((iDoc) => iDoc.data());
            return {
                id: rDoc.id,
                saleId: rData.saleId,
                status: rData.status,
                refundAmount: rData.refundAmount,
                returnedAt: rData.returnedAt,
                items,
            };
        }));
        // 9. Compute deterministic metrics
        const metrics = (0, analyticsEngine_1.calculatePhase1Insights)({
            businessId,
            currency,
            timezone,
            preset,
            customStart,
            customEnd,
            sales,
            returns,
        });
        // 10. Call Gemini only if eligible sales exist
        let aiSummary = null;
        let aiStatus = 'skipped_empty';
        let aiMessage = 'No eligible sales recorded in the selected period.';
        if (metrics.eligibleOrdersCount > 0) {
            const aiResult = await (0, geminiAnalyst_1.generateGeminiExecutiveSummary)({
                apiKey: geminiApiKey.value(),
                modelId,
                metrics,
            });
            aiSummary = aiResult.summary;
            aiStatus = aiResult.status;
            aiMessage = aiResult.message;
        }
        const nowIso = new Date().toISOString();
        const response = {
            metrics,
            aiSummary,
            aiStatus,
            aiMessage,
            modelId,
            generatedAt: nowIso,
            dataAsOf: nowIso,
            cached: false,
        };
        // 11. Persist analysis metadata & cached response
        await db.doc(`businesses/${businessId}/aiInsights/phase1_${cacheKey}`).set({
            type: 'phase1_sales_profit',
            status: 'new',
            dateRangeStart: resolved.current.window.startIso,
            dateRangeEnd: resolved.current.window.endIso,
            modelId,
            generatedAt: admin.firestore.FieldValue.serverTimestamp(),
            dataAsOf: nowIso,
            createdBy: uid,
            response,
        });
        await runRef.update({
            completedAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'completed',
            aiStatus,
            dataAsOf: nowIso,
        });
        return response;
    }
    catch (err) {
        await runRef.update({
            completedAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'failed',
            errorCode: err instanceof Error ? err.message : 'unknown_error',
        });
        throw new https_1.HttpsError('internal', 'Failed to generate business insights.');
    }
});
exports.generateProfitAndLossAnalysis = (0, https_1.onCall)({
    timeoutSeconds: 60,
    memory: '512MiB',
}, async (request) => {
    if (!request.auth || !request.auth.uid) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication is required.');
    }
    const uid = request.auth.uid;
    const data = (request.data || {});
    const businessId = typeof data.businessId === 'string' ? data.businessId.trim() : '';
    const preset = (typeof data.preset === 'string' ? data.preset : 'last_30_days');
    const customStart = typeof data.customStart === 'string' ? data.customStart : undefined;
    const customEnd = typeof data.customEnd === 'string' ? data.customEnd : undefined;
    if (!businessId) {
        throw new https_1.HttpsError('invalid-argument', 'businessId is required.');
    }
    if (!ALLOWED_PRESETS.includes(preset)) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid date filter preset.');
    }
    const memberSnap = await db.doc(`businesses/${businessId}/members/${uid}`).get();
    if (!memberSnap.exists || memberSnap.data()?.status !== 'active') {
        throw new https_1.HttpsError('permission-denied', 'Active business membership required.');
    }
    if (!ALLOWED_ROLES.has(String(memberSnap.data()?.role || ''))) {
        throw new https_1.HttpsError('permission-denied', 'Role not authorized for P&L analysis.');
    }
    const bizSnap = await db.doc(`businesses/${businessId}`).get();
    if (!bizSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Business not found.');
    }
    const currency = String(bizSnap.data()?.currency || 'PKR');
    const timezone = String(bizSnap.data()?.timezone || 'Asia/Karachi');
    let resolved;
    try {
        resolved = (0, analyticsEngine_1.resolveDatePeriods)(preset, timezone, customStart, customEnd);
    }
    catch (err) {
        throw new https_1.HttpsError('invalid-argument', err instanceof Error ? err.message : 'Invalid date range.');
    }
    const qStart = admin.firestore.Timestamp.fromDate(resolved.current.start);
    const qEnd = admin.firestore.Timestamp.fromDate(resolved.current.end);
    const [salesSnap, returnsSnap, expensesSnap] = await Promise.all([
        db.collection(`businesses/${businessId}/sales`).where('soldAt', '>=', qStart).where('soldAt', '<=', qEnd).get(),
        db.collection(`businesses/${businessId}/returns`).where('returnedAt', '>=', qStart).where('returnedAt', '<=', qEnd).get(),
        db.collection(`businesses/${businessId}/expenses`).where('expenseDate', '>=', qStart).where('expenseDate', '<=', qEnd).get(),
    ]);
    const sales = await Promise.all(salesSnap.docs.map(async (sDoc) => {
        const sData = sDoc.data();
        const itemsSnap = await sDoc.ref.collection('items').get();
        return {
            id: sDoc.id,
            saleNumber: sData.saleNumber,
            status: sData.status,
            subtotal: sData.subtotal,
            discount: sData.discount,
            tax: sData.tax,
            total: sData.total,
            soldAt: sData.soldAt,
            items: itemsSnap.docs.map((i) => i.data()),
        };
    }));
    const returns = await Promise.all(returnsSnap.docs.map(async (rDoc) => {
        const rData = rDoc.data();
        const itemsSnap = await rDoc.ref.collection('items').get();
        return {
            id: rDoc.id,
            saleId: rData.saleId,
            status: rData.status,
            refundAmount: rData.refundAmount,
            returnedAt: rData.returnedAt,
            items: itemsSnap.docs.map((i) => i.data()),
        };
    }));
    const phase1 = (0, analyticsEngine_1.calculatePhase1Insights)({
        businessId,
        currency,
        timezone,
        preset,
        customStart,
        customEnd,
        sales,
        returns,
    });
    const operatingExpenses = expensesSnap.docs.reduce((s, d) => s + Math.max(0, Number(d.data().amount) || 0), 0);
    const estimatedNetOperatingProfit = phase1.knownGrossProfit !== null ? Math.round((phase1.knownGrossProfit - operatingExpenses) * 100) / 100 : null;
    return {
        businessId,
        currency,
        timezone,
        analyzedPeriod: phase1.analyzedPeriod,
        netSales: phase1.netSalesRevenue,
        cogs: phase1.totalKnownCogs,
        grossProfit: phase1.knownGrossProfit,
        grossMarginPct: phase1.grossProfitMarginPct,
        operatingExpenses,
        estimatedNetOperatingProfit,
    };
});
exports.askBusinessAnalyst = (0, https_1.onCall)({
    secrets: [geminiApiKey],
    timeoutSeconds: 60,
    memory: '256MiB',
}, async (request) => {
    if (!request.auth || !request.auth.uid) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication is required.');
    }
    const uid = request.auth.uid;
    const data = (request.data || {});
    const businessId = typeof data.businessId === 'string' ? data.businessId.trim() : '';
    const question = typeof data.question === 'string' ? data.question.trim() : '';
    const verifiedSummary = data.verifiedSummary;
    if (!businessId || !question || !verifiedSummary || typeof verifiedSummary !== 'object') {
        throw new https_1.HttpsError('invalid-argument', 'businessId, question, and verifiedSummary are required.');
    }
    if (question.length > 500) {
        throw new https_1.HttpsError('invalid-argument', 'Question exceeds 500 characters.');
    }
    const memberSnap = await db.doc(`businesses/${businessId}/members/${uid}`).get();
    if (!memberSnap.exists || memberSnap.data()?.status !== 'active') {
        throw new https_1.HttpsError('permission-denied', 'Active business membership required.');
    }
    if (!ALLOWED_ROLES.has(String(memberSnap.data()?.role || ''))) {
        throw new https_1.HttpsError('permission-denied', 'Role not authorized for Ask AI.');
    }
    const key = geminiApiKey.value();
    if (!key || !key.trim()) {
        return { answer: null };
    }
    try {
        const { GoogleGenAI } = await Promise.resolve().then(() => __importStar(require('@google/genai')));
        const ai = new GoogleGenAI({ apiKey: key.trim() });
        const modelId = geminiModelParam.value() || 'gemini-2.5-flash';
        const result = await ai.models.generateContent({
            model: modelId,
            contents: `Question: ${question}\nVerified Metrics Summary: ${JSON.stringify(verifiedSummary)}`,
            config: {
                systemInstruction: 'You are a concise retail business analyst. Answer the user question using ONLY the verified metrics summary provided. Never invent numbers. Distinguish verified facts from suggested next steps.',
                temperature: 0.2,
            },
        });
        return { answer: result.text?.trim() || null };
    }
    catch {
        return { answer: null };
    }
});
//# sourceMappingURL=index.js.map