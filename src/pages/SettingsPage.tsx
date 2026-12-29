import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Lock,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { db } from '../db/database';
import type { Language, PrintFormat, ShopSettings } from '../types';
import { t } from '../i18n/translations';
import {
  decryptBackup,
  encryptBackup,
  exportPlainBackup,
  restoreFromBackupJson,
} from '../utils/backup';
import { downloadTextFile } from '../utils/gstExport';

interface SettingsPageProps {
  lang: Language;
  settings: ShopSettings;
}

export function SettingsPage({ lang, settings }: SettingsPageProps) {
  const [form, setForm] = useState<ShopSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.settings.put({ ...form, id: 'default' });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handlePlainBackup = async () => {
    const json = await exportPlainBackup();
    const stamp = new Date().toISOString().split('T')[0];
    downloadTextFile(`EaziBill-Backup-${stamp}.json`, json, 'application/json');
    setBackupMsg('JSON backup downloaded.');
  };

  const handleEncryptedBackup = async () => {
    if (!passphrase.trim()) {
      setBackupMsg('Enter a backup passphrase first.');
      return;
    }
    const json = await exportPlainBackup();
    const encrypted = await encryptBackup(json, passphrase.trim());
    const stamp = new Date().toISOString().split('T')[0];
    downloadTextFile(
      `EaziBill-Encrypted-${stamp}.ebak`,
      encrypted,
      'application/json'
    );
    setBackupMsg('Encrypted backup downloaded.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let rawJson = text;
      if (text.includes('"eazibillEncrypted":true')) {
        if (!passphrase.trim()) {
          setBackupMsg('Enter passphrase to decrypt this backup.');
          return;
        }
        rawJson = await decryptBackup(text, passphrase.trim());
      }
      await restoreFromBackupJson(rawJson);
      setBackupMsg('Backup restored successfully!');
    } catch (err) {
      setBackupMsg(
        err instanceof Error ? err.message : 'Failed to restore backup.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-heading text-xl font-extrabold text-[#0f172a]">
        {t(lang, 'shopSettings')}
      </h1>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#475569]">
              {t(lang, 'shopName')}
            </label>
            <input
              type="text"
              required
              value={form.shopName}
              onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#475569]">
              {t(lang, 'shopPhone')}
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#475569]">
              {t(lang, 'upiIdLabel')}
            </label>
            <input
              type="text"
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="yourshop@okaxis"
              className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#475569]">
              {t(lang, 'shopAddress')}
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#475569]">
              {t(lang, 'eaziQrLinkLabel')}
            </label>
            <input
              type="url"
              value={form.eaziQrReviewLink}
              onChange={(e) =>
                setForm({ ...form, eaziQrReviewLink: e.target.value })
              }
              placeholder="https://g.page/r/..."
              className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
            />
            <p className="mt-1 text-[11px] text-[#64748b]">
              {t(lang, 'eaziQrLinkHint')}
            </p>
          </div>
        </div>

        {/* GST & Print */}
        <div className="border-t border-[#f1f5f9] pt-4">
          <h2 className="font-heading mb-3 text-sm font-bold text-[#0f172a]">
            {t(lang, 'gstSettings')}
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <label className="flex items-center gap-2.5 sm:col-span-2">
              <input
                type="checkbox"
                checked={form.gstEnabled}
                onChange={(e) =>
                  setForm({ ...form, gstEnabled: e.target.checked })
                }
                className="h-5 w-5 rounded border-[#cbd5e1] text-[#1d4ed8]"
              />
              <span className="text-sm font-semibold text-[#0f172a]">
                {t(lang, 'enableGst')}
              </span>
            </label>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'gstinLabel')}
              </label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) =>
                  setForm({ ...form, gstin: e.target.value.toUpperCase() })
                }
                placeholder="32ABCDE1234F1Z5"
                className="font-mono-num h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#475569]">
                {t(lang, 'printFormatLabel')}
              </label>
              <select
                value={form.printFormat}
                onChange={(e) =>
                  setForm({
                    ...form,
                    printFormat: e.target.value as PrintFormat,
                  })
                }
                className="h-11 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 text-sm font-semibold"
              >
                <option value="58mm">58mm Thermal Roll (2 inch)</option>
                <option value="80mm">80mm Thermal Roll (3 inch)</option>
                <option value="a4">A4 / A5 Tax Invoice</option>
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] text-sm font-bold text-white hover:bg-[#2563eb]"
        >
          {saved ? <Check className="h-5 w-5" /> : <Save className="h-5 w-5" />}
          <span>{saved ? t(lang, 'savedSuccess') : t(lang, 'saveSettings')}</span>
        </button>
      </form>

      {/* Offline Backup & Restore */}
      <div className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#1d4ed8]" />
          <h2 className="font-heading text-base font-bold text-[#0f172a]">
            {t(lang, 'backupRestore')}
          </h2>
        </div>

        <input
          type="password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Passphrase for AES-GCM encrypted backup (optional)"
          className="h-11 w-full rounded-xl border border-[#cbd5e1] px-3 text-sm"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleEncryptedBackup}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1e293b] px-3 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Lock className="h-4 w-4" />
            <span>{t(lang, 'exportEncryptedBackup')}</span>
          </button>

          <button
            type="button"
            onClick={handlePlainBackup}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            <Download className="h-4 w-4" />
            <span>{t(lang, 'exportJsonBackup')}</span>
          </button>

          <label className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1d4ed8] bg-[#dbeafe] px-3 text-xs font-bold text-[#1d4ed8] hover:bg-blue-200">
            <Upload className="h-4 w-4" />
            <span>{t(lang, 'restoreBackup')}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.ebak"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
        </div>

        {backupMsg && (
          <p className="text-xs font-semibold text-[#1d4ed8]">{backupMsg}</p>
        )}
      </div>
    </div>
  );
}
