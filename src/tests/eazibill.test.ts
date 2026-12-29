import 'fake-indexeddb/auto';
import { describe, expect, it, beforeEach } from 'vitest';
import {
  EaziBillDatabase,
  DEFAULT_SETTINGS,
  completeBillTransaction,
  recordKhataRepayment,
  adjustStock,
} from '../db/database';
import { buildUpiUri, calculateBillItems } from '../utils/billing';
import { buildGstr1Csv, buildGstr1Json } from '../utils/gstExport';
import { buildWhatsAppBillText } from '../utils/whatsapp';
import { decryptBackup, encryptBackup } from '../utils/backup';

describe('EaziBill Core Logic', () => {
  let testDb: EaziBillDatabase;

  beforeEach(async () => {
    testDb = new EaziBillDatabase(`TestDB_${Date.now()}_${Math.random()}`);
    await testDb.open();
  });

  it('calculates GST-inclusive bill items and discounts accurately', () => {
    const calc = calculateBillItems(
      [
        {
          productId: 1,
          barcode: '1234',
          name: 'Coffee 50g',
          qty: 2,
          sellingPrice: 118,
          mrp: 120,
          purchasePrice: 90,
          gstRate: 18,
          hsnCode: '2101',
          unit: 'pack',
        },
      ],
      'flat',
      0,
      true
    );

    expect(calc.subtotal).toBe(236);
    expect(calc.total).toBe(236);
    expect(calc.items[0].taxableValue).toBe(200);
    expect(calc.cgstTotal).toBe(18);
    expect(calc.sgstTotal).toBe(18);
  });

  it('builds valid UPI payment URI for exact bill amount', () => {
    const uri = buildUpiUri({
      upiId: 'shop@upi',
      upiName: 'Lakshmi Store',
      amount: 145.5,
      note: 'Bill 001',
    });
    expect(uri).toContain('upi://pay?');
    expect(uri).toContain('pa=shop%40upi');
    expect(uri).toContain('am=145.50');
    expect(uri).toContain('cu=INR');
  });

  it('executes atomic offline checkout, deducts stock, and updates Khata', async () => {
    const productId = Number(
      await testDb.products.add({
        barcode: '8901063010017',
        name: 'Parle-G',
        sellingPrice: 10,
        mrp: 10,
        purchasePrice: 8,
        stockQty: 20,
        lowStockThreshold: 5,
        gstRate: 5,
        unit: 'pack',
        updatedAt: new Date().toISOString(),
      })
    );

    const customerId = Number(
      await testDb.customers.add({
        name: 'Rajan',
        phone: '9847012345',
        khataBalance: 100,
        updatedAt: new Date().toISOString(),
      })
    );

    const calc = calculateBillItems(
      [
        {
          productId,
          barcode: '8901063010017',
          name: 'Parle-G',
          qty: 3,
          sellingPrice: 10,
          mrp: 10,
          purchasePrice: 8,
          gstRate: 5,
          unit: 'pack',
        },
      ],
      'flat',
      0,
      false
    );

    const bill = await completeBillTransaction(
      {
        date: new Date().toISOString(),
        items: calc.items,
        subtotal: calc.subtotal,
        discountType: 'flat',
        discountValue: 0,
        discountAmount: 0,
        cgstTotal: 0,
        sgstTotal: 0,
        igstTotal: 0,
        total: calc.total,
        paymentMode: 'khata',
        cashAmount: 0,
        upiAmount: 0,
        khataAmount: calc.total,
        customerId,
        customerName: 'Rajan',
        customerPhone: '9847012345',
        synced: false,
      },
      testDb
    );

    expect(bill.invoiceNumber).toMatch(/^EB-\d{8}-001$/);

    const updatedProduct = await testDb.products.get(productId);
    expect(updatedProduct?.stockQty).toBe(17);

    const updatedCustomer = await testDb.customers.get(customerId);
    expect(updatedCustomer?.khataBalance).toBe(130);

    await recordKhataRepayment(customerId, 50, 'Partial cash', testDb);
    const afterRepay = await testDb.customers.get(customerId);
    expect(afterRepay?.khataBalance).toBe(80);

    await adjustStock(productId, 5, 'purchase', 'Restock', testDb);
    const afterRestock = await testDb.products.get(productId);
    expect(afterRestock?.stockQty).toBe(22);
  });

  it('includes EaziQR Google Review link in WhatsApp E-Bill and exports GSTR-1', () => {
    const bill = {
      id: 1,
      invoiceNumber: 'EB-20261228-001',
      date: '2026-12-28T00:30:00.000Z',
      items: [
        {
          productId: 1,
          barcode: '123',
          name: 'Salt 1kg',
          qty: 1,
          sellingPrice: 28,
          purchasePrice: 24,
          gstRate: 0,
          hsnCode: '2501',
          taxableValue: 28,
          cgst: 0,
          sgst: 0,
          igst: 0,
          lineTotal: 28,
        },
      ],
      subtotal: 28,
      discountType: 'flat' as const,
      discountValue: 0,
      discountAmount: 0,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: 0,
      total: 28,
      paymentMode: 'cash' as const,
      cashAmount: 28,
      upiAmount: 0,
      khataAmount: 0,
      synced: false,
    };

    const waText = buildWhatsAppBillText(bill, DEFAULT_SETTINGS, 'en');
    expect(waText).toContain(DEFAULT_SETTINGS.eaziQrReviewLink);
    expect(waText).toContain('EB-20261228-001');

    const csv = buildGstr1Csv([bill]);
    expect(csv).toContain('EB-20261228-001');
    expect(csv).toContain('2501');

    const json = JSON.parse(buildGstr1Json([bill], DEFAULT_SETTINGS));
    expect(json.hsn.data[0].hsn_sc).toBe('2501');
  });

  it('encrypts and decrypts backup JSON with AES-GCM', async () => {
    const sample = JSON.stringify({ hello: 'eazibill', count: 42 });
    const encrypted = await encryptBackup(sample, 'secret-pin-123');
    expect(encrypted).toContain('"eazibillEncrypted":true');
    const decrypted = await decryptBackup(encrypted, 'secret-pin-123');
    expect(decrypted).toBe(sample);
  });
});
