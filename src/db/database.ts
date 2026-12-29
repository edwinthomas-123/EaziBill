import Dexie, { type EntityTable } from 'dexie';
import type {
  Bill,
  Customer,
  KhataTransaction,
  Product,
  ShopSettings,
  StockMovement,
} from '../types';

export class EaziBillDatabase extends Dexie {
  products!: EntityTable<Product, 'id'>;
  bills!: EntityTable<Bill, 'id'>;
  stockMovements!: EntityTable<StockMovement, 'id'>;
  customers!: EntityTable<Customer, 'id'>;
  khataTransactions!: EntityTable<KhataTransaction, 'id'>;
  settings!: EntityTable<ShopSettings, 'id'>;

  constructor(name = 'EaziBillDB') {
    super(name);
    this.version(1).stores({
      products: '++id, &barcode, name, stockQty, lowStockThreshold',
      bills: '++id, &invoiceNumber, date, paymentMode, customerId',
      stockMovements: '++id, productId, type, date',
      customers: '++id, name, phone, khataBalance',
      khataTransactions: '++id, customerId, type, date',
      settings: 'id',
    });
  }
}

export const db = new EaziBillDatabase();

export const DEFAULT_SETTINGS: ShopSettings = {
  id: 'default',
  shopName: 'Lakshmi Kirana & General Store',
  shopNameMl: 'ലക്ഷ്മി കിരാന & ജനറൽ സ്റ്റോർ',
  address: 'MG Road, Kochi, Kerala 682016',
  phone: '9876543210',
  gstin: '',
  gstEnabled: false,
  stateCode: '32',
  upiId: 'lakshmistore@upi',
  upiName: 'Lakshmi Store',
  eaziQrReviewLink: 'https://g.page/r/eaziqr-demo-review/review',
  language: 'en',
  printFormat: '58mm',
  cloudSyncUrl: '',
};

const STARTER_PRODUCTS: Omit<Product, 'id'>[] = [
  {
    barcode: '8901063010017',
    name: 'Parle-G Gold Biscuits 100g',
    nameMl: 'പാർലെ-ജി ബിസ്കറ്റ്',
    sellingPrice: 10,
    mrp: 10,
    purchasePrice: 8.5,
    stockQty: 48,
    lowStockThreshold: 10,
    gstRate: 5,
    hsnCode: '1905',
    unit: 'pack',
    updatedAt: new Date().toISOString(),
  },
  {
    barcode: '8901030865237',
    name: 'Tata Salt 1kg',
    nameMl: 'ടാറ്റാ ഉപ്പ് 1kg',
    sellingPrice: 28,
    mrp: 28,
    purchasePrice: 24,
    stockQty: 25,
    lowStockThreshold: 8,
    gstRate: 0,
    hsnCode: '2501',
    unit: 'pack',
    updatedAt: new Date().toISOString(),
  },
  {
    barcode: '8901058851298',
    name: 'Maggi 2-Min Noodles 70g',
    nameMl: 'മാഗി നൂഡിൽസ്',
    sellingPrice: 14,
    mrp: 14,
    purchasePrice: 12,
    stockQty: 6,
    lowStockThreshold: 10,
    gstRate: 12,
    hsnCode: '1902',
    unit: 'pack',
    updatedAt: new Date().toISOString(),
  },
  {
    barcode: '8901262010016',
    name: 'Amul Taaza Milk 500ml',
    nameMl: 'അമുൽ പാൽ 500ml',
    sellingPrice: 28,
    mrp: 28,
    purchasePrice: 25.5,
    stockQty: 18,
    lowStockThreshold: 6,
    gstRate: 0,
    hsnCode: '0401',
    unit: 'pack',
    updatedAt: new Date().toISOString(),
  },
  {
    barcode: '8901030704352',
    name: 'Bru Instant Coffee 50g',
    nameMl: 'ബ്രൂ കോഫി 50g',
    sellingPrice: 115,
    mrp: 120,
    purchasePrice: 98,
    stockQty: 4,
    lowStockThreshold: 5,
    gstRate: 18,
    hsnCode: '2101',
    unit: 'pack',
    updatedAt: new Date().toISOString(),
  },
  {
    barcode: '2000000000011',
    name: 'Matta Rice 1kg (Loose)',
    nameMl: 'മട്ട അരി 1kg',
    sellingPrice: 54,
    mrp: 58,
    purchasePrice: 46,
    stockQty: 40,
    lowStockThreshold: 10,
    gstRate: 0,
    hsnCode: '1006',
    unit: 'kg',
    updatedAt: new Date().toISOString(),
  },
];

const STARTER_CUSTOMERS: Omit<Customer, 'id'>[] = [
  {
    name: 'Rajan Nair',
    phone: '9847012345',
    khataBalance: 450,
    updatedAt: new Date().toISOString(),
  },
  {
    name: 'Suhara Beevi',
    phone: '9895067890',
    khataBalance: 180,
    updatedAt: new Date().toISOString(),
  },
];

export async function initializeDatabase(database: EaziBillDatabase = db): Promise<void> {
  const existingSettings = await database.settings.get('default');
  if (!existingSettings) {
    await database.settings.put(DEFAULT_SETTINGS);
  }

  const productCount = await database.products.count();
  if (productCount === 0 && !existingSettings) {
    await database.products.bulkAdd(STARTER_PRODUCTS);
    const customerIds = await database.customers.bulkAdd(STARTER_CUSTOMERS, {
      allKeys: true,
    });
    if (customerIds.length >= 2) {
      await database.khataTransactions.bulkAdd([
        {
          customerId: Number(customerIds[0]),
          type: 'credit',
          amount: 450,
          note: 'Opening balance',
          date: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
        {
          customerId: Number(customerIds[1]),
          type: 'credit',
          amount: 180,
          note: 'Monthly groceries',
          date: new Date(Date.now() - 86400000).toISOString(),
        },
      ]);
    }
  }
}

export async function generateInvoiceNumber(database: EaziBillDatabase = db): Promise<string> {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const prefix = `EB-${y}${m}${d}-`;
  const todaysCount = await database.bills
    .where('invoiceNumber')
    .startsWith(prefix)
    .count();
  return `${prefix}${String(todaysCount + 1).padStart(3, '0')}`;
}

export async function completeBillTransaction(
  billInput: Omit<Bill, 'id' | 'invoiceNumber'>,
  database: EaziBillDatabase = db
): Promise<Bill> {
  return database.transaction(
    'rw',
    [database.bills, database.products, database.stockMovements, database.customers, database.khataTransactions],
    async () => {
      const invoiceNumber = await generateInvoiceNumber(database);
      const billToSave: Omit<Bill, 'id'> = {
        ...billInput,
        invoiceNumber,
      };

      const billId = Number(await database.bills.add(billToSave));
      const savedBill: Bill = { ...billToSave, id: billId };

      // Deduct stock & log movement
      for (const item of savedBill.items) {
        const product = await database.products.get(item.productId);
        if (product) {
          const nextStock = Math.max(0, Number((product.stockQty - item.qty).toFixed(3)));
          await database.products.update(item.productId, {
            stockQty: nextStock,
            updatedAt: savedBill.date,
          });
        }
        await database.stockMovements.add({
          productId: item.productId,
          productName: item.name,
          type: 'sale',
          qtyDelta: -item.qty,
          note: `Sale ${invoiceNumber}`,
          date: savedBill.date,
        });
      }

      // Record Khata credit if applicable
      if (savedBill.khataAmount > 0 && savedBill.customerId) {
        const customer = await database.customers.get(savedBill.customerId);
        if (customer) {
          await database.customers.update(savedBill.customerId, {
            khataBalance: Number((customer.khataBalance + savedBill.khataAmount).toFixed(2)),
            updatedAt: savedBill.date,
          });
          await database.khataTransactions.add({
            customerId: savedBill.customerId,
            type: 'credit',
            amount: savedBill.khataAmount,
            billId,
            invoiceNumber,
            note: `Bill ${invoiceNumber}`,
            date: savedBill.date,
          });
        }
      }

      return savedBill;
    }
  );
}

export async function adjustStock(
  productId: number,
  qtyDelta: number,
  type: StockMovement['type'],
  note: string,
  database: EaziBillDatabase = db
): Promise<void> {
  await database.transaction('rw', [database.products, database.stockMovements], async () => {
    const product = await database.products.get(productId);
    if (!product) throw new Error('Product not found');
    const nextQty = Math.max(0, Number((product.stockQty + qtyDelta).toFixed(3)));
    const now = new Date().toISOString();
    await database.products.update(productId, {
      stockQty: nextQty,
      updatedAt: now,
    });
    await database.stockMovements.add({
      productId,
      productName: product.name,
      type,
      qtyDelta,
      note,
      date: now,
    });
  });
}

export async function recordKhataRepayment(
  customerId: number,
  amount: number,
  note: string,
  database: EaziBillDatabase = db
): Promise<void> {
  if (amount <= 0) throw new Error('Repayment amount must be positive');
  await database.transaction('rw', [database.customers, database.khataTransactions], async () => {
    const customer = await database.customers.get(customerId);
    if (!customer) throw new Error('Customer not found');
    const now = new Date().toISOString();
    const nextBalance = Math.max(0, Number((customer.khataBalance - amount).toFixed(2)));
    await database.customers.update(customerId, {
      khataBalance: nextBalance,
      updatedAt: now,
    });
    await database.khataTransactions.add({
      customerId,
      type: 'repayment',
      amount,
      note: note || 'Cash/UPI repayment',
      date: now,
    });
  });
}
