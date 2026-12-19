import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
import { Customer } from '@/types';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const customerService = {
  async getCustomers(businessId: string): Promise<Customer[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getCustomers(businessId);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'customers'),
      orderBy('name', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
  },

  async addCustomer(
    businessId: string,
    data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
    _userId?: string
  ): Promise<string> {
    if (!isFirebaseConfigured) {
      const c = mockStore.addCustomer(data, businessId);
      return c.id;
    }
    const ref = doc(collection(db, 'businesses', businessId, 'customers'));
    await setDoc(ref, {
      ...data,
      totalPurchases: 0,
      totalSpent: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await auditService.log(
      businessId,
      _userId || auth.currentUser?.uid || 'system',
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'customer_added',
      'customer',
      ref.id,
      `Added customer "${data.name}"`
    );

    return ref.id;
  },

  async createCustomer(
    businessId: string,
    data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
    userId?: string
  ): Promise<string> {
    return this.addCustomer(businessId, data, userId);
  },

  async updateCustomer(
    businessId: string,
    customerId: string,
    data: Partial<Customer>,
    _userId?: string
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.updateCustomer(customerId, data, businessId);
      return;
    }
    await updateDoc(doc(db, 'businesses', businessId, 'customers', customerId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  async deleteCustomer(
    businessId: string,
    customerId: string,
    _userId?: string
  ): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.deleteCustomer(customerId, businessId);
      return;
    }
    await deleteDoc(doc(db, 'businesses', businessId, 'customers', customerId));
  },
};
