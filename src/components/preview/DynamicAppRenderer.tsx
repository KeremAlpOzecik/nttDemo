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
  Sparkles,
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

function getTransition(style: AppBlueprint['animationStyle']) {
  switch (style) {
    case 'snappy':
      return { duration: 0.16, ease: [0.2, 0.8, 0.2, 1] as const };
    case 'executive':
      return { duration: 0.36, ease: [0.22, 1, 0.36, 1] as const };
    default:
      return { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] as const };
  }
}

function getAlertStyle(severity: AlertItem['severity'], isDark: boolean) {
  switch (severity) {
    case 'critical':
      return {
        icon: AlertCircle,
        wrap: isDark
          ? 'border-rose-500/30 bg-rose-500/10 text-rose-100'
          : 'border-rose-200 bg-rose-50 text-rose-900',
        iconColor: isDark ? 'text-rose-400' : 'text-rose-600',
      };
    case 'warning':
      return {
        icon: AlertTriangle,
        wrap: isDark
          ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
          : 'border-amber-200 bg-amber-50 text-amber-900',
        iconColor: isDark ? 'text-amber-400' : 'text-amber-600',
      };
    case 'success':
      return {
        icon: CheckCircle2,
        wrap: isDark
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
          : 'border-emerald-200 bg-emerald-50 text-emerald-900',
        iconColor: isDark ? 'text-emerald-400' : 'text-emerald-600',
      };
    default:
      return {
        icon: Info,
        wrap: isDark
          ? 'border-sky-500/30 bg-sky-500/10 text-sky-100'
          : 'border-sky-200 bg-sky-50 text-sky-900',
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
      // Pre-populate columns with sensible Turkish defaults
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
    setToastMsg(`"${activePage.quickAction.label}" başarıyla kaydedildi.`);
    setTimeout(() => setToastMsg(null), 3200);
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
      {/* Subtle Ambient Background Gradient */}
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-[0.12] blur-3xl"
        style={{ backgroundColor: theme.primary }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full opacity-[0.1] blur-3xl"
        style={{ backgroundColor: theme.secondary }}
      />

      {/* Desktop Sidebar */}
      {!isMobile && (
        <aside
          className={`relative z-10 flex ${
            splitCompact ? 'w-44' : 'w-56'
          } shrink-0 flex-col border-r ${
            isDark ? 'border-white/[0.08] bg-black/20' : 'border-slate-200 bg-white/80'
          } backdrop-blur-md`}
        >
          {/* Brand Header */}
          <div className="flex items-center gap-2.5 border-b border-inherit px-4 py-4">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-lg"
              style={{
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`,
              }}
            >
              {brandInitials || 'PF'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight" style={{ color: theme.text }}>
                {blueprint.appName}
              </p>
              <p
                className="truncate text-[10px]"
                style={{ color: isDark ? 'rgba(148,163,184,0.8)' : 'rgba(71,85,105,0.8)' }}
              >
                {blueprint.sector}
              </p>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {pages.map((page) => {
              const Icon = PAGE_ICON_MAP[page.icon] || LayoutDashboard;
              const isActive = page.id === activePage.id;
              return (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => onPageChange(page.id)}
                  className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-all ${
                    isActive
                      ? 'text-white shadow-md'
                      : isDark
                        ? 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  style={
                    isActive
                      ? {
                          background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`,
                        }
                      : undefined
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{page.navLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Footer Badge */}
          <div className="border-t border-inherit p-3">
            <div
              className={`rounded-xl border px-3 py-2 ${
                isDark ? 'border-white/[0.08] bg-white/[0.03]' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-semibold" style={{ color: theme.accent }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.accent }} />
                Canlı Sistem Aktif
              </div>
              <p
                className="mt-0.5 truncate text-[10px]"
                style={{ color: isDark ? 'rgba(148,163,184,0.75)' : 'rgba(71,85,105,0.75)' }}
              >
                {blueprint.clientName}
              </p>
            </div>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header
          className={`flex shrink-0 items-center justify-between gap-3 border-b ${
            isMobile ? 'px-3.5 py-2.5' : 'px-6 py-3.5'
          } ${
            isDark ? 'border-white/[0.08] bg-black/15' : 'border-slate-200/90 bg-white/75'
          } backdrop-blur-md`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {isMobile && (
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                style={{
                  background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`,
                }}
              >
                {brandInitials || 'PF'}
              </div>
            )}
            <div className="min-w-0">
              <h1
                className={`truncate font-bold tracking-tight ${isMobile ? 'text-sm' : 'text-lg'}`}
                style={{ color: theme.text }}
              >
                {activePage.title}
              </h1>
              {!isMobile && (
                <p
                  className="truncate text-xs"
                  style={{ color: isDark ? 'rgba(148,163,184,0.82)' : 'rgba(71,85,105,0.78)' }}
                >
                  {blueprint.tagline}
                </p>
              )}
            </div>
          </div>

          {activePage.quickAction && (
            <button
              type="button"
              onClick={openQuickAction}
              className={`inline-flex shrink-0 items-center gap-1.5 font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98] ${
                RADIUS_CLASS[theme.borderRadius]
              } ${isMobile ? 'px-2.5 py-1.5 text-[10px]' : 'px-3.5 py-2 text-xs'}`}
              style={{
                background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`,
                boxShadow: `0 8px 20px -6px ${theme.primary}80`,
              }}
            >
              <Plus className={isMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
              <span className={isMobile ? 'max-w-[92px] truncate' : ''}>
                {isMobile ? 'Hızlı Ekle' : activePage.quickAction.label}
              </span>
            </button>
          )}
        </header>

        {/* Scrollable Page Body */}
        <main className={`min-h-0 flex-1 overflow-y-auto ${isMobile ? 'p-3' : 'p-5'}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${blueprint.appName}-${activePage.id}-${blueprint.theme.primary}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={transition}
              className={isMobile ? 'space-y-3 pb-2' : 'space-y-5'}
            >
              {/* KPI Grid */}
              {activePage.kpis && activePage.kpis.length > 0 && (
                <div
                  className={
                    isMobile
                      ? 'grid grid-cols-2 gap-2.5'
                      : splitCompact
                        ? 'grid grid-cols-2 gap-3'
                        : 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'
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
                <div className={isMobile ? 'space-y-3' : 'grid grid-cols-1 gap-4 lg:grid-cols-2'}>
                  {activePage.charts.map((chart) => (
                    <ChartWidget key={chart.id} chart={chart} theme={theme} compact={isMobile} />
                  ))}
                </div>
              )}

              {/* Alerts Section */}
              {activePage.alerts && activePage.alerts.length > 0 && (
                <div
                  className={`border ${RADIUS_CLASS[theme.borderRadius]} ${isMobile ? 'p-3' : 'p-4'} ${
                    isDark ? 'border-white/[0.08]' : 'border-slate-200/90 shadow-sm'
                  }`}
                  style={{
                    backgroundColor: isDark ? `${theme.surface}E6` : theme.surface,
                  }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className={`font-semibold ${isMobile ? 'text-xs' : 'text-sm'}`} style={{ color: theme.text }}>
                      Canlı Uyarılar & Bildirimler
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {visibleAlerts.length} aktif
                    </span>
                  </div>

                  {visibleAlerts.length === 0 ? (
                    <div
                      className={`flex items-center justify-center gap-2 rounded-xl border border-dashed py-5 text-xs ${
                        isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      <Check className="h-4 w-4 text-emerald-500" />
                      Tüm uyarılar onaylandı.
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
                            className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 ${style.wrap}`}
                          >
                            <div className="flex min-w-0 items-start gap-2.5">
                              <AlertIcon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <p className={`font-semibold ${isMobile ? 'text-[11px]' : 'text-xs'}`}>
                                    {alert.title}
                                  </p>
                                  <span className="text-[10px] opacity-65">{alert.timestamp}</span>
                                </div>
                                <p className={`mt-0.5 opacity-80 ${isMobile ? 'text-[10px]' : 'text-xs'}`}>
                                  {alert.description}
                                </p>
                              </div>
                            </div>
                            {onDismissAlert && (
                              <button
                                type="button"
                                onClick={() => onDismissAlert(alert.id)}
                                title="Onayla / Kapat"
                                className="shrink-0 rounded-lg p-1 opacity-60 transition-opacity hover:bg-black/10 hover:opacity-100"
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

        {/* Mobile Bottom Tab Bar */}
        {isMobile && (
          <nav
            className={`flex shrink-0 items-center justify-around border-t px-1 py-1.5 backdrop-blur-md ${
              isDark ? 'border-white/10 bg-[#0B1220]/95' : 'border-slate-200 bg-white/95'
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
                  className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-1 transition-colors ${
                    isActive
                      ? ''
                      : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-500 hover:text-slate-900'
                  }`}
                  style={isActive ? { color: theme.primary } : undefined}
                >
                  <Icon className="h-4 w-4" />
                  <span className="max-w-[60px] truncate text-[9px] font-medium">
                    {page.navLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Quick Action Drawer / Modal */}
      <AnimatePresence>
        {drawerOpen && activePage.quickAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-center justify-end bg-black/55 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.form
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 40, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitQuickAction}
              className={`flex h-full flex-col border-l p-5 shadow-2xl ${
                isMobile ? 'w-full' : 'w-80'
              } ${
                isDark ? 'border-white/15 bg-slate-950 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <div className="mb-4 flex items-start justify-between gap-2">
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme.primary }}>
                    <Sparkles className="h-3 w-3" />
                    Canlı Veri Girişi
                  </div>
                  <h3 className="text-sm font-bold">{activePage.quickAction.label}</h3>
                  <p className={`mt-0.5 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {activePage.quickAction.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className={`rounded-lg p-1 ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                {activePage.quickAction.fields.map((field) => (
                  <label key={field.name} className="block space-y-1">
                    <span className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {field.label}
                    </span>
                    {field.type === 'select' ? (
                      <select
                        value={formValues[field.name] || ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                        }
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                          isDark
                            ? 'border-white/15 bg-slate-900 text-slate-100'
                            : 'border-slate-300 bg-white text-slate-900'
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
                        className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                          isDark
                            ? 'border-white/15 bg-slate-900 text-slate-100 placeholder:text-slate-500'
                            : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
                        }`}
                      />
                    )}
                  </label>
                ))}
              </div>

              <div className="mt-4 flex gap-2 border-t border-inherit pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium ${
                    isDark
                      ? 'border-white/10 text-slate-300 hover:bg-white/5'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`,
                  }}
                >
                  {activePage.quickAction.buttonText}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className={`absolute ${
              isMobile ? 'bottom-16 left-3 right-3' : 'bottom-5 right-5'
            } z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/95 px-3.5 py-2.5 text-xs font-medium text-emerald-100 shadow-2xl backdrop-blur-md`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="truncate">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
