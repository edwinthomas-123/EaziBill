import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Download,
  FileSpreadsheet,
  MessageCircle,
  Printer,
} from 'lucide-react';
import { db } from '../db/database';
import type { Bill, Language, ShopSettings } from '../types';
import { t } from '../i18n/translations';
import { formatCurrency } from '../utils/billing';
import {
  buildGstr1Csv,
  buildGstr1Json,
  downloadTextFile,
} from '../utils/gstExport';
import { openWhatsAppBill } from '../utils/whatsapp';

interface ReportsPageProps {
  lang: Language;
  settings: ShopSettings;
  onPrintBill: (bill: Bill) => void;
}

export function ReportsPage({ lang, settings, onPrintBill }: ReportsPageProps) {
  const bills =
    useLiveQuery(() => db.bills.orderBy('date').reverse().toArray(), []) ?? [];

  const todaySummary = useMemo(() => {
    const todayPrefix = new Date().toISOString().split('T')[0];
    let sales = 0;
    let profit = 0;
    let cash = 0;
    let upi = 0;
    let khata = 0;
    let count = 0;

    for (const bill of bills) {
      if (!bill.date.startsWith(todayPrefix)) continue;
      count++;
      sales += bill.total;
      cash += bill.cashAmount;
      upi += bill.upiAmount;
      khata += bill.khataAmount;

      const cost = bill.items.reduce(
        (sum, item) => sum + (item.purchasePrice || 0) * item.qty,
        0
      );
      profit += bill.total - cost;
    }

    return { sales, profit, cash, upi, khata, count };
  }, [bills]);

  const handleExportCsv = () => {
    const csv = buildGstr1Csv(bills);
    const stamp = new Date().toISOString().split('T')[0];
    downloadTextFile(`EaziBill-GSTR1-${stamp}.csv`, csv, 'text/csv');
  };

  const handleExportJson = () => {
    const json = buildGstr1Json(bills, settings);
    const stamp = new Date().toISOString().split('T')[0];
    downloadTextFile(`EaziBill-GSTR1-${stamp}.json`, json, 'application/json');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-heading text-xl font-extrabold text-[#0f172a]">
          {t(lang, 'reportsTitle')}
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#1d4ed8]" />
            <span>{t(lang, 'exportGstr1Csv')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            <Download className="h-4 w-4 text-[#1d4ed8]" />
            <span>{t(lang, 'exportGstr1Json')}</span>
          </button>
        </div>
      </div>

      {/* Clean KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs font-semibold text-[#64748b]">{t(lang, 'todaySales')}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-[#1d4ed8]">
            {formatCurrency(todaySummary.sales)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748b]">
            {todaySummary.count} {t(lang, 'billsToday')}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs font-semibold text-[#64748b]">{t(lang, 'todayProfit')}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-[#0f172a]">
            {formatCurrency(todaySummary.profit)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs font-semibold text-[#64748b]">{t(lang, 'cashDrawer')}</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-[#0f172a]">
            {formatCurrency(todaySummary.cash)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-xs font-semibold text-[#64748b]">{t(lang, 'upiCollection')}</p>
          <p className="font-mono-num mt-1 text-xl font-extrabold text-[#0f172a]">
            {formatCurrency(todaySummary.upi)}
          </p>
          <p className="font-mono-num mt-0.5 text-xs font-bold text-[#c2410c]">
            {t(lang, 'khata')}: {formatCurrency(todaySummary.khata)}
          </p>
        </div>
      </div>

      {/* Recent Bills */}
      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white">
        <div className="border-b border-[#e2e8f0] px-4 py-3">
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[#475569]">
            {t(lang, 'recentBills')}
          </h2>
        </div>

        {bills.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748b]">
            No bills recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[#f1f5f9]">
            {bills.slice(0, 30).map((bill) => (
              <div
                key={bill.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-sm font-bold text-[#0f172a]">
                      {bill.invoiceNumber}
                    </span>
                    <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                      {bill.paymentMode}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748b]">
                    {new Date(bill.date).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    • {bill.items.length} items
                    {bill.customerName ? ` • ${bill.customerName}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-base font-extrabold text-[#1d4ed8]">
                    {formatCurrency(bill.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPrintBill(bill)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9]"
                    title={t(lang, 'printReceipt')}
                  >
                    <Printer className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openWhatsAppBill(bill, settings, lang)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    title={t(lang, 'whatsappBill')}
                  >
                    <MessageCircle className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
