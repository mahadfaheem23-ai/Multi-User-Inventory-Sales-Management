import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config';
import { Expense } from '@/types';
import { mockStore } from '../mock/mockStore';
import { auditService } from './auditService';

export const expenseService = {
  async getExpenses(businessId: string, limitCount: number = 50): Promise<Expense[]> {
    if (!isFirebaseConfigured) {
      return mockStore.getExpenses(businessId).slice(0, limitCount);
    }
    const q = query(
      collection(db, 'businesses', businessId, 'expenses'),
      orderBy('expenseDate', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense));
  },

  async addExpense(
    businessId: string,
    data: {
      title: string;
      category: string;
      amount: number;
      paymentMethod: string;
      notes?: string;
      expenseDate: Date | string;
    },
    userId: string
  ): Promise<string> {
    if (!isFirebaseConfigured) {
      const exp = mockStore.addExpense(
        {
          title: data.title.trim(),
          category: data.category,
          amount: Math.max(0, Number(data.amount) || 0),
          paymentMethod: data.paymentMethod,
          notes: data.notes?.trim() || '',
          expenseDate: new Date(data.expenseDate),
          createdBy: userId,
        },
        businessId
      );
      return exp.id;
    }

    const ref = doc(collection(db, 'businesses', businessId, 'expenses'));
    const expenseData: Omit<Expense, 'id'> = {
      title: data.title.trim(),
      category: data.category,
      amount: Math.max(0, Number(data.amount) || 0),
      paymentMethod: data.paymentMethod,
      notes: data.notes?.trim() || '',
      expenseDate: Timestamp.fromDate(new Date(data.expenseDate)),
      createdBy: userId,
      createdAt: serverTimestamp() as Timestamp,
      updatedAt: serverTimestamp() as Timestamp,
    };

    await setDoc(ref, expenseData);

    await auditService.log(
      businessId,
      userId,
      auth.currentUser?.displayName || auth.currentUser?.email || '',
      'expense_added',
      'expense',
      ref.id,
      `Recorded expense "${data.title.trim()}" (${data.category}, Amount: ${expenseData.amount})`
    );

    return ref.id;
  },

  async deleteExpense(businessId: string, expenseId: string): Promise<void> {
    if (!isFirebaseConfigured) {
      mockStore.deleteExpense(expenseId, businessId);
      return;
    }
    await deleteDoc(doc(db, 'businesses', businessId, 'expenses', expenseId));
  },
};
