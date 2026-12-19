import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
  Timestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { Sale, SaleItem, Payment, StockMovement } from '@/types';
import { generateSeqNumber } from '@/utils/formatters';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export interface CheckoutLineItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
}

export interface CheckoutPayload {
  customerId?: string;
  customerName?: string;
  items: CheckoutLineItem[];
  discount: number;
  taxRate: number; // e.g. 5 for 5%
  paymentMethod: 'cash' | 'card' | 'bank_transfer' | 'other';
  amountPaid: number;
  notes?: string;
  idempotencyKey?: string;
}

export const salesService = {
  /**
   * Complete Sale Transaction (Section 10 atomic sale completion)
   */
  async completeSale(
    businessId: string,
    payload: CheckoutPayload,
    userId: string,
    userName: string
  ): Promise<Sale> {
    if (!payload.items || payload.items.length === 0) {
      throw new Error('Sale must contain at least one item.');
    }

    if (!isFirebaseConfigured) {
      const products = mockStore.getProducts(businessId);
      const mockItems = payload.items.map((i) => {
        const prod = products.find((p) => p.id === i.productId);
        return {
          productId: i.productId,
          productName: prod?.name || 'Item',
          sku: prod?.sku || 'SKU',
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          unitCost: prod?.costPrice || 0,
        };
      });

      const taxAmount = ((payload.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) - (payload.discount || 0)) * (payload.taxRate || 0)) / 100;

      return mockStore.recordSale(
        {
          customerId: payload.customerId,
          customerName: payload.customerName,
          items: mockItems,
          discount: payload.discount || 0,
          tax: taxAmount,
          amountPaid: payload.amountPaid,
          paymentMethod: payload.paymentMethod,
          notes: payload.notes,
          userId,
        },
        businessId
      );
    }

    const saleRef = doc(collection(db, 'businesses', businessId, 'sales'));
    const saleId = saleRef.id;
    const saleNumber = generateSeqNumber('INV');
    const paymentRef = doc(collection(db, 'businesses', businessId, 'payments'));

    // Execute atomic Firestore transaction
    const completedSale = await runTransaction(db, async transaction => {
      // 1. Read and validate all products & stocks
      const productDocs: { ref: any; data: any; item: CheckoutLineItem }[] = [];
      let calculatedSubtotal = 0;

      for (const item of payload.items) {
        if (item.quantity <= 0) {
          throw new Error('Line item quantities must be greater than zero.');
        }

        const pRef = doc(db, 'businesses', businessId, 'products', item.productId);
        const pSnap = await transaction.get(pRef);

        if (!pSnap.exists()) {
          throw new Error(`Product ID ${item.productId} not found.`);
        }

        const pData = pSnap.data();
        if (!pData.isActive) {
          throw new Error(`Product "${pData.name}" is archived and cannot be sold.`);
        }

        const currentQty = Number(pData.quantity) || 0;
        if (currentQty < item.quantity) {
          throw new Error(
            `Insufficient stock for "${pData.name}". Available: ${currentQty}, requested: ${item.quantity}.`
          );
        }

        const unitPrice = Number(item.unitPrice) || Number(pData.sellingPrice) || 0;
        const lineDiscount = Number(item.discount) || 0;
        const lineTotal = Math.max(0, item.quantity * unitPrice - lineDiscount);

        calculatedSubtotal += lineTotal;
        productDocs.push({ ref: pRef, data: pData, item });
      }

      // 2. Recalculate financial breakdown
      const discount = Math.min(calculatedSubtotal, Math.max(0, payload.discount || 0));
      const taxableAmount = Math.max(0, calculatedSubtotal - discount);
      const taxAmount = (taxableAmount * Math.max(0, payload.taxRate || 0)) / 100;
      const totalAmount = taxableAmount + taxAmount;
      const amountPaid = Math.min(totalAmount, Math.max(0, payload.amountPaid || totalAmount));
      const balanceDue = Math.max(0, totalAmount - amountPaid);

      const paymentStatus: 'paid' | 'partial' | 'unpaid' =
        balanceDue <= 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid';

      // 3. Update product quantities and record stock movements
      const saleItems: SaleItem[] = [];

      for (const { ref: pRef, data: pData, item } of productDocs) {
        const currentQty = Number(pData.quantity) || 0;
        const newQty = currentQty - item.quantity;

        // Deduct product stock
        transaction.update(pRef, {
          quantity: newQty,
          updatedAt: serverTimestamp(),
        });

        // Insert stock movement
        const movRef = doc(collection(db, 'businesses', businessId, 'stockMovements'));
        const movement: Omit<StockMovement, 'id'> = {
          productId: pRef.id,
          productName: pData.name,
          type: 'sale',
          quantityChange: -item.quantity,
          quantityBefore: currentQty,
          quantityAfter: newQty,
          unitCost: Number(pData.costPrice) || 0,
          referenceType: 'sale',
          referenceId: saleNumber,
          reason: `Sale checkout ${saleNumber}`,
          createdBy: userId,
          createdByName: userName,
          createdAt: serverTimestamp() as Timestamp,
        };
        transaction.set(movRef, movement);

        // Prepare sale item record
        const itemRef = doc(collection(db, 'businesses', businessId, 'sales', saleId, 'items'));
        const unitPrice = Number(item.unitPrice) || Number(pData.sellingPrice) || 0;
        const lineDiscount = Number(item.discount) || 0;
        const lineTotal = Math.max(0, item.quantity * unitPrice - lineDiscount);

        const sItem: SaleItem = {
          id: itemRef.id,
          productId: pRef.id,
          productName: pData.name,
          sku: pData.sku || '',
          quantity: item.quantity,
          unitPrice,
          unitCost: Number(pData.costPrice) || 0,
          discount: lineDiscount,
          lineTotal,
          createdAt: serverTimestamp() as Timestamp,
        };

        transaction.set(itemRef, sItem);
        saleItems.push(sItem);
      }

      // 4. Record sale master document
      const saleData: Omit<Sale, 'id'> = {
        saleNumber,
        customerId: payload.customerId || 'walk_in',
        customerName: payload.customerName || 'Walk-in Customer',
        subtotal: calculatedSubtotal,
        discount,
        tax: taxAmount,
        total: totalAmount,
        amountPaid,
        balanceDue,
        paymentStatus,
        status: 'completed',
        notes: payload.notes?.trim() || '',
        createdBy: userId,
        createdByName: userName,
        soldAt: serverTimestamp() as Timestamp,
        createdAt: serverTimestamp() as Timestamp,
      };

      transaction.set(saleRef, saleData);

      // 5. Record payment if any amount was paid
      if (amountPaid > 0) {
        const paymentData: Omit<Payment, 'id'> = {
          saleId,
          amount: amountPaid,
          method: payload.paymentMethod || 'cash',
          reference: saleNumber,
          receivedBy: userId,
          paidAt: serverTimestamp() as Timestamp,
          createdAt: serverTimestamp() as Timestamp,
        };
        transaction.set(paymentRef, paymentData);
      }

      return {
        id: saleId,
        ...saleData,
        items: saleItems,
      } as Sale;
    });

    await auditService.log(
      businessId,
      userId,
      userName,
      'sale_created',
      'sale',
      completedSale.id,
      `Completed sale ${completedSale.saleNumber} for ${completedSale.customerName} (${completedSale.items?.length || 0} items, Total: ${completedSale.total})`
    );

    return completedSale;
  },

  /**
   * Get recent sales list
   */
  async getSales(businessId: string, limitCount: number = 50): Promise<Sale[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getSales(businessId).slice(0, limitCount);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'sales'),
      orderBy('soldAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Sale));
  },

  /**
   * Get single sale with its items subcollection
   */
  async getSaleWithItems(businessId: string, saleId: string): Promise<Sale | null> {
    if (!isFirebaseConfigured) {
      const sale = mockStore.getSales(businessId).find((s) => s.id === saleId);
      return sale || null;
    }
    const saleSnap = await getDoc(doc(db, 'businesses', businessId, 'sales', saleId));
    if (!saleSnap.exists()) return null;

    const itemsSnap = await getDocs(
      collection(db, 'businesses', businessId, 'sales', saleId, 'items')
    );
    const items = itemsSnap.docs.map(d => ({ id: d.id, ...d.data() } as SaleItem));

    return {
      id: saleSnap.id,
      ...saleSnap.data(),
      items,
    } as Sale;
  },
};
