import { Timestamp } from 'firebase/firestore';

export type FirestoreDate = Timestamp | Date | string;

export type UserRole = 'owner' | 'admin' | 'manager' | 'staff' | 'viewer';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  activeBusinessId?: string;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface Business {
  id: string;
  name: string;
  ownerId: string;
  currency: string; // default PKR
  timezone: string; // default Asia/Karachi
  address?: string;
  phone?: string;
  lowStockThreshold: number;
  preventNegativeStock?: boolean;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface BusinessMember {
  id?: string;
  userId: string;
  role: UserRole;
  permissions?: string[];
  status: 'active' | 'invited' | 'disabled';
  email?: string;
  fullName?: string;
  joinedAt: FirestoreDate;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  imageUrls?: string[];
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  lowStockThreshold: number;
  unit: string;
  isActive: boolean;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export type MovementType = 'purchase' | 'sale' | 'return' | 'adjustment' | 'damaged';

export interface StockMovement {
  id: string;
  productId: string;
  productName?: string;
  type: MovementType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  unitCost: number;
  referenceType?: 'sale' | 'purchase' | 'return' | 'manual';
  referenceId?: string;
  reason?: string;
  createdBy: string;
  createdByName?: string;
  createdAt: FirestoreDate;
}

export interface SaleItem {
  id?: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  discount: number;
  lineTotal: number;
  createdAt?: FirestoreDate;
}

export interface Sale {
  id: string;
  saleNumber: string;
  customerId?: string;
  customerName?: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  paymentMethod?: string;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  status: 'completed' | 'returned' | 'partially_returned' | 'voided';
  notes?: string;
  itemsCount?: number;
  createdBy: string;
  createdByName?: string;
  soldAt: FirestoreDate;
  createdAt: FirestoreDate;
  items?: SaleItem[];
}

export interface Payment {
  id: string;
  saleId: string;
  amount: number;
  method: 'cash' | 'card' | 'bank_transfer' | 'other' | string;
  reference?: string;
  receivedBy: string;
  paidAt: FirestoreDate;
  createdAt: FirestoreDate;
}

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  isActive: boolean;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface PurchaseItem {
  id?: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  receivedQuantity: number;
  unitCost: number;
  lineTotal: number;
  createdAt?: FirestoreDate;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName?: string;
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  status: 'ordered' | 'received' | 'partially_received' | 'cancelled';
  itemsCount?: number;
  purchasedAt: FirestoreDate;
  createdBy: string;
  createdAt: FirestoreDate;
  items?: PurchaseItem[];
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  totalPurchases?: number;
  totalSpent?: number;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  paymentMethod: string;
  notes?: string;
  expenseDate: FirestoreDate;
  createdBy: string;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
}

export interface ReturnItem {
  id?: string;
  productId: string;
  productName?: string;
  originalSaleItemId: string;
  quantity: number;
  refundAmount: number;
  restock: boolean;
  createdAt?: FirestoreDate;
}

export interface SaleReturn {
  id: string;
  returnNumber: string;
  saleId: string;
  saleNumber?: string;
  reason: string;
  refundAmount: number;
  status: 'completed' | 'cancelled';
  createdBy: string;
  returnedAt: FirestoreDate;
  createdAt: FirestoreDate;
  items?: ReturnItem[];
}

export type Return = SaleReturn;

export interface AuditLog {
  id: string;
  actorId: string;
  actorName?: string;
  actorRole?: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: FirestoreDate;
}
