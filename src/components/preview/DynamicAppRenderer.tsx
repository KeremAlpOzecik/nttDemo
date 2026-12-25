import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Info,
  LayoutDashboard,
  MapPin,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import type { AlertItem, AppBlueprint, AppPageSpec, ThemeTokens } from '../../types/studio';
import { AnimatedKpiCard } from './AnimatedKpiCard';
import { ChartWidget } from './ChartWidget';
import { DataTableWidget } from './DataTableWidget';

const PAGE_ICON_MAP: Record<AppPageSpec['icon'], React.FC<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  chart: BarChart3,
  inventory: Package,
  orders: ShoppingCart,
  customers: Users,
  alerts: Bell,
  settings: Settings,
  map: MapPin,
};

const RADIUS_CLASS: Record<ThemeTokens['borderRadius'], string> = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
};

function shortMobileLabel(label: string): string {
  const trimmed = label.trim();
  const lower = trimmed.toLocaleLowerCase('tr-TR');
  if (lower === 'genel bakış' || lower === 'filo özeti') return 'Özet';
  if (lower.startsWith('vade')) return 'Vade';
  if (lower.startsWith('stok')) return 'Stok';
  if (lower.startsWith('satış') || lower.startsWith('satis')) return 'Satış';
  if (lower.startsWith('yakıt') || lower.startsWith('yakit')) return 'Yakıt';
  if (lower.startsWith('bakım') || lower.startsWith('bakim')) return 'Bakım';
  if (trimmed.includes('&')) return trimmed.split('&')[0].trim();
  if (trimmed.length > 10) return trimmed.split(/\s+/)[0];
  return trimmed;
}

function getTransition(style: AppBlueprint['animationStyle']) {
  switch (style) {
    case 'snappy':
      return { duration: 0.14, ease: [0.2, 0.8, 0.2, 1] as const };
    case 'executive':
      return { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const };
    default:
      return { duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] as const };
  }
}

function getAlertStyle(severity: AlertItem['severity'], isDark: boolean) {
  switch (severity) {
    case 'critical':
      return {
        icon: AlertCircle,
        wrap: isDark
          ? 'border-rose-500/20 bg-rose-500/[0.06] text-zinc-100'
          : 'border-rose-200 bg-rose-50/70 text-zinc-900',
        iconColor: isDark ? 'text-rose-400' : 'text-rose-600',
      };
    case 'warning':
      return {
        icon: AlertTriangle,
        wrap: isDark
          ? 'border-amber-500/20 bg-amber-500/[0.06] text-zinc-100'
          : 'border-amber-200 bg-amber-50/70 text-zinc-900',
        iconColor: isDark ? 'text-amber-400' : 'text-amber-600',
      };
    case 'success':
      return {
        icon: CheckCircle2,
        wrap: isDark
          ? 'border-emerald-500/20 bg-emerald-500/[0.06] text-zinc-100'
          : 'border-emerald-200 bg-emerald-50/70 text-zinc-900',
        iconColor: isDark ? 'text-emerald-400' : 'text-emerald-600',
      };
    default:
      return {
        icon: Info,
        wrap: isDark
          ? 'border-white/[0.08] bg-white/[0.03] text-zinc-100'
          : 'border-zinc-200 bg-zinc-50 text-zinc-900',
        iconColor: isDark ? 'text-sky-400' : 'text-sky-600',
      };
  }
}

export interface DynamicAppRendererProps {
  blueprint: AppBlueprint;
  mode: 'desktop' | 'mobile';
  splitCompact?: boolean;
  activePageId: string;
  onPageChange: (pageId: string) => void;
  customRowsByPage?: Record<string, Record<string, string | number>[]>;
  onAddRow?: (pageId: string, row: Record<string, string | number>) => void;
  dismissedAlertIds?: string[];
  onDismissAlert?: (alertId: string) => void;
}

export const DynamicAppRenderer: React.FC<DynamicAppRendererProps> = ({
  blueprint,
  mode,
  splitCompact = false,
  activePageId,
  onPageChange,
  customRowsByPage = {},
  onAddRow,
  dismissedAlertIds = [],
  onDismissAlert,
}) => {
  const { theme } = blueprint;
  const isDark = theme.mode === 'dark';
  const isMobile = mode === 'mobile';
  const pages = blueprint.pages && blueprint.pages.length > 0 ? blueprint.pages : [];
  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const transition = useMemo(() => getTransition(blueprint.animationStyle), [blueprint.animationStyle]);

  if (!activePage) {
    return (
      <div
        className="flex h-full items-center justify-center p-6 text-sm"
        style={{ backgroundColor: theme.background, color: theme.text }}
      >
        Bu tasarımda henüz sayfa tanımlanmamış.
      </div>
    );
  }

  const mergedTable = activePage.table
    ? {
        ...activePage.table,
        rows: [...(customRowsByPage[activePage.id] || []), ...activePage.table.rows],
      }
    : undefined;

  const visibleAlerts = (activePage.alerts || []).filter(
    (a) => !dismissedAlertIds.includes(a.id)
  );

  const openQuickAction = () => {
    if (!activePage.quickAction) return;
    const initial: Record<string, string> = {};
    activePage.quickAction.fields.forEach((f) => {
      initial[f.name] = f.type === 'select' && f.options?.length ? f.options[0] : '';
    });
    setFormValues(initial);
    setDrawerOpen(true);
  };

  const handleSubmitQuickAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePage.quickAction) return;

    const newRow: Record<string, string | number> = {};
    if (activePage.table) {
      activePage.table.columns.forEach((col, idx) => {
        if (idx === 0 && (col.key.toLowerCase().includes('no') || col.key.toLowerCase().includes('kod'))) {
          newRow[col.key] = `YEN-${Math.floor(1000 + Math.random() * 9000)}`;
        } else if (col.key.toLowerCase().includes('tarih') || col.key.toLowerCase().includes('teslim')) {
          newRow[col.key] = new Date().toLocaleDateString('tr-TR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          });
        } else if (col.key.toLowerCase().includes('saat')) {
          newRow[col.key] = new Date().toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
          });
        } else if (col.key.toLowerCase().includes('varis')) {
          newRow[col.key] = '19:45';
        } else if (col.key.toLowerCase().includes('kalinlik')) {
          newRow[col.key] = '6.3 mm';
        } else {
          newRow[col.key] = '—';
        }
      });
    }

    activePage.quickAction.fields.forEach((f) => {
      const val = formValues[f.name]?.trim();
      if (!val) return;
      if (f.name === 'tonaj' || f.name === 'yuk') {
        newRow[f.name] = val.toLowerCase().includes('ton') ? val : `${val} ton`;
      } else {
        newRow[f.name] = val;
      }
    });

    onAddRow?.(activePage.id, newRow);
    setDrawerOpen(false);
    setToastMsg('Kayıt eklendi.');
    setTimeout(() => setToastMsg(null), 2600);
  };

  const brandInitials = blueprint.appName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`relative flex h-full w-full overflow-hidden ${isMobile ? 'flex-col' : 'flex-row'}`}
      style={{
        backgroundColor: theme.background,
        color: theme.text,
        fontFamily: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      {/* Desktop Sidebar */}
      {!isMobile && (
        <aside
          className={`flex ${splitCompact ? 'w-44' : 'w-52'} shrink-0 flex-col border-r ${
            isDark ? 'border-white/[0.07] bg-[#0f0f12]' : 'border-zinc-200 bg-white'
          }`}
        >
          {/* Minimal Brand Header */}
          <div className={`flex h-12 shrink-0 items-center gap-2.5 border-b px-4 ${isDark ? 'border-white/[0.07]' : 'border-zinc-200'}`}>
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
              style={{ backgroundColor: theme.primary }}
            >
              {brandInitials || 'PF'}
            </div>
            <p className="truncate text-[13px] font-semibold tracking-tight" style={{ color: theme.text }}>
              {blueprint.appName}
            </p>
          </div>

          {/* Nav Links */}
          <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
            {pages.map((page) => {
              const Icon = PAGE_ICON_MAP[page.icon] || LayoutDashboard;
              const isActive = page.id === activePage.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => onPageChange(page.id)}
                  className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    isActive
                      ? isDark
                        ? 'bg-white/[0.08] text-white'
                        : 'bg-zinc-100 text-zinc-950'
                      : isDark
                        ? 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                        : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                  }`}
                >
                  <span style={isActive ? { color: theme.primary } : undefined}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                  </span>
                  <span className="truncate">{page.navLabel}</span>
                </button>
              );
            })}
          </nav>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Crisp Top Header */}
        <header
          className={`flex h-12 shrink-0 items-center justify-between gap-3 border-b ${
            isMobile ? 'px-3.5' : 'px-5'
          } ${isDark ? 'border-white/[0.07]' : 'border-zinc-200 bg-white/80'}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {isMobile && (
              <div
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                style={{ backgroundColor: theme.primary }}
              >
                {brandInitials || 'PF'}
              </div>
            )}
            <h1
              className={`truncate font-semibold tracking-tight ${isMobile ? 'text-sm' : 'text-[15px]'}`}
              style={{ color: theme.text }}
            >
              {activePage.title}
            </h1>
          </div>

          {activePage.quickAction && (
            <button
              type="button"
              onClick={openQuickAction}
              className={`inline-flex shrink-0 items-center gap-1.5 font-medium transition-opacity hover:opacity-90 ${
                RADIUS_CLASS[theme.borderRadius === '2xl' ? 'lg' : theme.borderRadius]
              } ${isMobile ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'}`}
              style={{
                backgroundColor: theme.primary,
                color: '#ffffff',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isMobile ? 'Yeni' : activePage.quickAction.label}</span>
            </button>
          )}
        </header>

        {/* Scrollable Page Body */}
        <main className={`min-h-0 flex-1 overflow-y-auto ${isMobile ? 'p-3' : 'p-5'}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${blueprint.appName}-${activePage.id}-${blueprint.theme.primary}-${blueprint.theme.mode}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={transition}
              className={isMobile ? 'space-y-3 pb-2' : 'space-y-4'}
            >
              {/* KPI Grid */}
              {activePage.kpis && activePage.kpis.length > 0 && (
                <div
                  className={
                    isMobile
                      ? 'grid grid-cols-2 gap-2.5'
                      : splitCompact
                        ? 'grid grid-cols-2 gap-3'
                        : 'grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4'
                  }
                >
                  {activePage.kpis.map((kpi, idx) => (
                    <AnimatedKpiCard
                      key={kpi.id}
                      metric={kpi}
                      theme={theme}
                      compact={isMobile}
                      splitCompact={splitCompact}
                      index={idx}
                    />
                  ))}
                </div>
              )}

              {/* Charts Grid */}
              {activePage.charts && activePage.charts.length > 0 && (
                <div className={isMobile ? 'space-y-3' : 'grid grid-cols-1 gap-3.5 lg:grid-cols-2'}>
                  {activePage.charts.map((chart) => (
                    <ChartWidget key={chart.id} chart={chart} theme={theme} compact={isMobile} />
                  ))}
                </div>
              )}

              {/* Alerts Section */}
              {activePage.alerts && activePage.alerts.length > 0 && (
                <div
                  className={`border ${RADIUS_CLASS[theme.borderRadius]} ${isMobile ? 'p-3' : 'p-4'} ${
                    isDark ? 'border-white/[0.07]' : 'border-zinc-200/90'
                  }`}
                  style={{ backgroundColor: theme.surface }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className={`font-semibold tracking-tight ${isMobile ? 'text-xs' : 'text-sm'}`} style={{ color: theme.text }}>
                      Uyarılar
                    </h3>
                    <span
                      className={`text-[11px] font-medium tabular-nums ${
                        isDark ? 'text-zinc-500' : 'text-zinc-500'
                      }`}
                    >
                      {visibleAlerts.length}
                    </span>
                  </div>

                  {visibleAlerts.length === 0 ? (
                    <div
                      className={`flex items-center justify-center gap-2 rounded-lg border border-dashed py-5 text-xs ${
                        isDark ? 'border-white/[0.08] text-zinc-500' : 'border-zinc-200 text-zinc-500'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      Bekleyen uyarı yok.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {visibleAlerts.map((alert) => {
                        const style = getAlertStyle(alert.severity, isDark);
                        const AlertIcon = style.icon;
                        return (
                          <motion.div
                            layout
                            key={alert.id}
                            className={`flex items-start justify-between gap-2.5 rounded-lg border p-3 ${style.wrap}`}
                          >
                            <div className="flex min-w-0 items-start gap-2.5">
                              <AlertIcon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <p className={`font-medium ${isMobile ? 'text-[11px]' : 'text-xs'}`}>
                                    {alert.title}
                                  </p>
                                  <span className="text-[10px] opacity-55">{alert.timestamp}</span>
                                </div>
                                <p className={`mt-0.5 opacity-75 ${isMobile ? 'text-[10px]' : 'text-xs'}`}>
                                  {alert.description}
                                </p>
                              </div>
                            </div>
                            {onDismissAlert && (
                              <button
                                type="button"
                                onClick={() => onDismissAlert(alert.id)}
                                title="Kapat"
                                className="shrink-0 rounded p-1 opacity-55 transition-opacity hover:opacity-100"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Data Table */}
              {mergedTable && <DataTableWidget table={mergedTable} theme={theme} compact={isMobile} />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Clean Mobile Bottom Tab Bar — short zero-truncation labels */}
        {isMobile && (
          <nav
            className={`flex h-13 shrink-0 items-center justify-around border-t px-1 ${
              isDark ? 'border-white/[0.07] bg-[#0f0f12]' : 'border-zinc-200 bg-white'
            }`}
          >
            {pages.slice(0, 5).map((page) => {
              const Icon = PAGE_ICON_MAP[page.icon] || LayoutDashboard;
              const isActive = page.id === activePage.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => onPageChange(page.id)}
                  className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md py-1 transition-colors ${
                    isActive
                      ? ''
                      : isDark
                        ? 'text-zinc-500 hover:text-zinc-300'
                        : 'text-zinc-400 hover:text-zinc-800'
                  }`}
                  style={isActive ? { color: theme.primary } : undefined}
                >
                  <Icon className="h-4 w-4" />
                  <span className="whitespace-nowrap text-[10px] font-medium leading-none">
                    {shortMobileLabel(page.navLabel)}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Quick Action Drawer */}
      <AnimatePresence>
        {drawerOpen && activePage.quickAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-center justify-end bg-black/50 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.form
              initial={{ x: 36, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 36, opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitQuickAction}
              className={`flex h-full flex-col border-l p-5 shadow-2xl ${
                isMobile ? 'w-full' : 'w-80'
              } ${
                isDark
                  ? 'border-white/[0.08] bg-[#111113] text-zinc-100'
                  : 'border-zinc-200 bg-white text-zinc-900'
              }`}
            >
              <div className="mb-4 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{activePage.quickAction.label}</h3>
                  <p className={`mt-0.5 text-xs ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`}>
                    {activePage.quickAction.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className={`rounded-md p-1 ${isDark ? 'text-zinc-400 hover:bg-white/[0.06]' : 'text-zinc-500 hover:bg-zinc-100'}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                {activePage.quickAction.fields.map((field) => (
                  <label key={field.name} className="block space-y-1">
                    <span className={`text-[11px] font-medium ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>
                      {field.label}
                    </span>
                    {field.type === 'select' ? (
                      <select
                        value={formValues[field.name] || ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${
                          isDark
                            ? 'border-white/[0.1] bg-[#0c0c0e] text-zinc-100'
                            : 'border-zinc-300 bg-white text-zinc-900'
                        }`}
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        required={field.name === activePage.quickAction?.fields[0]?.name}
                        placeholder={field.placeholder}
                        value={formValues[field.name] || ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${
                          isDark
                            ? 'border-white/[0.1] bg-[#0c0c0e] text-zinc-100 placeholder:text-zinc-600'
                            : 'border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400'
                        }`}
                      />
                    )}
                  </label>
                ))}
              </div>

              <div className={`mt-4 flex gap-2 border-t pt-4 ${isDark ? 'border-white/[0.08]' : 'border-zinc-200'}`}>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium ${
                    isDark
                      ? 'border-white/[0.08] text-zinc-300 hover:bg-white/[0.04]'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-lg px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: theme.primary }}
                >
                  {activePage.quickAction.buttonText}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className={`absolute ${
              isMobile ? 'bottom-16 left-3 right-3' : 'bottom-4 right-4'
            } z-50 flex items-center gap-2 rounded-lg border border-white/[0.12] bg-[#18181b] px-3.5 py-2 text-xs font-medium text-zinc-100 shadow-xl`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
