import { useEffect, useState } from 'react';
import { PackagePlus, X } from 'lucide-react';
import type { Language, Product, ProductUnit } from '../types';
import { t } from '../i18n/translations';

interface QuickAddProductModalProps {
  isOpen: boolean;
  initialBarcode?: string;
  editingProduct?: Product | null;
  lang: Language;
  submitLabel?: string;
  onClose: () => void;
  onSave: (product: Omit<Product, 'id'>, existingId?: number) => Promise<void>;
}

const UNITS: ProductUnit[] = ['pcs', 'pack', 'kg', 'g', 'ltr', 'ml', 'box'];
const GST_SLABS = [0, 5, 12, 18, 28];

export function QuickAddProductModal({
  isOpen,
  initialBarcode = '',
  editingProduct,
  lang,
  submitLabel,
  onClose,
  onSave,
}: QuickAddProductModalProps) {
  const [barcode, setBarcode] = useState(initialBarcode);
  const [name, setName] = useState('');
  const [nameMl, setNameMl] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [stockQty, setStockQty] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [gstRate, setGstRate] = useState(0);
  const [hsnCode, setHsnCode] = useState('');
  const [unit, setUnit] = useState<ProductUnit>('pcs');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProduct) {
      setBarcode(editingProduct.barcode);
      setName(editingProduct.name);
      setNameMl(editingProduct.nameMl || '');
      setSellingPrice(String(editingProduct.sellingPrice));
      setMrp(String(editingProduct.mrp));
      setPurchasePrice(String(editingProduct.purchasePrice));
      setStockQty(String(editingProduct.stockQty));
      setLowStockThreshold(String(editingProduct.lowStockThreshold));
      setGstRate(editingProduct.gstRate);
      setHsnCode(editingProduct.hsnCode || '');
      setUnit(editingProduct.unit);
    } else {
      setBarcode(initialBarcode || String(Date.now()).slice(-10));
      setName('');
      setNameMl('');
      setSellingPrice('');
      setMrp('');
      setPurchasePrice('');
      setStockQty('10');
      setLowStockThreshold('5');
      setGstRate(0);
      setHsnCode('');
      setUnit('pcs');
    }
  }, [isOpen, initialBarcode, editingProduct]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sellingPrice) return;
    setSaving(true);
    try {
      const sp = Number(sellingPrice) || 0;
      const mrpVal = Number(mrp) || sp;
      const ppVal = Number(purchasePrice) || Number((sp * 0.85).toFixed(2));
      await onSave(
        {
          barcode: barcode.trim() || String(Date.now()),
          name: name.trim(),
          nameMl: nameMl.trim() || undefined,
          sellingPrice: sp,
          mrp: mrpVal,
          purchasePrice: ppVal,
          stockQty: Number(stockQty) || 0,
          lowStockThreshold: Number(lowStockThreshold) || 5,
          gstRate,
          hsnCode: hsnCode.trim() || undefined,
          unit,
          updatedAt: new Date().toISOString(),
        },
        editingProduct?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#e2e8f0] bg-white shadow-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e2e8f0] bg-[#f8f9fb] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#dbeafe] text-[#1d4ed8]">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-bold text-[#0f172a]">
                {editingProduct ? editingProduct.name : t(lang, 'quickAddTitle')}
              </h3>
              <p className="text-xs text-[#64748b]">{t(lang, 'quickAddSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] hover:bg-[#f1f5f9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'itemName')} *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Parle-G 100g / Sugar 1kg"
                className="h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm font-medium focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'sellingPrice')} *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="0.00"
                className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-base font-bold focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'mrp')}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                placeholder={sellingPrice || '0.00'}
                className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'purchasePrice')}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="Cost price"
                className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'stockQty')}
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="font-mono-num h-12 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm font-semibold focus:border-[#1d4ed8] focus:outline-none"
                />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as ProductUnit)}
                  className="h-12 rounded-xl border border-[#cbd5e1] bg-[#f8f9fb] px-2 text-sm font-medium"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'barcode')}
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] bg-[#f8f9fb] px-3 text-xs focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'lowStockAlert')}
              </label>
              <input
                type="number"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'gstRate')}
              </label>
              <select
                value={gstRate}
                onChange={(e) => setGstRate(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-sm font-medium"
              >
                {GST_SLABS.map((slab) => (
                  <option key={slab} value={slab}>
                    {slab}% GST
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'hsnCode')}
              </label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="e.g. 1905"
                className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'itemNameMl')}
              </label>
              <input
                type="text"
                value={nameMl}
                onChange={(e) => setNameMl(e.target.value)}
                placeholder="ഉദാ: പാർലെ-ജി ബിസ്കറ്റ്"
                className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-12 flex-1 rounded-xl border border-[#cbd5e1] bg-white text-sm font-semibold text-[#475569] hover:bg-[#f1f5f9]"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-12 flex-[2] rounded-xl bg-[#1d4ed8] text-sm font-bold text-white shadow-sm hover:bg-[#2563eb] disabled:opacity-50"
            >
              {saving ? '...' : submitLabel || t(lang, 'saveAndAdd')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
