import { QRCodeSVG } from 'qrcode.react';
import type { Bill, ShopSettings } from '../types';

interface ReceiptPrintProps {
  bill: Bill | null;
  settings: ShopSettings;
}

export function ReceiptPrint({ bill, settings }: ReceiptPrintProps) {
  if (!bill) return null;

  const isA4 = settings.printFormat === 'a4';
  const formatClass =
    settings.printFormat === '58mm'
      ? 'print-58mm'
      : settings.printFormat === '80mm'
      ? 'print-80mm'
      : 'print-a4';

  const dateStr = new Date(bill.date).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  if (isA4) {
    return (
      <div className={`hidden print-only ${formatClass} mx-auto bg-white text-black`}>
        <div className="border-b-2 border-black pb-3 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-bold uppercase">{settings.shopName}</h1>
            <p className="text-xs">{settings.address}</p>
            {settings.phone && <p className="text-xs">Ph: {settings.phone}</p>}
            {settings.gstin && <p className="text-xs font-semibold">GSTIN: {settings.gstin}</p>}
          </div>
          <div className="text-right">
            <h2 className="text-base font-bold uppercase">
              {settings.gstEnabled && settings.gstin ? 'Tax Invoice' : 'Bill / Estimate'}
            </h2>
            <p className="font-mono-num text-xs font-bold">{bill.invoiceNumber}</p>
            <p className="text-xs">{dateStr}</p>
          </div>
        </div>

        {bill.customerName && (
          <div className="py-2 border-b border-gray-300 text-xs">
            <span className="font-semibold">Customer:</span> {bill.customerName}
            {bill.customerPhone ? ` (${bill.customerPhone})` : ''}
          </div>
        )}

        <table className="w-full border-collapse my-3 text-xs">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1.5">#</th>
              <th className="py-1.5">Item</th>
              <th className="py-1.5">HSN</th>
              <th className="py-1.5 text-right">Qty</th>
              <th className="py-1.5 text-right">Rate</th>
              {settings.gstEnabled && <th className="py-1.5 text-right">GST%</th>}
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((item, idx) => (
              <tr key={idx} className="border-b border-gray-200">
                <td className="py-1.5">{idx + 1}</td>
                <td className="py-1.5 font-medium">{item.name}</td>
                <td className="py-1.5 font-mono-num">{item.hsnCode || '-'}</td>
                <td className="py-1.5 text-right font-mono-num">{item.qty}</td>
                <td className="py-1.5 text-right font-mono-num">₹{item.sellingPrice.toFixed(2)}</td>
                {settings.gstEnabled && (
                  <td className="py-1.5 text-right font-mono-num">{item.gstRate}%</td>
                )}
                <td className="py-1.5 text-right font-mono-num font-semibold">
                  ₹{item.lineTotal.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-between items-start pt-2 border-t border-black text-xs">
          <div className="space-y-1">
            <p>
              <span className="font-semibold">Payment:</span> {bill.paymentMode.toUpperCase()}
            </p>
            {settings.gstEnabled && (bill.cgstTotal > 0 || bill.igstTotal > 0) && (
              <p className="font-mono-num">
                CGST: ₹{bill.cgstTotal.toFixed(2)} | SGST: ₹{bill.sgstTotal.toFixed(2)}
                {bill.igstTotal > 0 ? ` | IGST: ₹${bill.igstTotal.toFixed(2)}` : ''}
              </p>
            )}
          </div>
          <div className="text-right space-y-1 font-mono-num">
            <div>Subtotal: ₹{bill.subtotal.toFixed(2)}</div>
            {bill.discountAmount > 0 && <div>Discount: -₹{bill.discountAmount.toFixed(2)}</div>}
            <div className="text-base font-bold border-t border-black pt-1">
              Total: ₹{bill.total.toFixed(2)}
            </div>
          </div>
        </div>

        {settings.eaziQrReviewLink && (
          <div className="mt-6 pt-3 border-t border-dashed border-gray-400 flex items-center gap-3 text-xs">
            <QRCodeSVG value={settings.eaziQrReviewLink} size={56} />
            <div>
              <p className="font-bold">Thank you for shopping with us!</p>
              <p>Scan to rate us on Google (EaziQR)</p>
            </div>
          </div>
        )}
        <p className="mt-4 text-center text-[10px] text-gray-500">
          Powered by EaziBill • by EaziBusiness
        </p>
      </div>
    );
  }

  // 58mm / 80mm Thermal Roll Layout
  return (
    <div className={`hidden print-only ${formatClass} mx-auto bg-white text-black font-mono`}>
      <div className="text-center border-b border-dashed border-black pb-2">
        <div className="font-bold text-sm uppercase">{settings.shopName}</div>
        {settings.address && <div className="text-[10px]">{settings.address}</div>}
        {settings.phone && <div className="text-[10px]">Ph: {settings.phone}</div>}
        {settings.gstin && <div className="text-[10px]">GSTIN: {settings.gstin}</div>}
      </div>

      <div className="py-1.5 border-b border-dashed border-black text-[10px]">
        <div className="flex justify-between">
          <span>Bill: {bill.invoiceNumber}</span>
        </div>
        <div>{dateStr}</div>
        {bill.customerName && <div>Cust: {bill.customerName}</div>}
      </div>

      <div className="py-1.5 border-b border-dashed border-black">
        <div className="flex justify-between font-bold border-b border-black pb-0.5 mb-1">
          <span>Item</span>
          <span>Qty x Rate = Amt</span>
        </div>
        {bill.items.map((item, idx) => (
          <div key={idx} className="mb-1">
            <div className="font-medium truncate">{item.name}</div>
            <div className="flex justify-between text-[10px]">
              <span>
                {item.qty} x {item.sellingPrice.toFixed(2)}
              </span>
              <span className="font-bold">₹{item.lineTotal.toFixed(2)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="py-1.5 border-b border-dashed border-black space-y-0.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>₹{bill.subtotal.toFixed(2)}</span>
        </div>
        {bill.discountAmount > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>-₹{bill.discountAmount.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-sm pt-0.5 border-t border-black">
          <span>TOTAL</span>
          <span>₹{bill.total.toFixed(2)}</span>
        </div>
        <div className="text-[10px]">Mode: {bill.paymentMode.toUpperCase()}</div>
        {settings.gstEnabled && (bill.cgstTotal > 0 || bill.sgstTotal > 0) && (
          <div className="text-[9px]">
            Incl. CGST ₹{bill.cgstTotal.toFixed(2)} + SGST ₹{bill.sgstTotal.toFixed(2)}
          </div>
        )}
      </div>

      {settings.eaziQrReviewLink && (
        <div className="pt-2 text-center flex flex-col items-center">
          <div className="text-[10px] font-bold mb-1">Rate us on Google!</div>
          <QRCodeSVG value={settings.eaziQrReviewLink} size={64} />
        </div>
      )}

      <div className="pt-2 text-center text-[9px]">
        <div>Thank You! Visit Again</div>
        <div>EaziBill by EaziBusiness</div>
      </div>
    </div>
  );
}
