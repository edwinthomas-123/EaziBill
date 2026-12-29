import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  Wallet,
  BookOpen,
  QrCode,
  X,
} from 'lucide-react';
import { db, completeBillTransaction } from '../db/database';
import type {
  Bill,
  CartItem,
  Customer,
  Language,
  PaymentMode,
  Product,
  ShopSettings,
} from '../types';
import { t } from '../i18n/translations';
import {
  buildUpiUri,
  calculateBillItems,
  formatCurrency,
  playScanBeep,
} from '../utils/billing';
import { openWhatsAppBill } from '../utils/whatsapp';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { QuickAddProductModal } from '../components/QuickAddProductModal';

interface BillingPageProps {
  lang: Language;
  settings: ShopSettings;
  onPrintBill: (bill: Bill) => void;
}

export function BillingPage({ lang, settings, onPrintBill }: BillingPageProps) {
  const products = useLiveQuery(() => db.products.orderBy('name').toArray(), []) ?? [];
  const customers = useLiveQuery(() => db.customers.orderBy('name').toArray(), []) ?? [];

  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | ''>('');

  const [scannerOpen, setScannerOpen] = useState(false);
  const [quickAddBarcode, setQuickAddBarcode] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [savedBill, setSavedBill] = useState<Bill | null>(null);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [splitCash, setSplitCash] = useState('');
  const [splitUpi, setSplitUpi] = useState('');
  const [savingBill, setSavingBill] = useState(false);

  const addProductToCart = useCallback((product: Product) => {
    if (!product.id) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        return prev.map((c) =>
          c.productId === product.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        {
          productId: product.id!,
          barcode: product.barcode,
          name: product.name,
          nameMl: product.nameMl,
          qty: 1,
          sellingPrice: product.sellingPrice,
          mrp: product.mrp,
          purchasePrice: product.purchasePrice,
          gstRate: product.gstRate,
          hsnCode: product.hsnCode,
          unit: product.unit,
        },
      ];
    });
  }, []);

  const handleBarcodeLookup = useCallback(
    async (code: string) => {
      const clean = code.trim();
      if (!clean) return;
      const found = await db.products.where('barcode').equals(clean).first();
      if (found) {
        playScanBeep();
        addProductToCart(found);
      } else {
        setQuickAddBarcode(clean);
      }
    },
    [addProductToCart]
  );

  const scanBufferRef = useRef('');
  const lastKeyTimeRef = useRef(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isInput || scannerOpen || quickAddBarcode !== null || checkoutOpen) return;

      const now = Date.now();
      if (now - lastKeyTimeRef.current > 80) {
        scanBufferRef.current = '';
      }
      lastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        if (scanBufferRef.current.length >= 4) {
          e.preventDefault();
          const code = scanBufferRef.current;
          scanBufferRef.current = '';
          void handleBarcodeLookup(code);
        } else {
          scanBufferRef.current = '';
        }
      } else if (e.key.length === 1) {
        scanBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBarcodeLookup, scannerOpen, quickAddBarcode, checkoutOpen]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products.slice(0, 24);
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.nameMl && p.nameMl.toLowerCase().includes(q)) ||
        p.barcode.toLowerCase().includes(q)
    );
  }, [products, search]);

  const billCalc = useMemo(
    () =>
      calculateBillItems(
        cart,
        discountType,
        Number(discountValue) || 0,
        settings.gstEnabled
      ),
    [cart, discountType, discountValue, settings.gstEnabled]
  );

  const selectedCustomer: Customer | undefined = useMemo(
    () => customers.find((c) => c.id === Number(selectedCustomerId)),
    [customers, selectedCustomerId]
  );

  const updateQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.productId === productId
            ? { ...c, qty: Number((c.qty + delta).toFixed(2)) }
            : c
        )
        .filter((c) => c.qty > 0)
    );
  };

  const handleQuickAddSave = async (productData: Omit<Product, 'id'>) => {
    const id = Number(await db.products.add(productData));
    addProductToCart({ ...productData, id });
  };

  const handleAddQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    const id = Number(
      await db.customers.add({
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
        khataBalance: 0,
        updatedAt: new Date().toISOString(),
      })
    );
    setSelectedCustomerId(id);
    setNewCustName('');
    setNewCustPhone('');
    setNewCustomerOpen(false);
  };

  const openCheckout = () => {
    if (cart.length === 0) return;
    setPaymentMode('cash');
    setSplitCash(String(billCalc.total));
    setSplitUpi('0');
    setCheckoutOpen(true);
  };

  const splitCashNum = Number(splitCash) || 0;
  const splitUpiNum = Number(splitUpi) || 0;
  const splitKhataNum = Math.max(
    0,
    Number((billCalc.total - splitCashNum - splitUpiNum).toFixed(2))
  );

  const handleConfirmSale = async () => {
    if (cart.length === 0) return;
    const needsCustomer =
      paymentMode === 'khata' || (paymentMode === 'split' && splitKhataNum > 0);
    if (needsCustomer && !selectedCustomer) {
      alert(t(lang, 'selectCustomerForKhata'));
      return;
    }

    setSavingBill(true);
    try {
      let cashAmount = 0;
      let upiAmount = 0;
      let khataAmount = 0;

      if (paymentMode === 'cash') cashAmount = billCalc.total;
      else if (paymentMode === 'upi') upiAmount = billCalc.total;
      else if (paymentMode === 'khata') khataAmount = billCalc.total;
      else {
        cashAmount = splitCashNum;
        upiAmount = splitUpiNum;
        khataAmount = splitKhataNum;
      }

      const bill = await completeBillTransaction({
        date: new Date().toISOString(),
        items: billCalc.items,
        subtotal: billCalc.subtotal,
        discountType,
        discountValue: Number(discountValue) || 0,
        discountAmount: billCalc.discountAmount,
        cgstTotal: billCalc.cgstTotal,
        sgstTotal: billCalc.sgstTotal,
        igstTotal: billCalc.igstTotal,
        total: billCalc.total,
        paymentMode,
        cashAmount,
        upiAmount,
        khataAmount,
        customerId: selectedCustomer?.id,
        customerName: selectedCustomer?.name,
        customerPhone: selectedCustomer?.phone,
        synced: false,
      });

      setCheckoutOpen(false);
      setSavedBill(bill);
      setCart([]);
      setDiscountValue('');
      setSelectedCustomerId('');
    } finally {
      setSavingBill(false);
    }
  };

  const upiUri = useMemo(() => {
    if (!settings.upiId.trim()) return '';
    return buildUpiUri({
      upiId: settings.upiId,
      upiName: settings.upiName || settings.shopName,
      amount: paymentMode === 'split' ? splitUpiNum : billCalc.total,
      note: `Bill at ${settings.shopName}`,
    });
  }, [settings, paymentMode, splitUpiNum, billCalc.total]);

  const totalItems = cart.reduce((s, c) => s + c.qty, 0);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Search, Scan & Items */}
      <div className="space-y-4 lg:col-span-7">
        {/* Search + Scan */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  const exact = products.find((p) => p.barcode === search.trim());
                  if (exact) {
                    e.preventDefault();
                    playScanBeep();
                    addProductToCart(exact);
                    setSearch('');
                  } else if (/^\d{4,}$/.test(search.trim())) {
                    e.preventDefault();
                    void handleBarcodeLookup(search.trim());
                    setSearch('');
                  }
                }
              }}
              placeholder={t(lang, 'searchPlaceholder')}
              className="h-12 w-full rounded-xl border border-[#cbd5e1] bg-white pl-10 pr-4 text-sm focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="flex h-12 items-center gap-2 rounded-xl bg-[#1d4ed8] px-4 text-sm font-bold text-white hover:bg-[#2563eb] active:scale-[0.98]"
          >
            <Camera className="h-5 w-5" />
            <span className="hidden sm:inline">{t(lang, 'scanBarcode')}</span>
          </button>
        </div>

        {/* Minimal Item Grid */}
        <div>
          <div className="mb-2.5 flex items-center justify-between px-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
              {t(lang, 'quickItems')}
            </span>
            <button
              type="button"
              onClick={() => setQuickAddBarcode('')}
              className="text-xs font-bold text-[#1d4ed8] hover:underline"
            >
              {t(lang, 'addNewProduct')}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {filteredProducts.map((product) => {
              const isOut = product.stockQty <= 0;
              const isLow =
                !isOut && product.stockQty <= product.lowStockThreshold;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addProductToCart(product)}
                  className="flex min-h-[86px] flex-col justify-between rounded-xl border border-[#e2e8f0] bg-white p-3.5 text-left transition-colors hover:border-[#1d4ed8] active:bg-[#f8f9fb]"
                >
                  <div className="line-clamp-2 text-sm font-semibold leading-snug text-[#0f172a]">
                    {lang === 'ml' && product.nameMl ? product.nameMl : product.name}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-1">
                    <span className="font-mono-num text-base font-bold text-[#1d4ed8]">
                      {formatCurrency(product.sellingPrice)}
                    </span>
                    <span
                      className={`font-mono-num rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                        isOut
                          ? 'bg-[#fee2e2] text-[#dc2626]'
                          : isLow
                          ? 'bg-[#fff7ed] text-[#c2410c]'
                          : 'text-[#64748b]'
                      }`}
                    >
                      {product.stockQty} {product.unit}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Clean Bill Panel */}
      <div className="lg:col-span-5">
        <div className="sticky top-20 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white">
          {/* Cart Header */}
          <div className="flex items-center justify-between border-b border-[#e2e8f0] px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-base font-bold text-[#0f172a]">
                {t(lang, 'cart')}
              </h2>
              {totalItems > 0 && (
                <span className="font-mono-num rounded-md bg-[#dbeafe] px-2 py-0.5 text-xs font-bold text-[#1d4ed8]">
                  {totalItems}
                </span>
              )}
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-[#64748b] hover:text-[#dc2626]"
              >
                {t(lang, 'clearCart')}
              </button>
            )}
          </div>

          {/* Cart Items */}
          <div className="max-h-[320px] divide-y divide-[#f1f5f9] overflow-y-auto px-4">
            {cart.length === 0 ? (
              <div className="py-14 text-center">
                <p className="font-heading text-sm font-bold text-[#475569]">
                  {t(lang, 'emptyCartTitle')}
                </p>
                <p className="mx-auto mt-1 max-w-[240px] text-xs text-[#64748b]">
                  {t(lang, 'emptyCartSubtitle')}
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.productId} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-[#0f172a]">
                      {lang === 'ml' && item.nameMl ? item.nameMl : item.name}
                    </div>
                    <div className="font-mono-num text-xs text-[#64748b]">
                      {formatCurrency(item.sellingPrice)}
                    </div>
                  </div>

                  {/* Unified Qty Pill */}
                  <div className="flex items-center rounded-xl border border-[#e2e8f0] bg-[#f8f9fb]">
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, -1)}
                      className="flex h-9 w-9 items-center justify-center text-[#475569] hover:text-[#0f172a]"
                      aria-label="Decrease"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-num min-w-[26px] text-center text-sm font-bold text-[#0f172a]">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, 1)}
                      className="flex h-9 w-9 items-center justify-center text-[#475569] hover:text-[#0f172a]"
                      aria-label="Increase"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono-num min-w-[56px] text-right text-sm font-bold text-[#0f172a]">
                      {formatCurrency(item.sellingPrice * item.qty)}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, -item.qty)}
                      className="p-1 text-[#94a3b8] hover:text-[#dc2626]"
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Customer, Discount & Pay CTA */}
          <div className="space-y-3 border-t border-[#e2e8f0] bg-[#f8f9fb] p-4">
            <div className="flex items-center gap-2">
              <select
                value={selectedCustomerId}
                onChange={(e) =>
                  setSelectedCustomerId(e.target.value ? Number(e.target.value) : '')
                }
                className="h-10 flex-1 rounded-xl border border-[#cbd5e1] bg-white px-2.5 text-xs font-medium text-[#0f172a]"
              >
                <option value="">{t(lang, 'walkInCustomer')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.khataBalance > 0 ? `(₹${c.khataBalance})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setNewCustomerOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#cbd5e1] bg-white text-[#1d4ed8] hover:bg-[#dbeafe]"
                title={t(lang, 'addCustomer')}
              >
                <UserPlus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-[#475569]">
              <span>{t(lang, 'discount')}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setDiscountType((prev) => (prev === 'flat' ? 'percent' : 'flat'))
                  }
                  className="font-mono-num h-8 rounded-lg border border-[#cbd5e1] bg-white px-2.5 text-xs font-bold text-[#1d4ed8]"
                >
                  {discountType === 'flat' ? '₹' : '%'}
                </button>
                <input
                  type="number"
                  min="0"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className="font-mono-num h-8 w-20 rounded-lg border border-[#cbd5e1] bg-white px-2 text-right text-xs font-semibold"
                />
              </div>
            </div>

            {settings.gstEnabled && (billCalc.cgstTotal > 0 || billCalc.sgstTotal > 0) && (
              <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                <span>{t(lang, 'gstTax')}</span>
                <span className="font-mono-num">
                  CGST ₹{billCalc.cgstTotal.toFixed(2)} + SGST ₹{billCalc.sgstTotal.toFixed(2)}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={openCheckout}
              className="flex h-14 w-full items-center justify-between rounded-xl bg-[#1d4ed8] px-5 text-base font-bold text-white transition-colors hover:bg-[#2563eb] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>{t(lang, 'checkoutBtn')}</span>
              <span className="font-mono-num text-xl font-extrabold">
                {formatCurrency(billCalc.total)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Camera Barcode Scanner */}
      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(code) => void handleBarcodeLookup(code)}
        title={t(lang, 'scanBarcode')}
      />

      {/* 2-Second Quick Add Modal */}
      <QuickAddProductModal
        isOpen={quickAddBarcode !== null}
        initialBarcode={quickAddBarcode || ''}
        lang={lang}
        onClose={() => setQuickAddBarcode(null)}
        onSave={handleQuickAddSave}
      />

      {/* Add Customer Modal */}
      {newCustomerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold">{t(lang, 'addCustomer')}</h3>
              <button
                type="button"
                onClick={() => setNewCustomerOpen(false)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddQuickCustomer} className="space-y-3">
              <input
                type="text"
                required
                autoFocus
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder={t(lang, 'customerName')}
                className="h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
              />
              <input
                type="tel"
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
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

      {/* 10-Second Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#64748b]">
                  {t(lang, 'checkoutTitle')}
                </p>
                <p className="font-mono-num text-3xl font-extrabold text-[#1d4ed8]">
                  {formatCurrency(billCalc.total)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] hover:bg-[#f1f5f9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'cash', label: t(lang, 'cash'), icon: Wallet },
                  { id: 'upi', label: t(lang, 'upi'), icon: QrCode },
                  { id: 'split', label: t(lang, 'split'), icon: CreditCard },
                  { id: 'khata', label: t(lang, 'khata'), icon: BookOpen },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = paymentMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMode(m.id)}
                    className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-colors ${
                      active
                        ? 'border-[#1d4ed8] bg-[#dbeafe] text-[#1d4ed8]'
                        : 'border-[#e2e8f0] bg-[#f8f9fb] text-[#475569] hover:bg-[#f1f5f9]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {(paymentMode === 'upi' || (paymentMode === 'split' && splitUpiNum > 0)) && (
              <div className="mt-4 flex flex-col items-center rounded-xl border border-[#e2e8f0] bg-[#f8f9fb] p-4">
                {upiUri ? (
                  <>
                    <div className="rounded-xl bg-white p-2.5">
                      <QRCodeSVG value={upiUri} size={156} />
                    </div>
                    <p className="mt-2 font-mono-num text-xs font-bold text-[#0f172a]">
                      {settings.upiId}
                    </p>
                    <p className="text-[11px] text-[#64748b]">{t(lang, 'scanUpiHint')}</p>
                  </>
                ) : (
                  <p className="text-center text-xs font-semibold text-[#c2410c]">
                    {t(lang, 'configureUpiHint')}
                  </p>
                )}
              </div>
            )}

            {paymentMode === 'split' && (
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                    {t(lang, 'cashReceived')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-2.5 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                    {t(lang, 'upiReceived')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={splitUpi}
                    onChange={(e) => setSplitUpi(e.target.value)}
                    className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-2.5 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                    {t(lang, 'khataCreditAmt')}
                  </label>
                  <div className="font-mono-num flex h-11 items-center rounded-xl border border-[#e2e8f0] bg-[#f1f5f9] px-2.5 text-sm font-bold text-[#c2410c]">
                    ₹{splitKhataNum}
                  </div>
                </div>
              </div>
            )}

            {(paymentMode === 'khata' || (paymentMode === 'split' && splitKhataNum > 0)) && (
              <div className="mt-4 rounded-xl bg-[#fff7ed] p-3">
                <label className="mb-1.5 block text-xs font-bold text-[#c2410c]">
                  {t(lang, 'selectCustomerForKhata')}
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedCustomerId}
                    onChange={(e) =>
                      setSelectedCustomerId(e.target.value ? Number(e.target.value) : '')
                    }
                    className="h-11 flex-1 rounded-xl border border-[#cbd5e1] bg-white px-2.5 text-sm font-semibold"
                  >
                    <option value="">-- Select Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (₹{c.khataBalance})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setNewCustomerOpen(true)}
                    className="h-11 rounded-xl border border-[#cbd5e1] bg-white px-3 text-xs font-bold text-[#1d4ed8]"
                  >
                    + New
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={savingBill}
              onClick={handleConfirmSale}
              className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] text-base font-bold text-white hover:bg-[#2563eb] disabled:opacity-50"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>{t(lang, 'confirmSale')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Post-Bill Success Modal */}
      {savedBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#dbeafe] text-[#1d4ed8]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="font-heading text-lg font-extrabold text-[#0f172a]">
              {t(lang, 'billSaved')}
            </h3>
            <p className="font-mono-num mt-1 text-xs text-[#64748b]">
              {savedBill.invoiceNumber}
            </p>
            <p className="font-mono-num mt-2 text-3xl font-extrabold text-[#1d4ed8]">
              {formatCurrency(savedBill.total)}
            </p>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => onPrintBill(savedBill)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#cbd5e1] bg-white text-sm font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
              >
                <Printer className="h-4.5 w-4.5 text-[#1d4ed8]" />
                <span>{t(lang, 'printReceipt')}</span>
              </button>

              <button
                type="button"
                onClick={() => openWhatsAppBill(savedBill, settings, lang)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4.5 w-4.5" />
                <span>{t(lang, 'whatsappBill')}</span>
              </button>

              <button
                type="button"
                onClick={() => setSavedBill(null)}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#1d4ed8] text-sm font-bold text-white hover:bg-[#2563eb]"
              >
                {t(lang, 'newBill')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
