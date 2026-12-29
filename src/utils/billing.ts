import type { BillItem, CartItem } from '../types';

export function calculateBillItems(
  cart: CartItem[],
  discountType: 'flat' | 'percent',
  discountValue: number,
  gstEnabled: boolean,
  isInterstate = false
): {
  items: BillItem[];
  subtotal: number;
  discountAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  total: number;
} {
  const subtotal = Number(
    cart.reduce((sum, item) => sum + item.sellingPrice * item.qty, 0).toFixed(2)
  );

  let discountAmount = 0;
  if (discountValue > 0 && subtotal > 0) {
    discountAmount =
      discountType === 'percent'
        ? Number(((subtotal * Math.min(discountValue, 100)) / 100).toFixed(2))
        : Number(Math.min(discountValue, subtotal).toFixed(2));
  }

  const total = Number(Math.max(0, subtotal - discountAmount).toFixed(2));
  const discountRatio = subtotal > 0 ? total / subtotal : 1;

  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const items: BillItem[] = cart.map((item) => {
    const grossLine = item.sellingPrice * item.qty;
    const netLine = Number((grossLine * discountRatio).toFixed(2));
    const rate = gstEnabled ? item.gstRate || 0 : 0;

    // Selling prices in Indian retail are tax-inclusive
    const taxableValue =
      rate > 0 ? Number((netLine / (1 + rate / 100)).toFixed(2)) : netLine;
    const taxAmount = Number((netLine - taxableValue).toFixed(2));

    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    if (taxAmount > 0) {
      if (isInterstate) {
        igst = taxAmount;
      } else {
        cgst = Number((taxAmount / 2).toFixed(2));
        sgst = Number((taxAmount - cgst).toFixed(2));
      }
    }

    cgstTotal = Number((cgstTotal + cgst).toFixed(2));
    sgstTotal = Number((sgstTotal + sgst).toFixed(2));
    igstTotal = Number((igstTotal + igst).toFixed(2));

    return {
      productId: item.productId,
      barcode: item.barcode,
      name: item.name,
      qty: item.qty,
      sellingPrice: item.sellingPrice,
      purchasePrice: item.purchasePrice,
      gstRate: rate,
      hsnCode: item.hsnCode,
      taxableValue,
      cgst,
      sgst,
      igst,
      lineTotal: netLine,
    };
  });

  return {
    items,
    subtotal,
    discountAmount,
    cgstTotal,
    sgstTotal,
    igstTotal,
    total,
  };
}

export function buildUpiUri(params: {
  upiId: string;
  upiName: string;
  amount: number;
  note?: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.upiName.trim() || 'Shop');
  const am = params.amount.toFixed(2);
  const tn = encodeURIComponent(params.note || 'Bill Payment');
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function playScanBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
