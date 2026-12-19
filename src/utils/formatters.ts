import { Timestamp } from 'firebase/firestore';

/**
 * Format a number into currency string with symbol
 * Default currency is PKR as per specification.
 */
export function formatCurrency(amount: number | undefined | null, currency: string = 'PKR'): string {
  const value = Number(amount) || 0;
  
  const symbols: Record<string, string> = {
    PKR: '₨',
    USD: '$',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    CAD: 'CA$',
    AUD: 'AU$',
    AED: 'AED',
    SAR: 'SAR'
  };

  const symbol = symbols[currency] || currency;
  const formattedNumber = value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${symbol} ${formattedNumber}`;
}

/**
 * Convert Firestore Timestamp or ISO string to Date object
 */
export function toDate(val: any): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val instanceof Timestamp) return val.toDate();
  if (typeof val === 'object' && 'seconds' in val) {
    return new Date(val.seconds * 1000);
  }
  return new Date(val);
}

/**
 * Format date for display
 */
export function formatDate(val: any, timezone: string = 'Asia/Karachi'): string {
  if (!val) return '--';
  const d = toDate(val);
  if (isNaN(d.getTime())) return '--';

  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}

/**
 * Format date and time for display
 */
export function formatDateTime(val: any, timezone: string = 'Asia/Karachi'): string {
  if (!val) return '--';
  const d = toDate(val);
  if (isNaN(d.getTime())) return '--';

  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return d.toLocaleString('en-GB');
  }
}

/**
 * Generate human readable transaction sequence number
 */
export function generateSeqNumber(prefix: string): string {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomStr = Math.floor(1000 + Math.random() * 9000).toString();
  return `${prefix}-${dateStr}-${randomStr}`;
}
