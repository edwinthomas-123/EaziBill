import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  IndianRupee,
  MessageCircle,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { db, recordKhataRepayment } from '../db/database';
import type { Customer, Language, ShopSettings } from '../types';
import { t } from '../i18n/translations';
import { formatCurrency } from '../utils/billing';
import { openWhatsAppKhataReminder } from '../utils/whatsapp';

interface KhataPageProps {
  lang: Language;
  settings: ShopSettings;
}

export function KhataPage({ lang, settings }: KhataPageProps) {
  const customers = useLiveQuery(() => db.customers.orderBy('name').toArray(), []) ?? [];
  const transactions =
    useLiveQuery(() => db.khataTransactions.orderBy('date').reverse().toArray(), []) ?? [];

  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const [repayCustomer, setRepayCustomer] = useState<Customer | null>(null);
  const [repayAmt, setRepayAmt] = useState('');
  const [repayNote, setRepayNote] = useState('');

  const [ledgerCustomer, setLedgerCustomer] = useState<Customer | null>(null);

  const totalUdhaar = useMemo(
    () => customers.reduce((sum, c) => sum + (c.khataBalance || 0), 0),
    [customers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? customers.filter(
          (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
        )
      : customers;
    return [...list].sort((a, b) => b.khataBalance - a.khataBalance);
  }, [customers, search]);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await db.customers.add({
      name: newName.trim(),
      phone: newPhone.trim(),
      khataBalance: 0,
      updatedAt: new Date().toISOString(),
    });
    setNewName('');
    setNewPhone('');
    setAddOpen(false);
  };

  const handleRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayCustomer?.id) return;
    const amt = Number(repayAmt);
    if (!amt || amt <= 0) return;
    await recordKhataRepayment(repayCustomer.id, amt, repayNote.trim());
    setRepayCustomer(null);
    setRepayAmt('');
    setRepayNote('');
  };

  const customerLedger = useMemo(() => {
    if (!ledgerCustomer?.id) return [];
    return transactions.filter((tx) => tx.customerId === ledgerCustomer.id);
  }, [transactions, ledgerCustomer]);

  return (
    <div className="space-y-4">
      {/* Minimal Summary Card */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
            {t(lang, 'totalToCollect')}
          </p>
          <p className="font-mono-num mt-1 text-3xl font-extrabold text-[#c2410c]">
            {formatCurrency(totalUdhaar)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] px-4 text-sm font-bold text-white hover:bg-[#2563eb]"
        >
          <UserPlus className="h-4 w-4" />
          <span>{t(lang, 'addCustomer')}</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer name or phone..."
          className="h-11 w-full rounded-xl border border-[#cbd5e1] bg-white pl-10 pr-4 text-sm focus:border-[#1d4ed8] focus:outline-none"
        />
      </div>

      {/* Clean Customer List */}
      <div className="divide-y divide-[#e2e8f0] overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white">
        {filtered.map((customer) => {
          const hasDue = customer.khataBalance > 0;
          return (
            <div
              key={customer.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <button
                type="button"
                onClick={() => setLedgerCustomer(customer)}
                className="flex items-center justify-between text-left sm:block"
              >
                <div>
                  <h3 className="font-heading text-base font-bold text-[#0f172a] hover:underline">
                    {customer.name}
                  </h3>
                  <p className="font-mono-num text-xs text-[#64748b]">
                    {customer.phone || 'No phone'}
                  </p>
                </div>
                <span
                  className={`font-mono-num rounded-lg px-2.5 py-1 text-sm font-extrabold sm:hidden ${
                    hasDue
                      ? 'bg-[#fff7ed] text-[#c2410c]'
                      : 'bg-[#f1f5f9] text-[#475569]'
                  }`}
                >
                  {hasDue ? formatCurrency(customer.khataBalance) : t(lang, 'settled')}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <span
                  className={`font-mono-num hidden rounded-lg px-2.5 py-1 text-sm font-extrabold sm:inline-block ${
                    hasDue
                      ? 'bg-[#fff7ed] text-[#c2410c]'
                      : 'bg-[#f1f5f9] text-[#475569]'
                  }`}
                >
                  {hasDue ? formatCurrency(customer.khataBalance) : t(lang, 'settled')}
                </span>

                <button
                  type="button"
                  disabled={!hasDue}
                  onClick={() => {
                    setRepayCustomer(customer);
                    setRepayAmt(String(customer.khataBalance));
                    setRepayNote('Cash repayment');
                  }}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1d4ed8] px-3.5 text-xs font-bold text-white hover:bg-[#2563eb] disabled:opacity-35 sm:flex-none"
                >
                  <IndianRupee className="h-3.5 w-3.5" />
                  <span>{t(lang, 'recordRepayment')}</span>
                </button>

                <button
                  type="button"
                  disabled={!hasDue}
                  onClick={() => openWhatsAppKhataReminder(customer, settings, lang)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-35"
                  title={t(lang, 'whatsappReminder')}
                >
                  <MessageCircle className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setLedgerCustomer(customer)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9]"
                  title="Ledger"
                >
                  <BookOpen className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Customer Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold">{t(lang, 'addCustomer')}</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="space-y-3">
              <input
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t(lang, 'customerName')}
                className="h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder={t(lang, 'customerPhone')}
                className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
              />
              <button
                type="submit"
                className="h-12 w-full rounded-xl bg-[#1d4ed8] text-sm font-bold text-white hover:bg-[#2563eb]"
              >
                {t(lang, 'saveItem')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Repayment Modal */}
      {repayCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold">
                {repayCustomer.name}
              </h3>
              <button
                type="button"
                onClick={() => setRepayCustomer(null)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRepaySubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#475569]">
                  {t(lang, 'repaymentAmount')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  autoFocus
                  value={repayAmt}
                  onChange={(e) => setRepayAmt(e.target.value)}
                  className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-lg font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#475569]">
                  {t(lang, 'reasonNote')}
                </label>
                <input
                  type="text"
                  value={repayNote}
                  onChange={(e) => setRepayNote(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="h-12 w-full rounded-xl bg-[#1d4ed8] text-sm font-bold text-white hover:bg-[#2563eb]"
              >
                {t(lang, 'saveRepayment')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Customer Ledger Modal */}
      {ledgerCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#f8f9fb] px-4 py-3">
              <div>
                <h3 className="font-heading text-base font-bold">{ledgerCustomer.name}</h3>
                <p className="font-mono-num text-xs font-bold text-[#c2410c]">
                  {t(lang, 'balance')}: {formatCurrency(ledgerCustomer.khataBalance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLedgerCustomer(null)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="divide-y divide-[#f1f5f9] overflow-y-auto p-4">
              {customerLedger.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#64748b]">
                  No transactions yet.
                </p>
              ) : (
                customerLedger.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-[#0f172a]">{tx.note}</p>
                      <p className="text-xs text-[#64748b]">
                        {new Date(tx.date).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                    <span
                      className={`font-mono-num text-sm font-bold ${
                        tx.type === 'credit' ? 'text-[#c2410c]' : 'text-[#1d4ed8]'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
