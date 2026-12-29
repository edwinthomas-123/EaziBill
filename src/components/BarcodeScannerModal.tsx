import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Keyboard, X } from 'lucide-react';
import { playScanBeep } from '../utils/billing';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
  title?: string;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  title = 'Scan Product Barcode',
}: BarcodeScannerModalProps) {
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    handledRef.current = false;
    setError(null);

    const regionId = 'eazibill-camera-reader';
    let mounted = true;

    const startScanner = async () => {
      try {
        const html5Qr = new Html5Qrcode(regionId);
        scannerRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: { width: 250, height: 150 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (!mounted || handledRef.current) return;
            handledRef.current = true;
            playScanBeep();
            onScan(decodedText.trim());
            onClose();
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Camera permission denied or unavailable. Enter barcode manually below.'
          );
        }
      }
    };

    const timer = setTimeout(startScanner, 120);

    return () => {
      mounted = false;
      clearTimeout(timer);
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .then(() => instance.clear())
          .catch(() => {});
      }
    };
  }, [isOpen, onClose, onScan]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    playScanBeep();
    onScan(trimmed);
    setManualCode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#f8f9fb] px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-[#1d4ed8]" />
            <h3 className="font-heading text-base font-bold text-[#0f172a]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] hover:bg-[#f1f5f9]"
            aria-label="Close scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4">
          <div className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-slate-950">
            <div id="eazibill-camera-reader" className="min-h-[220px] w-full" />
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-[#fecaca] bg-[#fee2e2] px-3 py-2 text-xs font-medium text-[#dc2626]">
              {error}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="mt-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <Keyboard className="h-4 w-4" />
              Or type / paste barcode number
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="e.g. 8901063010017"
                className="font-mono-num h-12 flex-1 rounded-xl border border-[#cbd5e1] px-3 text-sm focus:border-[#1d4ed8] focus:outline-none"
              />
              <button
                type="submit"
                className="h-12 rounded-xl bg-[#1d4ed8] px-4 text-sm font-semibold text-white hover:bg-[#2563eb]"
              >
                Use
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
