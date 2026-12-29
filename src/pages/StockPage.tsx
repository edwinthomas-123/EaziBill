import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Camera,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { adjustStock, db } from '../db/database';
import type { Language, Product } from '../types';
import { t } from '../i18n/translations';
import { formatCurrency } from '../utils/billing';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { QuickAddProductModal } from '../components/QuickAddProductModal';

interface StockPageProps {
  lang: Language;
}

export function StockPage({ lang }: StockPageProps) {
  const products = useLiveQuery(() => db.products.orderBy('name').toArray(), []) ?? [];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | 'out'>('all');

  const [scannerOpen, setScannerOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addBarcode, setAddBarcode] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<{
    product: Product;
    mode: 'purchase' | 'damage';
  } | null>(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    for (const p of products) {
      if (p.stockQty <= 0) out++;
      else if (p.stockQty <= p.lowStockThreshold) low++;
    }
    return { all: products.length, low, out };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'out' && p.stockQty > 0) return false;
      if (filter === 'low' && (p.stockQty <= 0 || p.stockQty > p.lowStockThreshold))
        return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nameMl && p.nameMl.toLowerCase().includes(q)) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, search, filter]);

  const handleScanForStock = async (barcode: string) => {
    const found = await db.products.where('barcode').equals(barcode.trim()).first();
    if (found) {
      setAdjustTarget({ product: found, mode: 'purchase' });
      setAdjustQty('10');
      setAdjustNote('Purchase restock');
    } else {
      setEditingProduct(null);
      setAddBarcode(barcode.trim());
      setAddModalOpen(true);
    }
  };

  const handleSaveProduct = async (
    productData: Omit<Product, 'id'>,
    existingId?: number
  ) => {
    if (existingId) {
      await db.products.update(existingId, productData);
    } else {
      await db.products.add(productData);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget?.product.id) return;
    const qty = Number(adjustQty);
    if (!qty || qty <= 0) return;

    const delta = adjustTarget.mode === 'purchase' ? qty : -qty;
    await adjustStock(
      adjustTarget.product.id,
      delta,
      adjustTarget.mode === 'purchase' ? 'purchase' : 'damage',
      adjustNote.trim() ||
        (adjustTarget.mode === 'purchase' ? 'Stock purchase' : 'Damage / Expiry')
    );
    setAdjustTarget(null);
    setAdjustQty('');
    setAdjustNote('');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-heading text-xl font-extrabold text-[#0f172a]">
          {t(lang, 'stockTitle')}
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#dbeafe] px-4 text-sm font-bold text-[#1d4ed8] hover:bg-blue-200 sm:flex-none"
          >
            <Camera className="h-4 w-4" />
            <span>{t(lang, 'addStockScan')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setAddBarcode('');
              setAddModalOpen(true);
            }}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 text-sm font-bold text-white hover:bg-[#2563eb] sm:flex-none"
          >
            <PackagePlus className="h-4 w-4" />
            <span>{t(lang, 'addNewProduct')}</span>
          </button>
        </div>
      </div>

      {/* Filters + Search */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="flex gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`h-10 shrink-0 rounded-xl px-3.5 text-xs font-bold ${
              filter === 'all'
                ? 'bg-[#1e293b] text-white'
                : 'border border-[#e2e8f0] bg-white text-[#475569]'
            }`}
          >
            {t(lang, 'allItems')} ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setFilter('low')}
            className={`h-10 shrink-0 rounded-xl px-3.5 text-xs font-bold ${
              filter === 'low'
                ? 'bg-[#c2410c] text-white'
                : 'bg-[#fff7ed] text-[#c2410c]'
            }`}
          >
            {t(lang, 'lowStockOnly')} ({counts.low})
          </button>
          <button
            type="button"
            onClick={() => setFilter('out')}
            className={`h-10 shrink-0 rounded-xl px-3.5 text-xs font-bold ${
              filter === 'out'
                ? 'bg-[#dc2626] text-white'
                : 'bg-[#fee2e2] text-[#dc2626]'
            }`}
          >
            {t(lang, 'outOfStock')} ({counts.out})
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'searchPlaceholder')}
            className="h-10 w-full rounded-xl border border-[#cbd5e1] bg-white pl-9 pr-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
          />
        </div>
      </div>

      {/* Clean Stock List */}
      <div className="divide-y divide-[#e2e8f0] overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white">
        {filtered.map((product) => {
          const isOut = product.stockQty <= 0;
          const isLow = !isOut && product.stockQty <= product.lowStockThreshold;
          return (
            <div
              key={product.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="truncate font-heading text-sm font-bold text-[#0f172a]">
                    {lang === 'ml' && product.nameMl ? product.nameMl : product.name}
                  </h3>
                  <span
                    className={`font-mono-num shrink-0 rounded-md px-2 py-0.5 text-xs font-bold ${
                      isOut
                        ? 'bg-[#fee2e2] text-[#dc2626]'
                        : isLow
                        ? 'bg-[#fff7ed] text-[#c2410c]'
                        : 'bg-[#f1f5f9] text-[#475569]'
                    }`}
                  >
                    {product.stockQty} {product.unit}
                  </span>
                </div>
                <p className="font-mono-num mt-0.5 text-xs text-[#64748b]">
                  {formatCurrency(product.sellingPrice)} • Cost{' '}
                  {formatCurrency(product.purchasePrice)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAdjustTarget({ product, mode: 'purchase' });
                    setAdjustQty('10');
                    setAdjustNote('Purchase restock');
                  }}
                  className="flex h-9 items-center gap-1 rounded-xl bg-[#dbeafe] px-3 text-xs font-bold text-[#1d4ed8] hover:bg-blue-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t(lang, 'addStock')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdjustTarget({ product, mode: 'damage' });
                    setAdjustQty('1');
                    setAdjustNote('Damaged / Expired');
                  }}
                  className="flex h-9 items-center gap-1 rounded-xl bg-[#fff7ed] px-3 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t(lang, 'damageExpiry')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(product);
                    setAddModalOpen(true);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9]"
                  aria-label="Edit"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(code) => void handleScanForStock(code)}
        title={t(lang, 'addStockScan')}
      />

      <QuickAddProductModal
        isOpen={addModalOpen}
        initialBarcode={addBarcode}
        editingProduct={editingProduct}
        lang={lang}
        submitLabel={t(lang, 'saveItem')}
        onClose={() => setAddModalOpen(false)}
        onSave={handleSaveProduct}
      />

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-[#0f172a]">
                {adjustTarget.mode === 'purchase'
                  ? t(lang, 'addStock')
                  : t(lang, 'damageExpiry')}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-3 text-xs font-semibold text-[#475569]">
              {adjustTarget.product.name} ({adjustTarget.product.stockQty}{' '}
              {adjustTarget.product.unit})
            </p>
            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#475569]">
                  {adjustTarget.mode === 'purchase'
                    ? t(lang, 'qtyToAdd')
                    : t(lang, 'qtyToDeduct')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  autoFocus
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-base font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#475569]">
                  {t(lang, 'reasonNote')}
                </label>
                <input
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className={`h-12 w-full rounded-xl text-sm font-bold text-white ${
                  adjustTarget.mode === 'purchase'
                    ? 'bg-[#1d4ed8] hover:bg-[#2563eb]'
                    : 'bg-[#c2410c] hover:bg-orange-700'
                }`}
              >
                {t(lang, 'saveItem')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
