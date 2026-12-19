import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
import { Product, Category } from '@/types';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const categoryService = {
  /**
   * Get all categories for a business
   */
  async getCategories(businessId: string): Promise<Category[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getCategories(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'categories'),
      orderBy('name', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category));
  },

  /**
   * Add a new category
   */
  async addCategory(businessId: string, name: string, description?: string): Promise<string> {
    if (!isFirebaseConfigured) {
      const cat = mockStore.addCategory(
        {
          name: name.trim(),
          description: description?.trim() || '',
          isActive: true,
        },
        businessId
      );
      return cat.id;
    }
    const ref = doc(collection(db, 'businesses', businessId, 'categories'));
    await setDoc(ref, {
      name: name.trim(),
      description: description?.trim() || '',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  },

  /**
   * Update category
   */
  async updateCategory(businessId: string, categoryId: string, data: Partial<Category>): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateCategory(categoryId, data, businessId);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId, 'categories', categoryId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  /**
   * Check if category has active products
   */
  async isCategoryInUse(businessId: string, categoryId: string): Promise<boolean> {
    if (!isFirebaseConfigured) {
      return mockStore.getProducts(businessId).some((p) => p.categoryId === categoryId);
    }
    const prodQ = query(
      collection(db, 'businesses', businessId, 'products'),
      where('categoryId', '==', categoryId)
    );
    const prodSnap = await getDocs(prodQ);
    return !prodSnap.empty;
  },

  /**
   * Archive category
   */
  async archiveCategory(businessId: string, categoryId: string): Promise<void> {
    return this.updateCategory(businessId, categoryId, { isActive: false });
  },

  /**
   * Safe deletion: checks if category has active products
   */
  async deleteCategory(businessId: string, categoryId: string): Promise<void> {
    if (!isFirebaseConfigured) {
      const inUse = mockStore.getProducts(businessId).some((p) => p.categoryId === categoryId);
      if (inUse) {
        throw new Error('Cannot delete category: products are assigned to it.');
      }
      mockStore.deleteCategory(categoryId, businessId);
      return;
    }
    const prodQ = query(
      collection(db, 'businesses', businessId, 'products'),
      where('categoryId', '==', categoryId)
    );
    const prodSnap = await getDocs(prodQ);
    if (!prodSnap.empty) {
      throw new Error(
        `Cannot delete category: There are ${prodSnap.size} product(s) assigned to it. Please reassign or delete them first.`
      );
    }
    await deleteDoc(doc(db, 'businesses', businessId, 'categories', categoryId));
  },
};

export const productService = {
  /**
   * Get all active and archived products
   */
  async getProducts(businessId: string): Promise<Product[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getProducts(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'products'),
      orderBy('name', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
  },

  /**
   * Get single product by ID
   */
  async getProduct(businessId: string, productId: string): Promise<Product | null> {
    if (!isFirebaseConfigured) {
      return mockStore.getProducts(businessId).find((p) => p.id === productId) || null;
    }
    const snap = await getDoc(doc(db, 'businesses', businessId, 'products', productId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Product;
  },

  /**
   * Create a new product with unique SKU verification
   */
  async addProduct(
    businessId: string,
    productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
    userId: string,
    _userName?: string
  ): Promise<string> {
    if (!isFirebaseConfigured) {
      const p = mockStore.addProduct(productData, businessId);
      return p.id;
    }
    if (productData.sku?.trim()) {
      const skuQ = query(
        collection(db, 'businesses', businessId, 'products'),
        where('sku', '==', productData.sku.trim())
      );
      const skuSnap = await getDocs(skuQ);
      if (!skuSnap.empty) {
        throw new Error(`A product with SKU "${productData.sku}" already exists.`);
      }
    }

    const prodRef = doc(collection(db, 'businesses', businessId, 'products'));
    const initialQty = Number(productData.quantity) || 0;

    await setDoc(prodRef, {
      ...productData,
      quantity: initialQty,
      costPrice: Number(productData.costPrice) || 0,
      sellingPrice: Number(productData.sellingPrice) || 0,
      lowStockThreshold: Number(productData.lowStockThreshold) || 10,
      isActive: productData.isActive !== false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (initialQty > 0) {
      const moveRef = doc(collection(db, 'businesses', businessId, 'stockMovements'));
      await setDoc(moveRef, {
        productId: prodRef.id,
        productName: productData.name,
        type: 'adjustment',
        quantityChange: initialQty,
        quantityBefore: 0,
        quantityAfter: initialQty,
        unitCost: Number(productData.costPrice) || 0,
        reason: 'Initial stock entry on product creation',
        createdBy: userId,
        createdAt: serverTimestamp(),
      });
    }

    await auditService.log(
      businessId,
      userId,
      _userName || auth.currentUser?.displayName || auth.currentUser?.email || '',
      'product_added',
      'product',
      prodRef.id,
      `Added product "${productData.name}" (SKU: ${productData.sku || 'N/A'}, Qty: ${initialQty})`
    );

    return prodRef.id;
  },

  /**
   * Update product details
   */
  async updateProduct(
    businessId: string,
    productId: string,
    productData: Partial<Product>
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateProduct(productId, productData, businessId);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId, 'products', productId), {
      ...productData,
      updatedAt: serverTimestamp(),
    });

    await auditService.log(
      businessId,
      auth.currentUser?.uid || 'system',
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      productData.isActive === false ? 'product_archived' : 'product_updated',
      'product',
      productId,
      productData.isActive === false
        ? `Archived product "${productData.name || productId}"`
        : `Updated product "${productData.name || productId}"`
    );
  },

  /**
   * Archive product
   */
  async archiveProduct(businessId: string, productId: string): Promise<void> {
    return this.toggleActive(businessId, productId, true);
  },

  /**
   * Archive / Toggle active status
   */
  async toggleActive(businessId: string, productId: string, currentStatus: boolean): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateProduct(productId, { isActive: !currentStatus }, businessId);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId, 'products', productId), {
      isActive: !currentStatus,
      updatedAt: serverTimestamp(),
    });
  },

  /**
   * Delete product
   */
  async deleteProduct(businessId: string, productId: string): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.deleteProduct(productId, businessId);
      return;
    }
    await deleteDoc(doc(db, 'businesses', businessId, 'products', productId));
  },
};
