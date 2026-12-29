import type { Bill, ShopSettings } from '../types';

export function buildGstr1Csv(bills: Bill[]): string {
  const headers = [
    'Invoice Number',
    'Invoice Date',
    'Customer Name',
    'Customer Phone',
    'HSN',
    'Item Name',
    'Qty',
    'Taxable Value',
    'GST Rate %',
    'CGST',
    'SGST',
    'IGST',
    'Invoice Total',
  ];

  const rows: string[][] = [headers];

  for (const bill of bills) {
    const dateStr = new Date(bill.date).toISOString().split('T')[0];
    for (const item of bill.items) {
      rows.push([
        bill.invoiceNumber,
        dateStr,
        bill.customerName || 'Walk-in',
        bill.customerPhone || '',
        item.hsnCode || '',
        item.name,
        String(item.qty),
        item.taxableValue.toFixed(2),
        String(item.gstRate),
        item.cgst.toFixed(2),
        item.sgst.toFixed(2),
        item.igst.toFixed(2),
        item.lineTotal.toFixed(2),
      ]);
    }
  }

  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

export function buildGstr1Json(bills: Bill[], settings: ShopSettings): string {
  const now = new Date();
  const fp = `${String(now.getMonth() + 1).padStart(2, '0')}${now.getFullYear()}`;

  // Group B2CS (retail cash/walk-in) by GST rate
  const rateBuckets = new Map<
    number,
    { txval: number; camt: number; samt: number; iamt: number }
  >();

  const hsnMap = new Map<
    string,
    { hsn_sc: string; desc: string; qty: number; val: number; txval: number; camt: number; samt: number; iamt: number; rt: number }
  >();

  for (const bill of bills) {
    for (const item of bill.items) {
      const bucket = rateBuckets.get(item.gstRate) || {
        txval: 0,
        camt: 0,
        samt: 0,
        iamt: 0,
      };
      bucket.txval += item.taxableValue;
      bucket.camt += item.cgst;
      bucket.samt += item.sgst;
      bucket.iamt += item.igst;
      rateBuckets.set(item.gstRate, bucket);

      const hsnKey = `${item.hsnCode || 'NA'}-${item.gstRate}`;
      const hsnEntry = hsnMap.get(hsnKey) || {
        hsn_sc: item.hsnCode || 'NA',
        desc: item.name,
        qty: 0,
        val: 0,
        txval: 0,
        camt: 0,
        samt: 0,
        iamt: 0,
        rt: item.gstRate,
      };
      hsnEntry.qty += item.qty;
      hsnEntry.val += item.lineTotal;
      hsnEntry.txval += item.taxableValue;
      hsnEntry.camt += item.cgst;
      hsnEntry.samt += item.sgst;
      hsnEntry.iamt += item.igst;
      hsnMap.set(hsnKey, hsnEntry);
    }
  }

  const payload = {
    gstin: settings.gstin || 'UNREGISTERED',
    fp,
    b2cs: Array.from(rateBuckets.entries()).map(([rt, v]) => ({
      sply_ty: 'INTRA',
      pos: settings.stateCode || '32',
      typ: 'OE',
      rt,
      txval: Number(v.txval.toFixed(2)),
      camt: Number(v.camt.toFixed(2)),
      samt: Number(v.samt.toFixed(2)),
      iamt: Number(v.iamt.toFixed(2)),
    })),
    hsn: {
      data: Array.from(hsnMap.values()).map((h, i) => ({
        num: i + 1,
        ...h,
        val: Number(h.val.toFixed(2)),
        txval: Number(h.txval.toFixed(2)),
        camt: Number(h.camt.toFixed(2)),
        samt: Number(h.samt.toFixed(2)),
        iamt: Number(h.iamt.toFixed(2)),
      })),
    },
  };

  return JSON.stringify(payload, null, 2);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
