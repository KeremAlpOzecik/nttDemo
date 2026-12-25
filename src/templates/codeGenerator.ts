import type { AppBlueprint, FirebaseConfig } from '../types/studio';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toPackageSlug(raw: string): string {
  const trMap: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
    Ç: 'c',
    Ğ: 'g',
    İ: 'i',
    Ö: 'o',
    Ş: 's',
    Ü: 'u',
  };
  const ascii = raw
    .split('')
    .map((ch) => trMap[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || 'pitchforge-web-app';
}

export function generateProductionWebApp(
  blueprint: AppBlueprint,
  firebaseConfig?: FirebaseConfig | null
): Record<string, string> {
  const pkgName = toPackageSlug(blueprint.appName);
  const safeTitle = escapeHtml(`${blueprint.appName} — ${blueprint.sector}`);
  const safeTagline = escapeHtml(blueprint.tagline);

  const packageJson = JSON.stringify(
    {
      name: pkgName,
      private: true,
      version: '1.0.0',
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'tsc -b && vite build',
        preview: 'vite preview',
      },
      dependencies: {
        firebase: '^11.3.1',
        'framer-motion': '^12.4.7',
        'lucide-react': '^0.475.0',
        react: '^19.0.0',
        'react-dom': '^19.0.0',
        recharts: '^2.15.1',
      },
      devDependencies: {
        '@tailwindcss/vite': '^4.0.9',
        '@types/react': '^19.0.8',
        '@types/react-dom': '^19.0.3',
        '@vitejs/plugin-react': '^4.3.4',
        tailwindcss: '^4.0.9',
        typescript: '^5.7.3',
        vite: '^6.1.0',
      },
    },
    null,
    2
  );

  const indexHtml = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${safeTagline}" />
    <title>${safeTitle}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
      rel="stylesheet"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

  const viteConfigTs = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('recharts') || id.includes('d3-')) return 'recharts';
          if (id.includes('framer-motion')) return 'framer-motion';
          if (id.includes('firebase') || id.includes('@firebase')) return 'firebase';
          if (id.includes('lucide-react')) return 'lucide-react';
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('\\\\react\\\\')) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
`;

  const tsconfigJson = JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        useDefineForClassFields: true,
        lib: ['ES2022', 'DOM', 'DOM.Iterable'],
        module: 'ESNext',
        skipLibCheck: true,
        moduleResolution: 'bundler',
        allowImportingTsExtensions: true,
        isolatedModules: true,
        moduleDetection: 'force',
        noEmit: true,
        jsx: 'react-jsx',
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,
      },
      include: ['src'],
    },
    null,
    2
  );

  const tsconfigNodeJson = JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        lib: ['ES2023'],
        module: 'ESNext',
        skipLibCheck: true,
        moduleResolution: 'bundler',
        allowImportingTsExtensions: true,
        isolatedModules: true,
        moduleDetection: 'force',
        noEmit: true,
        strict: true,
      },
      include: ['vite.config.ts'],
    },
    null,
    2
  );

  const firebaseJson = JSON.stringify(
    {
      hosting: {
        public: 'dist',
        ignore: ['firebase.json', '**/.*', '**/node_modules/**'],
        rewrites: [
          {
            source: '**',
            destination: '/index.html',
          },
        ],
      },
    },
    null,
    2
  );

  const envExample = `VITE_SAP_ODATA_URL=
VITE_FIREBASE_API_KEY=${firebaseConfig?.apiKey ? 'your_api_key_here' : ''}
VITE_FIREBASE_AUTH_DOMAIN=${firebaseConfig?.authDomain || ''}
VITE_FIREBASE_PROJECT_ID=${firebaseConfig?.projectId || ''}
VITE_FIREBASE_STORAGE_BUCKET=${firebaseConfig?.storageBucket || ''}
VITE_FIREBASE_MESSAGING_SENDER_ID=${firebaseConfig?.messagingSenderId || ''}
VITE_FIREBASE_APP_ID=${firebaseConfig?.appId || ''}
`;

  const sapODataAdapterTs = `export interface SapOrderPayload {
  customerCode: string;
  plant: string;
  items: { material: string; quantity: number; unit: string }[];
}

export interface SapOrderResult {
  documentNumber: string;
  status: 'CREATED' | 'BLOCKED_CREDIT';
  source: 'live-odata' | 'mock';
  latencyMs: number;
}

export interface SapAtpStock {
  material: string;
  plant: string;
  availableQty: number;
  unit: string;
}

const ODATA_BASE_URL = (import.meta.env.VITE_SAP_ODATA_URL || '').trim().replace(/\\/+$/, '');

export const hasLiveSapEndpoint = Boolean(ODATA_BASE_URL);

/**
 * SAP S/4HANA OData v4 / BAPI adaptörü.
 * VITE_SAP_ODATA_URL tanımlıysa canlı servisi çağırır, aksi halde mock veri döner.
 */
export async function checkAtpAvailability(
  material: string,
  plant = '1000'
): Promise<SapAtpStock> {
  if (!hasLiveSapEndpoint) {
    return {
      material,
      plant,
      availableQty: 120,
      unit: 'EA',
    };
  }

  const res = await fetch(
    \`\${ODATA_BASE_URL}/API_MATERIAL_STOCK_SRV/A_MatlStkInAcctMod?$filter=Material eq '\${encodeURIComponent(material)}' and Plant eq '\${encodeURIComponent(plant)}'\`,
    { headers: { Accept: 'application/json' } }
  );
  if (!res.ok) {
    throw new Error(\`SAP OData ATP hatası: HTTP \${res.status}\`);
  }
  const json = (await res.json()) as {
    d?: { results?: Array<{ MatlWrhsStkQtyInMatlBaseUnit?: string; MaterialBaseUnit?: string }> };
  };
  const first = json.d?.results?.[0];
  return {
    material,
    plant,
    availableQty: Number(first?.MatlWrhsStkQtyInMatlBaseUnit || 0),
    unit: first?.MaterialBaseUnit || 'EA',
  };
}

export async function createSapSalesOrder(payload: SapOrderPayload): Promise<SapOrderResult> {
  const startedAt = performance.now();
  if (!hasLiveSapEndpoint) {
    await new Promise((r) => setTimeout(r, 420));
    return {
      documentNumber: \`SO-45000\${Math.floor(89412 + Math.random() * 500)}\`,
      status: 'CREATED',
      source: 'mock',
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }

  const res = await fetch(\`\${ODATA_BASE_URL}/API_SALES_ORDER_SRV/A_SalesOrder\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      SalesOrderType: 'OR',
      SoldToParty: payload.customerCode,
      to_Item: payload.items.map((item) => ({
        Material: item.material,
        RequestedQuantity: String(item.quantity),
        ProductionPlant: payload.plant,
      })),
    }),
  });
  if (!res.ok) {
    throw new Error(\`SAP SD sipariş hatası: HTTP \${res.status}\`);
  }
  const data = (await res.json()) as { d?: { SalesOrder?: string } };
  return {
    documentNumber: data.d?.SalesOrder || 'SO-UNKNOWN',
    status: 'CREATED',
    source: 'live-odata',
    latencyMs: Math.round(performance.now() - startedAt),
  };
}
`;

  const indexCss = `@import "tailwindcss";

:root {
  --brand-primary: ${blueprint.theme.primary};
  --brand-secondary: ${blueprint.theme.secondary};
  --brand-accent: ${blueprint.theme.accent};
  --app-bg: ${blueprint.theme.background};
  --app-surface: ${blueprint.theme.surface};
  --app-text: ${blueprint.theme.text};
}

html,
body,
#root {
  height: 100%;
  margin: 0;
  background-color: var(--app-bg);
  color: var(--app-text);
  font-family: 'Inter', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
}

* {
  box-sizing: border-box;
}

::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.3);
  border-radius: 999px;
}
`;

  const hasValidProvidedConfig = Boolean(
    firebaseConfig &&
      firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );

  const firebaseTs = `import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';

const providedConfig = ${
    hasValidProvidedConfig ? JSON.stringify(firebaseConfig, null, 2) : 'null'
  } as FirebaseOptions | null;

const envConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || providedConfig?.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || providedConfig?.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || providedConfig?.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || providedConfig?.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || providedConfig?.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || providedConfig?.appId || '',
};

export const hasFirebaseConfig = Boolean(
  envConfig.apiKey && envConfig.projectId && envConfig.appId
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;

if (hasFirebaseConfig) {
  appInstance = initializeApp(envConfig);
  dbInstance = getFirestore(appInstance);
}

export const firebaseApp = appInstance;
export const db = dbInstance;
`;

  const viteEnvDts = `/// <reference types="vite/client" />
`;

  const exportedBlueprint: AppBlueprint = { ...blueprint };

  const blueprintTs = `export interface ThemeTokens {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  mode: 'dark' | 'light';
  borderRadius: 'md' | 'lg' | 'xl' | '2xl';
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  numericValue?: number;
  unit?: string;
  delta: string;
  trend: 'up' | 'down' | 'neutral';
  icon:
    | 'trending'
    | 'package'
    | 'wallet'
    | 'alert'
    | 'users'
    | 'truck'
    | 'factory'
    | 'check'
    | 'clock'
    | 'activity';
  sparkline?: number[];
  highlightColor?: string;
}

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
}

export interface ChartSpec {
  id: string;
  title: string;
  subtitle?: string;
  type: 'area' | 'bar' | 'line' | 'pie' | 'composed';
  xKey: string;
  series: ChartSeries[];
  data: Record<string, string | number>[];
  colSpan?: 1 | 2;
}

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  isBadge?: boolean;
}

export interface TableSpec {
  id: string;
  title: string;
  subtitle?: string;
  columns: TableColumn[];
  rows: Record<string, string | number>[];
  searchable?: boolean;
}

export interface AlertItem {
  id: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  title: string;
  description: string;
  timestamp: string;
}

export interface QuickActionSpec {
  id: string;
  label: string;
  description: string;
  buttonText: string;
  fields: {
    name: string;
    label: string;
    type: 'text' | 'number' | 'select';
    options?: string[];
    placeholder?: string;
  }[];
}

export interface AppPageSpec {
  id: string;
  title: string;
  navLabel: string;
  icon:
    | 'dashboard'
    | 'chart'
    | 'inventory'
    | 'orders'
    | 'customers'
    | 'alerts'
    | 'settings'
    | 'map';
  kpis?: KpiMetric[];
  charts?: ChartSpec[];
  table?: TableSpec;
  alerts?: AlertItem[];
  quickAction?: QuickActionSpec;
}

export interface AppBlueprint {
  appName: string;
  clientName: string;
  tagline: string;
  domainPreview: string;
  sector: string;
  theme: ThemeTokens;
  pages: AppPageSpec[];
  customHtmlOverlay?: string;
  renderMode?: 'blueprint' | 'sandbox';
  recommendedView?: 'desktop' | 'mobile' | 'split';
  pocCategory?: 'sap-portal' | 'field-mobile' | 'consumer-mobile' | 'custom';
  integration?: string;
  animationStyle: 'smooth' | 'snappy' | 'executive';
  featuresSummary: string[];
}

export const APP_BLUEPRINT: AppBlueprint = ${JSON.stringify(exportedBlueprint, null, 2)};
`;

  const mainTsx = `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`;

  const appTsx = `import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Factory,
  Info,
  LayoutDashboard,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  APP_BLUEPRINT,
  type AlertItem,
  type AppPageSpec,
  type ChartSpec,
  type KpiMetric,
  type TableSpec,
} from './blueprint';
import { hasFirebaseConfig } from './firebase';

const PAGE_ICONS: Record<AppPageSpec['icon'], React.FC<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  chart: BarChart3,
  inventory: Package,
  orders: ShoppingCart,
  customers: Users,
  alerts: Bell,
  settings: Settings,
  map: MapPin,
};

const KPI_ICONS: Record<KpiMetric['icon'], React.FC<{ className?: string }>> = {
  trending: TrendingUp,
  package: Package,
  wallet: Wallet,
  alert: AlertTriangle,
  users: Users,
  truck: Truck,
  factory: Factory,
  check: CheckCircle2,
  clock: Clock,
  activity: Activity,
};

const PIE_COLORS = ['#3B82F6', '#06B6D4', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

function badgeClass(value: string, isDark: boolean): string {
  const v = value.toLocaleLowerCase('tr-TR');
  if (v.includes('tamamlan') || v.includes('sevk') || v.includes('ödendi') || v.includes('aktif')) {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (v.includes('kritik') || v.includes('gecik') || v.includes('iptal')) {
    return isDark
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (v.includes('hazırlan') || v.includes('bekle') || v.includes('kısmi')) {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return isDark
    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border-sky-200';
}

function alertStyle(severity: AlertItem['severity'], isDark: boolean) {
  switch (severity) {
    case 'critical':
      return {
        icon: AlertCircle,
        cls: isDark ? 'border-rose-500/30 bg-rose-500/10 text-rose-100' : 'border-rose-200 bg-rose-50 text-rose-900',
      };
    case 'warning':
      return {
        icon: AlertTriangle,
        cls: isDark ? 'border-amber-500/30 bg-amber-500/10 text-amber-100' : 'border-amber-200 bg-amber-50 text-amber-900',
      };
    case 'success':
      return {
        icon: CheckCircle2,
        cls: isDark ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100' : 'border-emerald-200 bg-emerald-50 text-emerald-900',
      };
    default:
      return {
        icon: Info,
        cls: isDark ? 'border-sky-500/30 bg-sky-500/10 text-sky-100' : 'border-sky-200 bg-sky-50 text-sky-900',
      };
  }
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  label?: string | number;
  isDark: boolean;
}

const CustomTooltip: React.FC<TooltipProps> = ({ active, payload, label, isDark }) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      className={\`rounded-xl border px-3 py-2 text-xs shadow-xl backdrop-blur-md \${
        isDark ? 'border-white/15 bg-slate-950/95 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
      }\`}
    >
      {label !== undefined && <p className="mb-1 font-semibold">{String(label)}</p>}
      {payload.map((item, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 opacity-80">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color || '#3B82F6' }} />
            {item.name}
          </span>
          <span className="font-semibold tabular-nums">
            {typeof item.value === 'number'
              ? item.value.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
              : String(item.value ?? '')}
          </span>
        </div>
      ))}
    </div>
  );
};

const ChartCard: React.FC<{ chart: ChartSpec; isDark: boolean; primary: string; secondary: string; accent: string }> = ({
  chart,
  isDark,
  primary,
  secondary,
  accent,
}) => {
  const [period, setPeriod] = useState<'3A' | '6A' | '1Y'>('1Y');
  const canFilter = chart.type !== 'pie' && chart.data.length >= 6;
  const data = useMemo(() => {
    if (!canFilter || period === '1Y') return chart.data;
    return chart.data.slice(period === '3A' ? -3 : -6);
  }, [canFilter, chart.data, period]);

  const grid = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const tick = isDark ? '#71717a' : '#64748b';
  const palette = Array.from(new Set([primary, accent, secondary, ...PIE_COLORS]));

  return (
    <div
      className={\`rounded-xl border p-4 \${isDark ? 'border-white/[0.07]' : 'border-zinc-200'} \${
        chart.colSpan === 2 ? 'lg:col-span-2' : ''
      }\`}
      style={{ backgroundColor: APP_BLUEPRINT.theme.surface }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight">{chart.title}</h3>
          {chart.subtitle && <p className="text-[11px] opacity-55">{chart.subtitle}</p>}
        </div>
        {canFilter && (
          <div className={\`inline-flex rounded-md border p-0.5 \${isDark ? 'border-white/[0.08] bg-white/[0.02]' : 'border-zinc-200 bg-zinc-100'}\`}>
            {(['3A', '6A', '1Y'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={\`rounded px-2 py-0.5 text-[10px] font-medium \${period === p ? (isDark ? 'bg-white/[0.12] text-white' : 'bg-white text-zinc-900 shadow-xs') : 'opacity-55'}\`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="h-[260px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          {chart.type === 'area' ? (
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip isDark={isDark} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {chart.series.map((s) => (
                <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} fill={s.color} fillOpacity={0.2} strokeWidth={2.4} />
              ))}
            </AreaChart>
          ) : chart.type === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip isDark={isDark} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {chart.series.map((s) => (
                <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.5} dot={{ r: 3.5 }} />
              ))}
            </LineChart>
          ) : chart.type === 'composed' ? (
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              {chart.series.length > 1 && (
                <YAxis yAxisId="right" orientation="right" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              )}
              <Tooltip content={<CustomTooltip isDark={isDark} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {chart.series.map((s, idx) =>
                idx === 0 ? (
                  <Bar key={s.key} yAxisId="left" dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={34} />
                ) : (
                  <Line key={s.key} yAxisId="right" type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.5} />
                )
              )}
            </ComposedChart>
          ) : chart.type === 'pie' ? (
            <PieChart>
              <Tooltip content={<CustomTooltip isDark={isDark} />} />
              <Pie data={chart.data} dataKey={chart.series[0]?.key || 'value'} nameKey={chart.xKey} innerRadius={58} outerRadius={92} paddingAngle={3}>
                {chart.data.map((_, i) => (
                  <Cell key={i} fill={palette[i % palette.length]} />
                ))}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
              <XAxis dataKey={chart.xKey} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip isDark={isDark} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {chart.series.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={34} />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const DataTableCard: React.FC<{ table: TableSpec; isDark: boolean }> = ({ table, isDark }) => {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    let list = q
      ? table.rows.filter((r) =>
          Object.values(r).some((v) => String(v ?? '').toLocaleLowerCase('tr-TR').includes(q))
        )
      : table.rows;
    if (sortKey) {
      list = [...list].sort((a, b) => {
        const cmp = String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? ''), 'tr');
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return list;
  }, [query, sortDir, sortKey, table.rows]);

  return (
    <div
      className={\`rounded-2xl border p-4 \${isDark ? 'border-white/10' : 'border-slate-200 shadow-sm'}\`}
      style={{ backgroundColor: APP_BLUEPRINT.theme.surface }}
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold">{table.title}</h3>
          {table.subtitle && <p className="text-xs opacity-60">{table.subtitle}</p>}
        </div>
        {table.searchable !== false && (
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ara..."
              className={\`w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs outline-none \${
                isDark ? 'border-white/10 bg-white/5 text-slate-100' : 'border-slate-200 bg-slate-50 text-slate-900'
              }\`}
            />
          </div>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-xs">
          <thead>
            <tr className={\`border-b \${isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'}\`}>
              {table.columns.map((col) => (
                <th key={col.key} className="whitespace-nowrap px-3 py-2.5 text-left font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortKey === col.key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                      else {
                        setSortKey(col.key);
                        setSortDir('asc');
                      }
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    {col.label}
                    <ArrowUpDown className="h-3 w-3 opacity-50" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr
                key={idx}
                className={\`border-b last:border-b-0 \${isDark ? 'border-white/5 hover:bg-white/[0.03]' : 'border-slate-100 hover:bg-slate-50'}\`}
              >
                {table.columns.map((col) => {
                  const val = String(row[col.key] ?? '');
                  return (
                    <td key={col.key} className="whitespace-nowrap px-3 py-2.5">
                      {col.isBadge ? (
                        <span className={\`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold \${badgeClass(val, isDark)}\`}>
                          {val}
                        </span>
                      ) : (
                        val
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

function BlueprintDashboard() {
  const { theme, pages } = APP_BLUEPRINT;
  const isDark = theme.mode === 'dark';
  const [activePageId, setActivePageId] = useState(pages[0]?.id || '');
  const [customRows, setCustomRows] = useState<Record<string, Record<string, string | number>[]>>({});
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];
  const initials = APP_BLUEPRINT.appName
    .split(/\\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const mergedTable = activePage?.table
    ? { ...activePage.table, rows: [...(customRows[activePage.id] || []), ...activePage.table.rows] }
    : undefined;

  const visibleAlerts = (activePage?.alerts || []).filter((a) => !dismissedAlerts.includes(a.id));

  const openQuickAction = () => {
    if (!activePage?.quickAction) return;
    const init: Record<string, string> = {};
    activePage.quickAction.fields.forEach((f) => {
      init[f.name] = f.type === 'select' && f.options?.length ? f.options[0] : '';
    });
    setFormValues(init);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePage?.quickAction) return;
    const row: Record<string, string | number> = {};
    activePage.table?.columns.forEach((col, i) => {
      row[col.key] = i === 0 ? \`YEN-\${Math.floor(1000 + Math.random() * 9000)}\` : '—';
    });
    activePage.quickAction.fields.forEach((f) => {
      if (formValues[f.name]) {
        row[f.name] = f.name === 'tonaj' || f.name === 'yuk' ? \`\${formValues[f.name]} ton\` : formValues[f.name];
      }
    });
    setCustomRows((prev) => ({ ...prev, [activePage.id]: [row, ...(prev[activePage.id] || [])] }));
    setDrawerOpen(false);
    setToast(\`"\${activePage.quickAction.label}" kaydedildi.\`);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: theme.background, color: theme.text }}>
      {/* Desktop Sidebar */}
      <aside className={\`hidden w-56 shrink-0 flex-col border-r md:flex \${isDark ? 'border-white/[0.07] bg-[#0f0f12]' : 'border-zinc-200 bg-white'}\`}>
        <div className={\`flex h-12 items-center gap-2.5 border-b px-4 \${isDark ? 'border-white/[0.07]' : 'border-zinc-200'}\`}>
          <div
            className="flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold text-white"
            style={{ backgroundColor: theme.primary }}
          >
            {initials}
          </div>
          <p className="truncate text-[13px] font-semibold tracking-tight">{APP_BLUEPRINT.appName}</p>
        </div>
        <nav className="flex-1 space-y-0.5 p-2.5">
          {pages.map((p) => {
            const Icon = PAGE_ICONS[p.icon] || LayoutDashboard;
            const active = p.id === activePage?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePageId(p.id)}
                className={\`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors \${
                  active
                    ? isDark
                      ? 'bg-white/[0.08] text-white'
                      : 'bg-zinc-100 text-zinc-950'
                    : isDark
                      ? 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                      : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                }\`}
              >
                <span style={active ? { color: theme.primary } : undefined}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{p.navLabel}</span>
              </button>
            );
          })}
        </nav>
        {hasFirebaseConfig && (
          <div className={\`border-t px-4 py-3 text-[11px] opacity-65 \${isDark ? 'border-white/[0.07]' : 'border-zinc-200'}\`}>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.accent }} />
              <span>Firebase</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className={\`flex h-12 shrink-0 items-center justify-between gap-3 border-b px-5 \${isDark ? 'border-white/[0.07]' : 'border-zinc-200 bg-white'}\`}>
          <h1 className="truncate text-[15px] font-semibold tracking-tight">{activePage?.title}</h1>
          {activePage?.quickAction && (
            <button
              type="button"
              onClick={openQuickAction}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: theme.primary }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{activePage.quickAction.label}</span>
            </button>
          )}
        </header>

        <main className="flex-1 overflow-y-auto p-4 pb-20 md:p-6 md:pb-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage?.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="space-y-5"
            >
              {activePage?.kpis && activePage.kpis.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {activePage.kpis.map((kpi) => {
                    const Icon = KPI_ICONS[kpi.icon] || Activity;
                    const accent = kpi.highlightColor || theme.primary;
                    const TrendIcon = kpi.trend === 'up' ? ArrowUpRight : kpi.trend === 'down' ? ArrowDownRight : Minus;
                    return (
                      <div
                        key={kpi.id}
                        className={\`rounded-2xl border p-4 \${isDark ? 'border-white/10' : 'border-slate-200 shadow-sm'}\`}
                        style={{ backgroundColor: theme.surface }}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs opacity-65">{kpi.label}</p>
                            <p className="mt-1 text-2xl font-bold tabular-nums">{kpi.value}</p>
                          </div>
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: \`\${accent}22\`, color: accent }}>
                            <Icon className="h-4 w-4" />
                          </div>
                        </div>
                        <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                          <TrendIcon className="h-3 w-3" />
                          {kpi.delta}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {activePage?.charts && activePage.charts.length > 0 && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {activePage.charts.map((chart) => (
                    <ChartCard
                      key={chart.id}
                      chart={chart}
                      isDark={isDark}
                      primary={theme.primary}
                      secondary={theme.secondary}
                      accent={theme.accent}
                    />
                  ))}
                </div>
              )}

              {activePage?.alerts && activePage.alerts.length > 0 && (
                <div
                  className={\`rounded-2xl border p-4 \${isDark ? 'border-white/10' : 'border-slate-200 shadow-sm'}\`}
                  style={{ backgroundColor: theme.surface }}
                >
                  <h3 className="mb-3 text-sm font-semibold">Uyarılar & Bildirimler</h3>
                  <div className="space-y-2">
                    {visibleAlerts.map((alert) => {
                      const st = alertStyle(alert.severity, isDark);
                      const AIcon = st.icon;
                      return (
                        <div key={alert.id} className={\`flex items-start justify-between gap-3 rounded-xl border p-3 \${st.cls}\`}>
                          <div className="flex items-start gap-2.5">
                            <AIcon className="mt-0.5 h-4 w-4 shrink-0" />
                            <div>
                              <p className="text-xs font-semibold">{alert.title}</p>
                              <p className="text-xs opacity-80">{alert.description}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDismissedAlerts((prev) => [...prev, alert.id])}
                            className="rounded p-1 opacity-70 hover:opacity-100"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {mergedTable && <DataTableCard table={mergedTable} isDark={isDark} />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className={\`fixed bottom-0 left-0 right-0 flex items-center justify-around border-t py-2 md:hidden \${isDark ? 'border-white/10 bg-slate-950/95' : 'border-slate-200 bg-white/95'}\`}>
          {pages.slice(0, 5).map((p) => {
            const Icon = PAGE_ICONS[p.icon] || LayoutDashboard;
            const active = p.id === activePage?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePageId(p.id)}
                className="flex flex-col items-center gap-0.5 text-[10px] font-medium"
                style={active ? { color: theme.primary } : undefined}
              >
                <Icon className="h-4 w-4" />
                <span>{p.navLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Quick Action Drawer */}
      <AnimatePresence>
        {drawerOpen && activePage?.quickAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.form
              initial={{ x: 60 }}
              animate={{ x: 0 }}
              exit={{ x: 60 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmit}
              className={\`flex h-full w-full max-w-sm flex-col border-l p-5 shadow-2xl \${isDark ? 'border-white/15 bg-slate-950 text-slate-100' : 'border-slate-200 bg-white text-slate-900'}\`}
            >
              <div className="mb-4 flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold">{activePage.quickAction.label}</h3>
                  <p className="mt-0.5 text-xs opacity-65">{activePage.quickAction.description}</p>
                </div>
                <button type="button" onClick={() => setDrawerOpen(false)} className="rounded p-1 hover:bg-white/10">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto">
                {activePage.quickAction.fields.map((f) => (
                  <label key={f.name} className="block space-y-1">
                    <span className="text-xs font-medium opacity-80">{f.label}</span>
                    {f.type === 'select' ? (
                      <select
                        value={formValues[f.name] || ''}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        className={\`w-full rounded-xl border px-3 py-2 text-xs \${isDark ? 'border-white/15 bg-slate-900' : 'border-slate-300 bg-white'}\`}
                      >
                        {(f.options || []).map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={f.type}
                        placeholder={f.placeholder}
                        value={formValues[f.name] || ''}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        className={\`w-full rounded-xl border px-3 py-2 text-xs \${isDark ? 'border-white/15 bg-slate-900' : 'border-slate-300 bg-white'}\`}
                      />
                    )}
                  </label>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => setDrawerOpen(false)} className="flex-1 rounded-xl border border-white/15 py-2 text-xs">
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-lg py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: theme.primary }}
                >
                  {activePage.quickAction.buttonText}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-500/40 bg-emerald-950 px-4 py-2.5 text-xs font-medium text-emerald-100 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  if (APP_BLUEPRINT.renderMode === 'sandbox' && APP_BLUEPRINT.customHtmlOverlay) {
    return (
      <div className="h-screen w-screen overflow-hidden" style={{ backgroundColor: APP_BLUEPRINT.theme.background }}>
        <iframe
          title={APP_BLUEPRINT.appName}
          sandbox="allow-scripts"
          srcDoc={APP_BLUEPRINT.customHtmlOverlay}
          className="block h-full w-full border-0"
        />
      </div>
    );
  }
  return <BlueprintDashboard />;
}
`;

  const readmeMd = `# ${blueprint.appName} — ${blueprint.sector}

${blueprint.tagline}

Bu web uygulaması **PitchForge Studio** tarafından onaylanan tasarım spesifikasyonundan üretilmiştir.

## Kurulum ve Çalıştırma

### macOS / Linux / Git Bash
\`\`\`bash
npm install
npm run dev
\`\`\`

### Windows PowerShell 5.1
\`\`\`powershell
npm.cmd install; npm.cmd run dev
\`\`\`

Tarayıcınızda \`http://localhost:5173\` adresini açın.

## Production Build

\`\`\`bash
npm run build
\`\`\`

Windows PowerShell 5.1:
\`\`\`powershell
npm.cmd run build
\`\`\`

Derlenen dosyalar \`dist/\` klasöründe oluşturulur.

## Firebase Yapılandırması ve Yayınlama

1. \`.env.example\` dosyasını \`.env\` olarak kopyalayıp Firebase proje bilgilerinizi girin.
2. Firebase CLI ile oturum açın ve yayınlayın:

\`\`\`bash
npm install -g firebase-tools
firebase login
firebase deploy
\`\`\`

Windows PowerShell 5.1:
\`\`\`powershell
npm.cmd run build; npx.cmd firebase deploy
\`\`\`

## Öne Çıkan Özellikler

${blueprint.featuresSummary.map((item) => `- ${item}`).join('\n')}
`;

  return {
    'package.json': packageJson,
    'index.html': indexHtml,
    'vite.config.ts': viteConfigTs,
    'tsconfig.json': tsconfigJson,
    'tsconfig.node.json': tsconfigNodeJson,
    'firebase.json': firebaseJson,
    '.env.example': envExample,
    'src/index.css': indexCss,
    'src/vite-env.d.ts': viteEnvDts,
    'src/firebase.ts': firebaseTs,
    'src/services/sapODataAdapter.ts': sapODataAdapterTs,
    'src/blueprint.ts': blueprintTs,
    'src/main.tsx': mainTsx,
    'src/App.tsx': appTsx,
    'README.md': readmeMd,
  };
}
