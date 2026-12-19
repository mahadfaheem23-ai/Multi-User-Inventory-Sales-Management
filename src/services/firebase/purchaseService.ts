import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
import { Purchase, PurchaseItem, Supplier, StockMovement } from '@/types';
import { generateSeqNumber } from '@/utils/formatters';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const supplierService = {
  async getSuppliers(businessId: string): Promise<Supplier[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getSuppliers(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'suppliers'),
      orderBy('name', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Supplier));
  },

  async addSupplier(
    businessId: string,
    supplierData: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<string> {
    if (!isFirebaseConfigured) {
      const s = mockStore.addSupplier(supplierData, businessId);
      return s.id;
    }
    const ref = doc(collection(db, 'businesses', businessId, 'suppliers'));
    await setDoc(ref, {
      ...supplierData,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await auditService.log(
      businessId,
      auth.currentUser?.uid || 'system',
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'supplier_added',
      'supplier',
      ref.id,
      `Added supplier "${supplierData.name}"`
    );

    return ref.id;
  },

  async updateSupplier(
    businessId: string,
    supplierId: string,
    data: Partial<Supplier>
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateSupplier(supplierId, data, businessId);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId, 'suppliers', supplierId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async deleteSupplier(
    businessId: string,
    supplierId: string
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.deleteSupplier(supplierId, businessId);
      return;
    }
    await deleteDoc(doc(db, 'businesses', businessId, 'suppliers', supplierId));
  },
};

export const purchaseService = {
  /**
   * Create Purchase Order
   */
  async createPurchase(
    businessId: string,
    payload: {
      supplierId: string;
      supplierName: string;
      items: { productId: string; productName: string; sku: string; quantity: number; unitCost: number }[];
      discount: number;
      amountPaid: number;
    },
    userId: string
  ): Promise<string> {
    if (!isFirebaseConfigured) {
      const po = mockStore.createPurchase(
        {
          supplierId: payload.supplierId,
          supplierName: payload.supplierName,
          items: payload.items,
          discount: payload.discount,
          amountPaid: payload.amountPaid,
          userId,
        },
        businessId
      );
      return po.id;
    }

    const purchaseRef = doc(collection(db, 'businesses', businessId, 'purchases'));
    const purchaseId = purchaseRef.id;
    const purchaseNumber = generateSeqNumber('PO');

    const subtotal = payload.items.reduce((acc, i) => acc + i.quantity * i.unitCost, 0);
    const total = Math.max(0, subtotal - (payload.discount || 0));
    const amountPaid = Math.min(total, Math.max(0, payload.amountPaid || 0));
    const balanceDue = Math.max(0, total - amountPaid);

    const purchaseData: Omit<Purchase, 'id'> = {
      purchaseNumber,
      supplierId: payload.supplierId,
      supplierName: payload.supplierName,
      subtotal,
      discount: payload.discount || 0,
      total,
      amountPaid,
      balanceDue,
      status: 'ordered',
      purchasedAt: serverTimestamp() as Timestamp,
      createdBy: userId,
      createdAt: serverTimestamp() as Timestamp,
    };

    await setDoc(purchaseRef, purchaseData);

    // Save line items
    for (const item of payload.items) {
      const itemRef = doc(collection(db, 'businesses', businessId, 'purchases', purchaseId, 'items'));
      const pItem: PurchaseItem = {
        id: itemRef.id,
        productId: item.productId,
        productName: item.productName,
        sku: item.sku || '',
        quantity: item.quantity,
        receivedQuantity: 0,
        unitCost: item.unitCost,
        lineTotal: item.quantity * item.unitCost,
        createdAt: serverTimestamp() as Timestamp,
      };
      await setDoc(itemRef, pItem);
    }

    await auditService.log(
      businessId,
      userId,
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'purchase_created',
      'purchase',
      purchaseId,
      `Created purchase order ${purchaseNumber} from ${payload.supplierName} (Total: ${total})`
    );

    return purchaseId;
  },

  /**
   * Receive Goods: increases stock and creates audit movement
   */
  async receivePurchase(
    businessId: string,
    purchaseId: string,
    userId: string,
    userName: string
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.receivePurchase(purchaseId, userId, businessId);
      return;
    }

    const purchaseRef = doc(db, 'businesses', businessId, 'purchases', purchaseId);
    await runTransaction(db, async transaction => {
      const pDoc = await transaction.get(purchaseRef);
      if (!pDoc.exists()) throw new Error('Purchase order not found.');
      const pData = pDoc.data();

      if (pData.status === 'received') {
        throw new Error('This purchase order has already been marked as received.');
      }

      const itemsSnap = await getDocs(
        collection(db, 'businesses', businessId, 'purchases', purchaseId, 'items')
      );

      for (const iDoc of itemsSnap.docs) {
        const item = iDoc.data() as PurchaseItem;
        const prodRef = doc(db, 'businesses', businessId, 'products', item.productId);
        const prodSnap = await transaction.get(prodRef);

        if (prodSnap.exists()) {
          const currentQty = prodSnap.data().quantity || 0;
          const newQty = currentQty + item.quantity;

          // Increment product stock
          transaction.update(prodRef, {
            quantity: newQty,
            costPrice: item.unitCost,
            updatedAt: serverTimestamp(),
          });

          // Insert stock movement record
          const movRef = doc(collection(db, 'businesses', businessId, 'stockMovements'));
          const movement: Omit<StockMovement, 'id'> = {
            productId: item.productId,
            productName: item.productName,
            type: 'purchase',
            quantityChange: item.quantity,
            quantityBefore: currentQty,
            quantityAfter: newQty,
            unitCost: item.unitCost,
            referenceType: 'purchase',
            referenceId: pData.purchaseNumber,
            reason: `Received purchase delivery ${pData.purchaseNumber}`,
            createdBy: userId,
            createdByName: userName,
            createdAt: serverTimestamp() as Timestamp,
          };
          transaction.set(movRef, movement);

          // Update received qty on item
          transaction.update(iDoc.ref, {
            receivedQuantity: item.quantity,
          });
        }
      }

      // Update purchase status
      transaction.update(purchaseRef, {
        status: 'received',
        updatedAt: serverTimestamp(),
      });
    });
  },

  /**
   * Get purchases list
   */
  async getPurchases(businessId: string): Promise<Purchase[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getPurchases(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'purchases'),
      orderBy('purchasedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Purchase));
  },
};
