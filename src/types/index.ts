export type Language = 'en' | 'ml';
export type PrintFormat = '58mm' | '80mm' | 'a4';
export type PaymentMode = 'cash' | 'upi' | 'split' | 'khata';
export type ProductUnit = 'pcs' | 'kg' | 'g' | 'ltr' | 'ml' | 'pack' | 'box';

export interface Product {
  id?: number;
  barcode: string;
  name: string;
  nameMl?: string;
  sellingPrice: number;
  mrp: number;
  purchasePrice: number;
  stockQty: number;
  lowStockThreshold: number;
  gstRate: number; // 0, 5, 12, 18, 28
  hsnCode?: string;
  unit: ProductUnit;
  updatedAt: string;
}

export interface CartItem {
  productId: number;
  barcode: string;
  name: string;
  nameMl?: string;
  qty: number;
  sellingPrice: number;
  mrp: number;
  purchasePrice: number;
  gstRate: number;
  hsnCode?: string;
  unit: ProductUnit;
}

export interface BillItem {
  productId: number;
  barcode: string;
  name: string;
  qty: number;
  sellingPrice: number;
  purchasePrice: number;
  gstRate: number;
  hsnCode?: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

export interface Bill {
  id?: number;
  invoiceNumber: string;
  date: string;
  items: BillItem[];
  subtotal: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
  discountAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  total: number;
  paymentMode: PaymentMode;
  cashAmount: number;
  upiAmount: number;
  khataAmount: number;
  customerId?: number;
  customerName?: string;
  customerPhone?: string;
  isInterstate?: boolean;
  synced: boolean;
}

export interface StockMovement {
  id?: number;
  productId: number;
  productName: string;
  type: 'sale' | 'purchase' | 'damage' | 'expiry' | 'adjustment';
  qtyDelta: number;
  note: string;
  date: string;
}

export interface Customer {
  id?: number;
  name: string;
  phone: string;
  khataBalance: number;
  updatedAt: string;
}

export interface KhataTransaction {
  id?: number;
  customerId: number;
  type: 'credit' | 'repayment';
  amount: number;
  billId?: number;
  invoiceNumber?: string;
  note: string;
  date: string;
}

export interface ShopSettings {
  id: string;
  shopName: string;
  shopNameMl?: string;
  address: string;
  phone: string;
  gstin: string;
  gstEnabled: boolean;
  stateCode: string;
  upiId: string;
  upiName: string;
  eaziQrReviewLink: string;
  language: Language;
  printFormat: PrintFormat;
  cloudSyncUrl: string;
  lastBackupAt?: string;
}
