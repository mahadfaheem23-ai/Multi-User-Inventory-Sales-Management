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
import { SaleReturn, ReturnItem, StockMovement, SaleItem } from '@/types';
import { generateSeqNumber } from '@/utils/formatters';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const returnService = {
  /**
   * Process a sales return atomically
   */
  async processReturn(
    businessId: string,
    payload: {
      saleId: string;
      reason: string;
      items: {
        productId: string;
        productName: string;
        originalSaleItemId: string;
        quantity: number;
        refundAmount: number;
        restock: boolean;
      }[];
    },
    userId: string,
    userName: string
  ): Promise<string> {
    if (!isFirebaseConfigured) {
      const ret = mockStore.processReturn(
        {
          saleId: payload.saleId,
          reason: payload.reason,
          refundAmount: payload.items.reduce((s, i) => s + i.refundAmount, 0),
          items: payload.items,
          userId,
        },
        businessId
      );
      return ret.id;
    }

    const saleRef = doc(db, 'businesses', businessId, 'sales', payload.saleId);
    const returnRef = doc(collection(db, 'businesses', businessId, 'returns'));
    const returnId = returnRef.id;
    const returnNumber = generateSeqNumber('RET');

    const completedReturnId = await runTransaction(db, async transaction => {
      const saleSnap = await transaction.get(saleRef);
      if (!saleSnap.exists()) {
        throw new Error('Original sale record not found.');
      }
      const saleData = saleSnap.data();

      let totalRefund = 0;

      for (const retItem of payload.items) {
        totalRefund += retItem.refundAmount;

        // Restore stock if requested and sellable
        if (retItem.restock) {
          const prodRef = doc(db, 'businesses', businessId, 'products', retItem.productId);
          const prodSnap = await transaction.get(prodRef);

          if (prodSnap.exists()) {
            const currentQty = prodSnap.data().quantity || 0;
            const newQty = currentQty + retItem.quantity;

            transaction.update(prodRef, {
              quantity: newQty,
              updatedAt: serverTimestamp(),
            });

            // Create stock movement
            const moveRef = doc(collection(db, 'businesses', businessId, 'stockMovements'));
            const movement: Omit<StockMovement, 'id'> = {
              productId: retItem.productId,
              productName: retItem.productName || 'Item',
              type: 'return',
              quantityChange: retItem.quantity,
              quantityBefore: currentQty,
              quantityAfter: newQty,
              unitCost: prodSnap.data().costPrice || 0,
              referenceType: 'return',
              referenceId: returnNumber,
              reason: `Sales return: ${payload.reason}`,
              createdBy: userId,
              createdByName: userName,
              createdAt: serverTimestamp() as Timestamp,
            };
            transaction.set(moveRef, movement);
          }
        }

        // Add return line item
        const itemRef = doc(collection(db, 'businesses', businessId, 'returns', returnId, 'items'));
        const rItem: ReturnItem = {
          id: itemRef.id,
          productId: retItem.productId,
          productName: retItem.productName,
          originalSaleItemId: retItem.originalSaleItemId,
          quantity: retItem.quantity,
          refundAmount: retItem.refundAmount,
          restock: retItem.restock,
          createdAt: serverTimestamp() as Timestamp,
        };
        transaction.set(itemRef, rItem);
      }

      // Record main return document
      const returnData: Omit<SaleReturn, 'id'> = {
        returnNumber,
        saleId: payload.saleId,
        saleNumber: saleData.saleNumber || '',
        reason: payload.reason.trim(),
        refundAmount: totalRefund,
        status: 'completed',
        createdBy: userId,
        returnedAt: serverTimestamp() as Timestamp,
        createdAt: serverTimestamp() as Timestamp,
      };
      transaction.set(returnRef, returnData);

      // Update original sale status
      transaction.update(saleRef, {
        status: 'returned',
        updatedAt: serverTimestamp(),
      });

      return returnId;
    });

    const totalRefund = payload.items.reduce((s, i) => s + i.refundAmount, 0);
    await auditService.log(
      businessId,
      userId,
      userName,
      'return_processed',
      'return',
      returnId,
      `Processed return ${returnNumber} for sale ${payload.saleId} (Refund: ${totalRefund})`
    );

    return returnId;
  },

  /**
   * Get returns history
   */
  async getReturns(businessId: string): Promise<SaleReturn[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getReturns(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'returns'),
      orderBy('returnedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as SaleReturn));
  },
};
