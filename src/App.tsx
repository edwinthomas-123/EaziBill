import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SETTINGS, initializeDatabase } from './db/database';
import type { Bill, Language } from './types';
import { Layout, type AppTab } from './components/Layout';
import { ReceiptPrint } from './components/ReceiptPrint';
import { BillingPage } from './pages/BillingPage';
import { StockPage } from './pages/StockPage';
import { KhataPage } from './pages/KhataPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('bill');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [billToPrint, setBillToPrint] = useState<Bill | null>(null);

  useEffect(() => {
    initializeDatabase().then(() => setReady(true));

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const settings =
    useLiveQuery(() => db.settings.get('default'), []) ?? DEFAULT_SETTINGS;

  const lowStockCount =
    useLiveQuery(
      () =>
        db.products
          .filter((p) => p.stockQty <= p.lowStockThreshold)
          .count(),
      []
    ) ?? 0;

  const lang: Language = settings.language || 'en';

  const handleToggleLang = async () => {
    const nextLang: Language = lang === 'en' ? 'ml' : 'en';
    await db.settings.update('default', { language: nextLang });
  };

  const handlePrintBill = (bill: Bill) => {
    setBillToPrint(bill);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9fb]">
        <div className="text-center">
          <div className="font-heading text-2xl font-extrabold text-[#1d4ed8]">
            EaziBill
          </div>
          <p className="mt-1 text-xs font-semibold text-[#64748b]">
            by EaziBusiness
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Layout
        activeTab={activeTab}
        onTabChange={setActiveTab}
        lang={lang}
        onToggleLang={() => void handleToggleLang()}
        isOnline={isOnline}
        lowStockCount={lowStockCount}
        shopName={settings.shopName}
      >
        {activeTab === 'bill' && (
          <BillingPage
            lang={lang}
            settings={settings}
            onPrintBill={handlePrintBill}
          />
        )}
        {activeTab === 'stock' && <StockPage lang={lang} />}
        {activeTab === 'khata' && (
          <KhataPage lang={lang} settings={settings} />
        )}
        {activeTab === 'reports' && (
          <ReportsPage
            lang={lang}
            settings={settings}
            onPrintBill={handlePrintBill}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsPage lang={lang} settings={settings} />
        )}
      </Layout>

      <ReceiptPrint bill={billToPrint} settings={settings} />
    </>
  );
}

export default App;
