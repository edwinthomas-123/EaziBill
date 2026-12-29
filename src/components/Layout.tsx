import {
  BarChart3,
  BookOpen,
  Languages,
  Package,
  Receipt,
  Settings,
} from 'lucide-react';
import type { Language } from '../types';
import { t } from '../i18n/translations';

export type AppTab = 'bill' | 'stock' | 'khata' | 'reports' | 'settings';

interface LayoutProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  lang: Language;
  onToggleLang: () => void;
  isOnline: boolean;
  lowStockCount: number;
  shopName: string;
  children: React.ReactNode;
}

export function Layout({
  activeTab,
  onTabChange,
  lang,
  onToggleLang,
  isOnline,
  lowStockCount,
  shopName,
  children,
}: LayoutProps) {
  const navItems: { id: AppTab; label: string; icon: typeof Receipt; badge?: number }[] = [
    { id: 'bill', label: t(lang, 'navBill'), icon: Receipt },
    {
      id: 'stock',
      label: t(lang, 'navStock'),
      icon: Package,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    { id: 'khata', label: t(lang, 'navKhata'), icon: BookOpen },
    { id: 'reports', label: t(lang, 'navReports'), icon: BarChart3 },
  ];

  return (
    <div className="no-print flex min-h-screen flex-col bg-[#f8f9fb] text-[#0f172a]">
      {/* Minimal Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#e2e8f0] bg-white">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1d4ed8] text-white">
              <Receipt className="h-4.5 w-4.5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-heading text-base font-extrabold tracking-tight text-[#0f172a]">
                  EaziBill
                </span>
                <span className="rounded-md bg-[#dbeafe] px-1.5 py-0.5 text-[10px] font-bold text-[#1e40af]">
                  by EaziBusiness
                </span>
              </div>
              <p className="max-w-[150px] truncate text-[11px] text-[#64748b] sm:max-w-xs">
                {shopName}
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 rounded-xl bg-[#f1f5f9] p-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-white text-[#1d4ed8] shadow-2xs'
                      : 'text-[#475569] hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-bold text-[#c2410c]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                isOnline
                  ? 'bg-[#f1f5f9] text-[#475569]'
                  : 'bg-[#fff7ed] text-[#c2410c]'
              }`}
              title={isOnline ? t(lang, 'online') : t(lang, 'offlineReady')}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline ? 'bg-emerald-500' : 'bg-[#c2410c]'
                }`}
              />
              <span>{isOnline ? t(lang, 'online') : t(lang, 'offlineReady')}</span>
            </span>

            <button
              type="button"
              onClick={onToggleLang}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#1e293b] hover:bg-[#f1f5f9]"
              title="Switch English / മലയാളം"
            >
              <Languages className="h-3.5 w-3.5 text-[#1d4ed8]" />
              <span>{lang === 'en' ? 'മലയാളം' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('settings')}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                activeTab === 'settings'
                  ? 'border-[#1d4ed8] bg-[#dbeafe] text-[#1d4ed8]'
                  : 'border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f1f5f9]'
              }`}
              aria-label={t(lang, 'settings')}
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pb-24 pt-4 sm:px-6 md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#e2e8f0] bg-white md:hidden">
        <div className="grid grid-cols-4 px-2 py-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold transition-colors ${
                  active ? 'text-[#1d4ed8]' : 'text-[#64748b]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="absolute right-4 top-1 rounded-full bg-[#c2410c] px-1.5 text-[9px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
