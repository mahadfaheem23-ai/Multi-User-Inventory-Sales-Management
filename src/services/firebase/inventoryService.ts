import {
  collection,
  doc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
  Timestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { StockMovement, MovementType } from '@/types';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const inventoryService = {
  /**
   * Adjust product stock using Firestore Transaction (atomic & concurrency-safe)
   */
  async adjustStock(
    businessId: string,
    productId: string,
    quantityChange: number,
    type: MovementType,
    reason: string,
    userId: string,
    userName: string,
    referenceId?: string,
    preventNegativeStock: boolean = true
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      const prod = mockStore.getProducts(businessId).find((p) => p.id === productId);
      if (!prod) throw new Error('Product not found.');
      const newQty = prod.quantity + quantityChange;
      if (preventNegativeStock && newQty < 0) {
        throw new Error(
          `Cannot perform adjustment: Available stock is ${prod.quantity}, requested change is ${quantityChange}. Negative inventory is not permitted.`
        );
      }
      mockStore.adjustStock(
        {
          productId,
          newQuantity: newQty,
          reason,
          unitCost: prod.costPrice,
          userId,
        },
        businessId
      );
      return;
    }

    const productRef = doc(db, 'businesses', businessId, 'products', productId);
    const movementRef = doc(collection(db, 'businesses', businessId, 'stockMovements'));

    await runTransaction(db, async (transaction) => {
      const prodDoc = await transaction.get(productRef);
      if (!prodDoc.exists()) {
        throw new Error('Product does not exist.');
      }

      const prodData = prodDoc.data();
      const currentQty = Number(prodData.quantity) || 0;
      const newQty = currentQty + quantityChange;

      if (preventNegativeStock && newQty < 0) {
        throw new Error(
          `Cannot perform adjustment: Available stock is ${currentQty}, change requested is ${quantityChange}. Negative inventory is not permitted.`
        );
      }

      // 1. Update product quantity
      transaction.update(productRef, {
        quantity: Math.max(0, newQty),
        updatedAt: serverTimestamp(),
      });

      // 2. Insert immutable movement audit record
      const movementData: Omit<StockMovement, 'id'> = {
        productId,
        productName: prodData.name || 'Product',
        type,
        quantityChange,
        quantityBefore: currentQty,
        quantityAfter: newQty,
        unitCost: prodData.costPrice || 0,
        referenceType: 'manual',
        referenceId: referenceId || 'ADJ_MANUAL',
        reason: reason.trim(),
        createdBy: userId,
        createdByName: userName,
        createdAt: serverTimestamp() as Timestamp,
      };

      transaction.set(movementRef, movementData);
    });

    await auditService.log(
      businessId,
      userId,
      userName,
      'stock_adjusted',
      'inventory',
      productId,
      `Adjusted stock (${quantityChange >= 0 ? '+' : ''}${quantityChange}) - ${reason.trim()}`
    );
  },

  /**
   * Get stock movement audit records with optional filters
   */
  async getMovements(
    businessId: string,
    options?: {
      productId?: string;
      type?: MovementType;
      limitCount?: number;
    }
  ): Promise<StockMovement[]> {
    if (!isFirebaseConfigured) {
      let movs = mockStore.getStockMovements(businessId);
      if (options?.productId) {
        movs = movs.filter((m) => m.productId === options.productId);
      }
      if (options?.type) {
        movs = movs.filter((m) => m.type === options.type);
      }
      return movs.slice(0, options?.limitCount || 50);
    }

    let q = query(
      collection(db, 'businesses', businessId, 'stockMovements'),
      orderBy('createdAt', 'desc'),
      limit(options?.limitCount || 50)
    );

    if (options?.productId) {
      q = query(
        collection(db, 'businesses', businessId, 'stockMovements'),
        where('productId', '==', options.productId),
        orderBy('createdAt', 'desc'),
        limit(options?.limitCount || 50)
      );
    } else if (options?.type) {
      q = query(
        collection(db, 'businesses', businessId, 'stockMovements'),
        where('type', '==', options.type),
        orderBy('createdAt', 'desc'),
        limit(options?.limitCount || 50)
      );
    }

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockMovement));
  },
};
