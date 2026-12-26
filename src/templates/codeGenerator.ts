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

export type FrontendStack = 'react' | 'angular' | 'vue' | 'nextjs' | 'flutter';
export type BackendStack = 'none' | 'java-spring' | 'dotnet' | 'nodejs' | 'sap-cap';

export interface ExportStackOptions {
  frontend: FrontendStack;
  backend: BackendStack;
  customPrompt?: string;
  firebaseConfig?: FirebaseConfig | null;
}

function isExportStackOptions(
  val: FirebaseConfig | ExportStackOptions | null | undefined
): val is ExportStackOptions {
  return Boolean(val && typeof val === 'object' && 'frontend' in val && 'backend' in val);
}

function generateReactFrontend(
  blueprint: AppBlueprint,
  firebaseConfig?: FirebaseConfig | null,
  hasBackend = false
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
  plugins: [react(), tailwindcss()],${
    hasBackend
      ? `
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },`
      : ''
  }
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('firebase') || id.includes('@firebase')) return 'firebase';
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('\\\\react\\\\')) {
            return 'react-vendor';
          }
          ${
            blueprint.renderMode === 'sandbox'
              ? ''
              : `if (id.includes('recharts') || id.includes('d3-')) return 'recharts';
          if (id.includes('framer-motion')) return 'framer-motion';
          if (id.includes('lucide-react')) return 'lucide-react';`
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

  const envExample = `VITE_API_MODE=mock
VITE_API_BASE_URL=${hasBackend ? '/api' : ''}
VITE_SAP_ODATA_URL=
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

  const appTsx = `import React, { useEffect, useMemo, useState } from 'react';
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
import { fetchInitialData } from './services/dataService';
import { injectAppData } from './utils/injectAppData';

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

function SandboxHost() {
  const [srcDoc, setSrcDoc] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchInitialData()
      .then((response) => {
        if (!active) return;
        const baseHtml = APP_BLUEPRINT.customHtmlOverlay || '';
        setSrcDoc(injectAppData(baseHtml, response.data.rawAppData));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Veri yüklenemedi');
      });
    return () => {
      active = false;
    };
  }, []);

  if (errorMsg) {
    return (
      <div
        className="flex h-screen w-screen items-center justify-center p-6 text-sm"
        style={{ backgroundColor: APP_BLUEPRINT.theme.background, color: APP_BLUEPRINT.theme.text }}
      >
        <div className="max-w-md rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-200">
          {errorMsg}
        </div>
      </div>
    );
  }

  if (!srcDoc) {
    return (
      <div
        className="flex h-screen w-screen items-center justify-center"
        style={{ backgroundColor: APP_BLUEPRINT.theme.background, color: APP_BLUEPRINT.theme.text }}
      >
        <div className="flex items-center gap-2.5 text-xs opacity-70">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-current" />
          <span>Yükleniyor…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden" style={{ backgroundColor: APP_BLUEPRINT.theme.background }}>
      <iframe
        title={APP_BLUEPRINT.appName}
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        className="block h-full w-full border-0"
      />
    </div>
  );
}

export default function App() {
  if (APP_BLUEPRINT.renderMode === 'sandbox' && APP_BLUEPRINT.customHtmlOverlay) {
    return <SandboxHost />;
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
    ...generateSharedWebDataLayer(blueprint, 'vite', hasBackend),
    'src/blueprint.ts': blueprintTs,
    'src/main.tsx': mainTsx,
    'src/App.tsx': appTsx,
    'README.md': readmeMd,
  };
}

function generateAngularFrontend(blueprint: AppBlueprint, hasBackend = false): Record<string, string> {
  const pkgName = toPackageSlug(blueprint.appName);
  const safeTitle = escapeHtml(`${blueprint.appName} — ${blueprint.sector}`);
  const prototypeHtml =
    blueprint.customHtmlOverlay ||
    `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /><title>${safeTitle}</title></head><body style="font-family:system-ui,sans-serif;padding:24px"><h1>${safeTitle}</h1><p>${escapeHtml(blueprint.tagline)}</p></body></html>`;

  const packageJson = JSON.stringify(
    {
      name: pkgName,
      version: '1.0.0',
      private: true,
      scripts: {
        start: 'ng serve',
        build: 'ng build',
        watch: 'ng build --watch --configuration development',
      },
      dependencies: {
        '@angular/animations': '^19.1.0',
        '@angular/common': '^19.1.0',
        '@angular/compiler': '^19.1.0',
        '@angular/core': '^19.1.0',
        '@angular/forms': '^19.1.0',
        '@angular/platform-browser': '^19.1.0',
        '@angular/router': '^19.1.0',
        rxjs: '~7.8.0',
        tslib: '^2.8.0',
        'zone.js': '~0.15.0',
      },
      devDependencies: {
        '@angular-devkit/build-angular': '^19.1.0',
        '@angular/cli': '^19.1.0',
        '@angular/compiler-cli': '^19.1.0',
        typescript: '~5.7.2',
      },
    },
    null,
    2
  );

  const angularJson = JSON.stringify(
    {
      $schema: './node_modules/@angular/cli/lib/config/schema.json',
      version: 1,
      newProjectRoot: 'projects',
      projects: {
        [pkgName]: {
          projectType: 'application',
          root: '',
          sourceRoot: 'src',
          prefix: 'app',
          architect: {
            build: {
              builder: '@angular-devkit/build-angular:application',
              options: {
                outputPath: 'dist',
                index: 'src/index.html',
                browser: 'src/main.ts',
                polyfills: ['zone.js'],
                tsConfig: 'tsconfig.json',
                assets: [],
                styles: [],
                scripts: [],
              },
              configurations: {
                development: {
                  fileReplacements: [
                    {
                      replace: 'src/environments/environment.ts',
                      with: 'src/environments/environment.development.ts',
                    },
                  ],
                },
              },
            },
            serve: {
              builder: '@angular-devkit/build-angular:dev-server',
              options: {
                buildTarget: `${pkgName}:build`,
                ...(hasBackend ? { proxyConfig: 'proxy.conf.json' } : {}),
              },
              configurations: {
                development: { buildTarget: `${pkgName}:build:development` },
              },
              defaultConfiguration: 'development',
            },
          },
        },
      },
    },
    null,
    2
  );

  const tsconfigJson = JSON.stringify(
    {
      compileOnSave: false,
      compilerOptions: {
        strict: true,
        target: 'ES2022',
        module: 'ES2022',
        moduleResolution: 'bundler',
        experimentalDecorators: true,
        skipLibCheck: true,
        useDefineForClassFields: false,
        lib: ['ES2022', 'dom'],
      },
      include: ['src/**/*.ts'],
    },
    null,
    2
  );

  const indexHtml = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>html, body { height: 100%; margin: 0; overflow: hidden; }</style>
  </head>
  <body>
    <app-root></app-root>
  </body>
</html>
`;

  const mainTs = `import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [provideHttpClient()],
}).catch((err) => console.error(err));
`;

  const appComponentTs = `import { Component, OnInit, inject, signal } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { SapODataService } from './services/sap-odata.service';
import { DataService } from './core/data.service';
import { injectAppData } from './core/inject-app-data';

const PROTOTYPE_HTML = ${JSON.stringify(prototypeHtml)};

@Component({
  selector: 'app-root',
  standalone: true,
  template: \`
    <div style="height: 100vh; width: 100vw; overflow: hidden; background: ${blueprint.theme.background}; color: ${blueprint.theme.text};">
      @if (safeSrcDoc()) {
        <iframe
          title=${JSON.stringify(blueprint.appName)}
          sandbox="allow-scripts"
          [srcdoc]="safeSrcDoc()"
          style="display: block; width: 100%; height: 100%; border: 0;"
        ></iframe>
      } @else {
        <div style="height:100%;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;font-size:13px;opacity:0.7;">
          Yükleniyor…
        </div>
      }
    </div>
  \`,
})
export class AppComponent implements OnInit {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly sapService = inject(SapODataService);
  private readonly dataService = inject(DataService);
  readonly safeSrcDoc = signal<SafeHtml | null>(null);

  ngOnInit(): void {
    this.sapService.checkHealth().subscribe();
    this.dataService.fetchInitialData().subscribe({
      next: (res) => {
        const hydrated = injectAppData(PROTOTYPE_HTML, res.data.rawAppData);
        this.safeSrcDoc.set(this.sanitizer.bypassSecurityTrustHtml(hydrated));
      },
      error: () => {
        this.safeSrcDoc.set(this.sanitizer.bypassSecurityTrustHtml(PROTOTYPE_HTML));
      },
    });
  }
}
`;

  const sapServiceTs = `import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface SapOrderPayload {
  customerCode: string;
  plant: string;
  items: { material: string; quantity: number; unit: string }[];
}

export interface SapOrderResult {
  documentNumber: string;
  status: 'CREATED' | 'BLOCKED_CREDIT';
  source: 'live-odata' | 'mock';
}

export interface SapHealthStatus {
  connected: boolean;
  system: string;
}

@Injectable({ providedIn: 'root' })
export class SapODataService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api/sap';

  checkHealth(): Observable<SapHealthStatus> {
    return this.http.get<SapHealthStatus>(\`\${this.apiBase}/health\`).pipe(
      catchError(() => of({ connected: false, system: '${blueprint.integration || 'SAP S/4HANA'} (Mock)' }))
    );
  }

  getAtpStock(material: string, plant = '1000'): Observable<{ material: string; plant: string; availableQty: number }> {
    return this.http
      .get<{ material: string; plant: string; availableQty: number }>(
        \`\${this.apiBase}/atp?material=\${encodeURIComponent(material)}&plant=\${encodeURIComponent(plant)}\`
      )
      .pipe(catchError(() => of({ material, plant, availableQty: 120 })));
  }

  createOrder(payload: SapOrderPayload): Observable<SapOrderResult> {
    return this.http.post<SapOrderResult>(\`\${this.apiBase}/orders\`, payload).pipe(
      catchError(() =>
        of({
          documentNumber: 'SO-4500089412',
          status: 'CREATED' as const,
          source: 'mock' as const,
        })
      )
    );
  }
}
`;

  const angularEnvFiles: Record<string, string> = {
    'src/environments/environment.ts': `export const environment = {
  production: true,
  apiMode: 'live' as 'mock' | 'live',
  apiBaseUrl: '${hasBackend ? '/api' : ''}',
  sapODataUrl: '',
};
`,
    'src/environments/environment.development.ts': `export const environment = {
  production: false,
  apiMode: 'mock' as 'mock' | 'live',
  apiBaseUrl: '${hasBackend ? '/api' : ''}',
  sapODataUrl: '',
};
`,
    'src/app/core/data.service.ts': `import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import type { EntityRecord, HydrationPayload, ServiceResponse } from '../../types/models';
import { MOCK_HYDRATION_PAYLOAD, MOCK_RECORDS } from '../../data/mockData';

@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = environment.apiBaseUrl.trim().replace(/\\/+$/, '');
  private readonly isLive: boolean;

  constructor() {
    if (environment.apiMode === 'live' && !this.apiBase) {
      console.warn('[TasarlayaNTT] environment.apiMode="live" ancak apiBaseUrl boş; mock veriye düşülüyor.');
    }
    this.isLive = environment.apiMode === 'live' && Boolean(this.apiBase);
  }

  private authHeaders(): HttpHeaders {
    // Replace with real OAuth2 / Bearer token provider when going live.
    return new HttpHeaders({ 'Content-Type': 'application/json', Accept: 'application/json' });
  }

  fetchInitialData(): Observable<ServiceResponse<HydrationPayload>> {
    if (!this.isLive) {
      return of({ data: MOCK_HYDRATION_PAYLOAD, source: 'mock', latencyMs: 0 });
    }
    return this.http
      .get<HydrationPayload>(\`\${this.apiBase}/bootstrap\`, { headers: this.authHeaders() })
      .pipe(
        map((data) => {
          const incomingRaw = (data.rawAppData || {}) as unknown as Record<string, unknown>;
          const missing = Object.keys(MOCK_HYDRATION_PAYLOAD.rawAppData).filter((k) => !(k in incomingRaw));
          if (missing.length > 0) {
            console.warn(\`[TasarlayaNTT] /bootstrap rawAppData eksik alanlar (\${missing.join(', ')}); mock alanlarla birleştiriliyor.\`);
          }
          return {
            data: {
              ...data,
              rawAppData: { ...MOCK_HYDRATION_PAYLOAD.rawAppData, ...incomingRaw } as HydrationPayload['rawAppData'],
            },
            source: 'live' as const,
            latencyMs: 0,
          };
        })
      );
  }

  listRecords(): Observable<ServiceResponse<EntityRecord[]>> {
    if (!this.isLive) {
      return of({ data: MOCK_RECORDS, source: 'mock', latencyMs: 0 });
    }
    return this.http
      .get<EntityRecord[]>(\`\${this.apiBase}/records\`, { headers: this.authHeaders() })
      .pipe(map((data) => ({ data, source: 'live' as const, latencyMs: 0 })));
  }

  createRecord(input: Omit<EntityRecord, 'id'>): Observable<ServiceResponse<EntityRecord>> {
    if (!this.isLive) {
      return of({
        data: { ...input, id: \`MOCK-\${Math.floor(1000 + Math.random() * 9000)}\` },
        source: 'mock',
        latencyMs: 0,
      });
    }
    return this.http
      .post<EntityRecord>(\`\${this.apiBase}/records\`, input, { headers: this.authHeaders() })
      .pipe(map((data) => ({ data, source: 'live' as const, latencyMs: 0 })));
  }

  updateRecord(id: string, patch: Partial<EntityRecord>): Observable<ServiceResponse<EntityRecord>> {
    if (!this.isLive) {
      const existing = MOCK_RECORDS.find((r) => r.id === id) || {
        id,
        title: patch.title || id,
        status: patch.status || 'Updated',
        payload: patch.payload || {},
      };
      return of({ data: { ...existing, ...patch, id }, source: 'mock', latencyMs: 0 });
    }
    return this.http
      .patch<EntityRecord>(\`\${this.apiBase}/records/\${encodeURIComponent(id)}\`, patch, {
        headers: this.authHeaders(),
      })
      .pipe(map((data) => ({ data, source: 'live' as const, latencyMs: 0 })));
  }

  syncExternalSystem(): Observable<ServiceResponse<{ ok: boolean; syncedAt: string }>> {
    if (!this.isLive) {
      return of({ data: { ok: true, syncedAt: new Date().toISOString() }, source: 'mock', latencyMs: 0 });
    }
    return this.http
      .post<{ ok: boolean; syncedAt: string }>(\`\${this.apiBase}/sync\`, {}, { headers: this.authHeaders() })
      .pipe(map((data) => ({ data, source: 'live' as const, latencyMs: 0 })));
  }
}
`,
    'src/app/core/inject-app-data.ts': buildInjectAppDataTs(),
  };

  if (hasBackend) {
    angularEnvFiles['proxy.conf.json'] = JSON.stringify(
      {
        '/api': {
          target: 'http://localhost:8080',
          secure: false,
          changeOrigin: true,
        },
      },
      null,
      2
    );
  }

  const sharedData = generateSharedWebDataLayer(blueprint, 'angular', hasBackend);
  delete sharedData['src/services/dataService.ts'];
  delete sharedData['src/utils/injectAppData.ts'];

  return {
    'package.json': packageJson,
    'angular.json': angularJson,
    'tsconfig.json': tsconfigJson,
    'src/index.html': indexHtml,
    'src/main.ts': mainTs,
    'src/app/app.component.ts': appComponentTs,
    'src/app/services/sap-odata.service.ts': sapServiceTs,
    ...angularEnvFiles,
    ...sharedData,
  };
}

function generateVueFrontend(blueprint: AppBlueprint, hasBackend = false): Record<string, string> {
  const pkgName = toPackageSlug(blueprint.appName);
  const safeTitle = escapeHtml(`${blueprint.appName} — ${blueprint.sector}`);
  const prototypeHtml =
    blueprint.customHtmlOverlay ||
    `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /><title>${safeTitle}</title></head><body style="font-family:system-ui,sans-serif;padding:24px"><h1>${safeTitle}</h1><p>${escapeHtml(blueprint.tagline)}</p></body></html>`;

  const packageJson = JSON.stringify(
    {
      name: pkgName,
      version: '1.0.0',
      private: true,
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'vite build',
        preview: 'vite preview',
      },
      dependencies: {
        vue: '^3.5.13',
      },
      devDependencies: {
        '@vitejs/plugin-vue': '^5.2.1',
        typescript: '^5.7.3',
        vite: '^6.1.0',
      },
    },
    null,
    2
  );

  const viteConfigTs = `import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],${
    hasBackend
      ? `
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },`
      : ''
  }
});
`;

  const indexHtml = `<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <style>html, body, #app { height: 100%; margin: 0; overflow: hidden; }</style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`;

  const mainTs = `import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
`;

  const appVue = `<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { checkSapHealth } from './services/sapODataService';
import { fetchInitialData } from './services/dataService';
import { injectAppData } from './utils/injectAppData';

const appTitle = ${JSON.stringify(blueprint.appName)};
const prototypeHtml = ${JSON.stringify(prototypeHtml)};
const hydratedSrcDoc = ref<string | null>(null);

onMounted(async () => {
  void checkSapHealth();
  try {
    const response = await fetchInitialData();
    hydratedSrcDoc.value = injectAppData(prototypeHtml, response.data.rawAppData);
  } catch {
    hydratedSrcDoc.value = prototypeHtml;
  }
});
</script>

<template>
  <div class="frame-root" :style="{ backgroundColor: ${JSON.stringify(blueprint.theme.background)} }">
    <iframe
      v-if="hydratedSrcDoc"
      :title="appTitle"
      sandbox="allow-scripts"
      :srcdoc="hydratedSrcDoc"
      class="frame-view"
    />
    <div v-else class="loading">Yükleniyor…</div>
  </div>
</template>

<style scoped>
.loading {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: system-ui, sans-serif;
  font-size: 13px;
  opacity: 0.7;
}
.frame-root {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}
.frame-view {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}
</style>
`;

  const sapODataServiceTs = `export interface SapOrderPayload {
  customerCode: string;
  plant: string;
  items: { material: string; quantity: number; unit: string }[];
}

export interface SapOrderResult {
  documentNumber: string;
  status: 'CREATED' | 'BLOCKED_CREDIT';
  source: 'live-odata' | 'mock';
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/sap').replace(/\\/+$/, '');

export async function checkSapHealth(): Promise<{ connected: boolean; system: string }> {
  try {
    const res = await fetch(\`\${API_BASE}/health\`);
    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
    return (await res.json()) as { connected: boolean; system: string };
  } catch {
    return { connected: false, system: ${JSON.stringify(`${blueprint.integration || 'SAP S/4HANA'} (Mock)`)} };
  }
}

export async function createSapOrder(payload: SapOrderPayload): Promise<SapOrderResult> {
  const res = await fetch(\`\${API_BASE}/orders\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(\`SAP sipariş hatası: HTTP \${res.status}\`);
  return (await res.json()) as SapOrderResult;
}
`;

  return {
    'package.json': packageJson,
    'vite.config.ts': viteConfigTs,
    'index.html': indexHtml,
    'src/main.ts': mainTs,
    'src/App.vue': appVue,
    'src/services/sapODataService.ts': sapODataServiceTs,
    ...generateSharedWebDataLayer(blueprint, 'vite', hasBackend),
  };
}

function generateNextJsFrontend(blueprint: AppBlueprint, hasBackend = false): Record<string, string> {
  const pkgName = toPackageSlug(blueprint.appName);
  const prototypeHtml =
    blueprint.customHtmlOverlay ||
    `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /></head><body style="font-family:system-ui,sans-serif;padding:24px"><h1>${escapeHtml(blueprint.appName)}</h1><p>${escapeHtml(blueprint.tagline)}</p></body></html>`;

  const packageJson = JSON.stringify(
    {
      name: pkgName,
      version: '1.0.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
      },
      dependencies: {
        next: '^15.1.6',
        react: '^19.0.0',
        'react-dom': '^19.0.0',
      },
      devDependencies: {
        '@types/node': '^22.10.0',
        '@types/react': '^19.0.8',
        '@types/react-dom': '^19.0.3',
        typescript: '^5.7.3',
      },
    },
    null,
    2
  );

  const nextConfigMjs = `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,${
    hasBackend
      ? `
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8080/api/:path*',
      },
    ];
  },`
      : ''
  }
};

export default nextConfig;
`;

  const tsconfigJson = JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'preserve',
        incremental: true,
        plugins: [{ name: 'next' }],
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    },
    null,
    2
  );

  const layoutTsx = `import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: ${JSON.stringify(`${blueprint.appName} — ${blueprint.sector}`)},
  description: ${JSON.stringify(blueprint.tagline)},
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body style={{ margin: 0, height: '100vh', overflow: 'hidden' }}>{children}</body>
    </html>
  );
}
`;

  const pageTsx = `'use client';

import { useEffect, useState } from 'react';
import { fetchInitialData } from '../services/dataService';
import { injectAppData } from '../utils/injectAppData';

const PROTOTYPE_HTML = ${JSON.stringify(prototypeHtml)};

export default function Page() {
  const [srcDoc, setSrcDoc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchInitialData()
      .then((res) => {
        if (active) setSrcDoc(injectAppData(PROTOTYPE_HTML, res.data.rawAppData));
      })
      .catch(() => {
        if (active) setSrcDoc(PROTOTYPE_HTML);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: ${JSON.stringify(blueprint.theme.background)} }}>
      {srcDoc ? (
        <iframe
          title=${JSON.stringify(blueprint.appName)}
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          style={{ display: 'block', width: '100%', height: '100%', border: 0 }}
        />
      ) : (
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui, sans-serif', fontSize: 13, opacity: 0.7 }}>
          Yükleniyor…
        </div>
      )}
    </main>
  );
}
`;

  const sapAdapterTs = `export interface SapOrderPayload {
  customerCode: string;
  plant: string;
  items: { material: string; quantity: number; unit: string }[];
}

const SAP_BASE = (process.env.NEXT_PUBLIC_SAP_ODATA_URL || '').trim().replace(/\\/+$/, '');

export async function createSapSalesOrder(payload: SapOrderPayload) {
  if (!SAP_BASE) {
    return { documentNumber: 'SO-4500089412', status: 'CREATED' as const, source: 'mock' as const };
  }
  const res = await fetch(\`\${SAP_BASE}/API_SALES_ORDER_SRV/A_SalesOrder\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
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
  if (!res.ok) throw new Error(\`SAP OData error: HTTP \${res.status}\`);
  return res.json();
}
`;

  return {
    'package.json': packageJson,
    'next.config.mjs': nextConfigMjs,
    'tsconfig.json': tsconfigJson,
    'src/app/layout.tsx': layoutTsx,
    'src/app/page.tsx': pageTsx,
    'src/lib/sapODataAdapter.ts': sapAdapterTs,
    ...generateSharedWebDataLayer(blueprint, 'nextjs', hasBackend),
  };
}

function generateFlutterFrontend(blueprint: AppBlueprint): Record<string, string> {
  const pkgName = toPackageSlug(blueprint.appName).replace(/-/g, '_');
  const prototypeHtml =
    blueprint.customHtmlOverlay ||
    `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="font-family:system-ui,sans-serif;padding:24px"><h1>${escapeHtml(blueprint.appName)}</h1><p>${escapeHtml(blueprint.tagline)}</p></body></html>`;

  const pubspecYaml = `name: ${pkgName}
description: ${JSON.stringify(blueprint.tagline)}
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.4.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  http: ^1.2.2
  webview_flutter: ^4.10.0

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^5.0.0

flutter:
  uses-material-design: true
  assets:
    - assets/prototype.html
`;

  const mainDart = `import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:webview_flutter/webview_flutter.dart';

void main() {
  runApp(const TasarlayaNttApp());
}

class TasarlayaNttApp extends StatelessWidget {
  const TasarlayaNttApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '${blueprint.appName.replace(/'/g, "\\'")}',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF${blueprint.theme.primary.replace('#', '').slice(0, 6).padEnd(6, '0')}),
        useMaterial3: true,
      ),
      home: const PrototypeWebViewScreen(),
    );
  }
}

class PrototypeWebViewScreen extends StatefulWidget {
  const PrototypeWebViewScreen({super.key});

  @override
  State<PrototypeWebViewScreen> createState() => _PrototypeWebViewScreenState();
}

class _PrototypeWebViewScreenState extends State<PrototypeWebViewScreen> {
  late final WebViewController _controller;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted);
    _loadPrototype();
  }

  Future<void> _loadPrototype() async {
    final html = await rootBundle.loadString('assets/prototype.html');
    await _controller.loadHtmlString(html);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: WebViewWidget(controller: _controller),
      ),
    );
  }
}
`;

  const sapODataDart = `import 'dart:convert';
import 'package:http/http.dart' as http;

class SapODataService {
  SapODataService({this.baseUrl = ''});

  final String baseUrl;

  Future<Map<String, dynamic>> checkAtpStock(String material, {String plant = '1000'}) async {
    if (baseUrl.isEmpty) {
      return {'material': material, 'plant': plant, 'availableQty': 120, 'source': 'mock'};
    }
    final uri = Uri.parse(
      '\$baseUrl/API_MATERIAL_STOCK_SRV/A_MatlStkInAcctMod?\$filter=Material eq \\'\$material\\' and Plant eq \\'\$plant\\'',
    );
    final response = await http.get(uri, headers: {'Accept': 'application/json'});
    if (response.statusCode != 200) {
      throw Exception('SAP OData ATP hatası: HTTP \${response.statusCode}');
    }
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> createSalesOrder(Map<String, dynamic> payload) async {
    if (baseUrl.isEmpty) {
      return {'documentNumber': 'SO-4500089412', 'status': 'CREATED', 'source': 'mock'};
    }
    final uri = Uri.parse('\$baseUrl/API_SALES_ORDER_SRV/A_SalesOrder');
    final response = await http.post(
      uri,
      headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
      body: jsonEncode(payload),
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('SAP SD sipariş hatası: HTTP \${response.statusCode}');
    }
    return jsonDecode(response.body) as Map<String, dynamic>;
  }
}
`;

  return {
    'pubspec.yaml': pubspecYaml,
    'lib/main.dart': mainDart,
    'lib/services/sap_odata_service.dart': sapODataDart,
    ...generateFlutterDataLayer(blueprint),
    'assets/prototype.html': prototypeHtml,
  };
}

function generateBackendFiles(backend: BackendStack, blueprint: AppBlueprint): Record<string, string> {
  if (backend === 'none') return {};

  const appSlug = toPackageSlug(blueprint.appName);

  if (backend === 'java-spring') {
    const embeddedData = extractEmbeddedAppData(blueprint);
    const seededRecords = buildSeededRecords(blueprint, embeddedData);
    const recordsSeedJava = seededRecords
      .slice(0, 8)
      .map((r) => {
        const payloadEntries = Object.entries(r.payload || {})
          .filter(([, v]) => v !== null && v !== undefined)
          .slice(0, 6)
          .map(([k, v]) => `${JSON.stringify(k)}, ${JSON.stringify(typeof v === 'object' ? JSON.stringify(v) : String(v))}`)
          .join(', ');
        const payloadJava = payloadEntries ? `Map.of(${payloadEntries})` : 'Map.of()';
        return `        new EntityRecordDto(${JSON.stringify(r.id)}, ${JSON.stringify(r.title)}, ${JSON.stringify(r.status)}, ${r.amount ? JSON.stringify(r.amount) : 'null'}, ${payloadJava})`;
      })
      .join(',\n');

    return {
      'backend/pom.xml': `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.4.2</version>
  </parent>
  <groupId>com.ntt</groupId>
  <artifactId>${appSlug}-api</artifactId>
  <version>1.0.0</version>
  <properties>
    <java.version>21</java.version>
  </properties>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>
  </dependencies>
  <build>
    <plugins>
      <plugin>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-maven-plugin</artifactId>
      </plugin>
    </plugins>
  </build>
</project>
`,
      'backend/src/main/java/com/ntt/app/Application.java': `package com.ntt.app;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }
}
`,
      'backend/src/main/java/com/ntt/app/config/CorsConfig.java': `package com.ntt.app.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {
    @Value("\${app.cors.allowed-origins:http://localhost:5173,http://localhost:4200,http://localhost:3000}")
    private String[] allowedOrigins;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*");
    }
}
`,
      'backend/src/main/java/com/ntt/app/dto/AppSummaryDto.java': `package com.ntt.app.dto;

public record AppSummaryDto(
        String appName,
        String clientName,
        String sector,
        String integration,
        String lastSyncedAt
) {}
`,
      'backend/src/main/java/com/ntt/app/dto/EntityRecordDto.java': `package com.ntt.app.dto;

import java.util.Map;

public record EntityRecordDto(
        String id,
        String title,
        String status,
        String amount,
        Map<String, Object> payload
) {}
`,
      'backend/src/main/java/com/ntt/app/dto/HydrationPayloadDto.java': `package com.ntt.app.dto;

import java.util.List;
import java.util.Map;

public record HydrationPayloadDto(
        AppSummaryDto summary,
        List<EntityRecordDto> records,
        Map<String, Object> rawAppData
) {}
`,
      'backend/src/main/java/com/ntt/app/dto/ServiceResponse.java': `package com.ntt.app.dto;

public record ServiceResponse<T>(
        T data,
        String source,
        long latencyMs
) {}
`,
      'backend/src/main/java/com/ntt/app/repository/MockDataRepository.java': `package com.ntt.app.repository;

import com.ntt.app.dto.AppSummaryDto;
import com.ntt.app.dto.EntityRecordDto;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
public class MockDataRepository {
    private final List<EntityRecordDto> records = new ArrayList<>(List.of(
${recordsSeedJava}
    ));

    public AppSummaryDto getSummary() {
        return new AppSummaryDto(
                ${JSON.stringify(blueprint.appName)},
                ${JSON.stringify(blueprint.clientName)},
                ${JSON.stringify(blueprint.sector)},
                ${JSON.stringify(blueprint.integration || 'SAP S/4HANA')},
                Instant.now().toString()
        );
    }

    public List<EntityRecordDto> findAll() {
        return List.copyOf(records);
    }

    public EntityRecordDto create(EntityRecordDto input) {
        String id = (input.id() == null || input.id().isBlank())
                ? "REC-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase()
                : input.id();
        EntityRecordDto saved = new EntityRecordDto(
                id,
                input.title(),
                input.status() == null ? "Aktif" : input.status(),
                input.amount(),
                input.payload() == null ? Map.of() : input.payload()
        );
        records.add(0, saved);
        return saved;
    }

    public Optional<EntityRecordDto> update(String id, EntityRecordDto patch) {
        for (int i = 0; i < records.size(); i++) {
            EntityRecordDto existing = records.get(i);
            if (existing.id().equals(id)) {
                EntityRecordDto updated = new EntityRecordDto(
                        id,
                        patch.title() != null ? patch.title() : existing.title(),
                        patch.status() != null ? patch.status() : existing.status(),
                        patch.amount() != null ? patch.amount() : existing.amount(),
                        patch.payload() != null ? patch.payload() : existing.payload()
                );
                records.set(i, updated);
                return Optional.of(updated);
            }
        }
        return Optional.empty();
    }
}
`,
      'backend/src/main/resources/mock/app-data.json': JSON.stringify(embeddedData, null, 2),
      'backend/src/main/java/com/ntt/app/controller/BootstrapController.java': `package com.ntt.app.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ntt.app.dto.HydrationPayloadDto;
import com.ntt.app.repository.MockDataRepository;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BootstrapController {
    private final MockDataRepository repository;
    private final Map<String, Object> appData;

    public BootstrapController(MockDataRepository repository, ObjectMapper objectMapper) throws IOException {
        this.repository = repository;
        try (InputStream is = new ClassPathResource("mock/app-data.json").getInputStream()) {
            this.appData = objectMapper.readValue(is, new TypeReference<Map<String, Object>>() {});
        }
    }

    @GetMapping("/bootstrap")
    public HydrationPayloadDto bootstrap() {
        return new HydrationPayloadDto(
                repository.getSummary(),
                repository.findAll(),
                appData
        );
    }

    @PostMapping("/sync")
    public Map<String, Object> sync() {
        return Map.of("ok", true, "syncedAt", Instant.now().toString());
    }
}
`,
      'backend/src/main/java/com/ntt/app/controller/RecordController.java': `package com.ntt.app.controller;

import com.ntt.app.dto.EntityRecordDto;
import com.ntt.app.repository.MockDataRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/records")
public class RecordController {
    private final MockDataRepository repository;

    public RecordController(MockDataRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<EntityRecordDto> list() {
        return repository.findAll();
    }

    @PostMapping
    public EntityRecordDto create(@RequestBody EntityRecordDto input) {
        return repository.create(input);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<EntityRecordDto> update(
            @PathVariable String id,
            @RequestBody EntityRecordDto patch) {
        return repository.update(id, patch)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
`,
      'backend/src/main/java/com/ntt/app/controller/SapPortalController.java': `package com.ntt.app.controller;

import com.ntt.app.service.SapODataService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/sap")
public class SapPortalController {
    private final SapODataService sapService;

    public SapPortalController(SapODataService sapService) {
        this.sapService = sapService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return sapService.checkHealth();
    }

    @GetMapping("/atp")
    public Map<String, Object> atp(
            @RequestParam String material,
            @RequestParam(defaultValue = "1000") String plant) {
        return sapService.checkAtpStock(material, plant);
    }

    @PostMapping("/orders")
    public Map<String, Object> createOrder(@RequestBody Map<String, Object> payload) {
        return sapService.createSalesOrder(payload);
    }
}
`,
      'backend/src/main/java/com/ntt/app/service/SapODataService.java': `package com.ntt.app.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

@Service
public class SapODataService {
    @Value("\${sap.odata.base-url:}")
    private String odataBaseUrl;

    public Map<String, Object> checkHealth() {
        boolean live = odataBaseUrl != null && !odataBaseUrl.isBlank();
        return Map.of(
                "connected", live,
                "system", live ? "SAP S/4HANA Live" : "${blueprint.integration || 'SAP S/4HANA'} (Mock)"
        );
    }

    public Map<String, Object> checkAtpStock(String material, String plant) {
        return Map.of(
                "material", material,
                "plant", plant,
                "availableQty", 120,
                "unit", "EA",
                "source", (odataBaseUrl != null && !odataBaseUrl.isBlank()) ? "live-odata" : "mock"
        );
    }

    public Map<String, Object> createSalesOrder(Map<String, Object> payload) {
        String doc = "SO-" + Math.abs(UUID.randomUUID().hashCode() % 900000000 + 100000000);
        return Map.of(
                "documentNumber", doc,
                "status", "CREATED",
                "customerCode", payload.getOrDefault("customerCode", "100482"),
                "source", (odataBaseUrl != null && !odataBaseUrl.isBlank()) ? "live-odata" : "mock"
        );
    }
}
`,
      'backend/src/main/resources/application.yml': `server:
  port: 8080

spring:
  application:
    name: ${appSlug}-api

app:
  cors:
    allowed-origins: \${CORS_ALLOWED_ORIGINS:http://localhost:5173,http://localhost:4200,http://localhost:3000}

sap:
  odata:
    base-url: \${SAP_ODATA_URL:}
`,
      'backend/Dockerfile': `FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn -q -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
`,
    };
  }

  if (backend === 'dotnet') {
    const seededRecords = buildSeededRecords(blueprint, extractEmbeddedAppData(blueprint));
    const seedCs = seededRecords
      .slice(0, 8)
      .map(
        (r) =>
          `        new(${JSON.stringify(r.id)}, ${JSON.stringify(r.title)}, ${JSON.stringify(r.status)}, ${r.amount ? JSON.stringify(r.amount) : 'null'}, new())`
      )
      .join(',\n');

    return {
      'backend/NttApp.Api.csproj': `<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
  <ItemGroup>
    <None Update="Mock\\app-data.json">
      <CopyToOutputDirectory>PreserveNewest</CopyToOutputDirectory>
    </None>
  </ItemGroup>
</Project>
`,
      'backend/Program.cs': `using NttApp.Api.Services;

var builder = WebApplication.CreateBuilder(args);
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://localhost:4200", "http://localhost:3000"];

builder.Services.AddControllers();
builder.Services.AddSingleton<MockDataRepository>();
builder.Services.AddHttpClient<SapODataService>();
builder.Services.AddCors(opt => opt.AddDefaultPolicy(p =>
    p.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();
app.UseCors();
app.MapControllers();
app.Run();
`,
      'backend/Models/Dtos.cs': `namespace NttApp.Api.Models;

public record AppSummaryDto(string AppName, string ClientName, string Sector, string Integration, string LastSyncedAt);
public record EntityRecordDto(string Id, string Title, string Status, string? Amount, Dictionary<string, object> Payload);
public record HydrationPayloadDto(AppSummaryDto Summary, List<EntityRecordDto> Records, Dictionary<string, object> RawAppData);
`,
      'backend/Services/MockDataRepository.cs': `using NttApp.Api.Models;

namespace NttApp.Api.Services;

public class MockDataRepository
{
    private readonly List<EntityRecordDto> _records =
    [
${seedCs}
    ];

    public AppSummaryDto GetSummary() => new(
        ${JSON.stringify(blueprint.appName)},
        ${JSON.stringify(blueprint.clientName)},
        ${JSON.stringify(blueprint.sector)},
        ${JSON.stringify(blueprint.integration || 'SAP S/4HANA')},
        DateTimeOffset.UtcNow.ToString("O")
    );

    public List<EntityRecordDto> List() => [.._records];

    public EntityRecordDto Create(EntityRecordDto input)
    {
        var id = string.IsNullOrWhiteSpace(input.Id) ? $"REC-{Random.Shared.Next(1000, 9999)}" : input.Id;
        var saved = input with { Id = id, Payload = input.Payload ?? new() };
        _records.Insert(0, saved);
        return saved;
    }

    public EntityRecordDto? Update(string id, EntityRecordDto patch)
    {
        var idx = _records.FindIndex(r => r.Id == id);
        if (idx < 0) return null;
        var cur = _records[idx];
        var updated = new EntityRecordDto(
            id,
            patch.Title ?? cur.Title,
            patch.Status ?? cur.Status,
            patch.Amount ?? cur.Amount,
            patch.Payload ?? cur.Payload
        );
        _records[idx] = updated;
        return updated;
    }
}
`,
      'backend/Mock/app-data.json': JSON.stringify(extractEmbeddedAppData(blueprint), null, 2),
      'backend/Controllers/PortalController.cs': `using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using NttApp.Api.Models;
using NttApp.Api.Services;

namespace NttApp.Api.Controllers;

[ApiController]
[Route("api")]
public class PortalController(MockDataRepository repository, IWebHostEnvironment env) : ControllerBase
{
    private Dictionary<string, object> LoadAppData()
    {
        var path = Path.Combine(env.ContentRootPath, "Mock", "app-data.json");
        if (!System.IO.File.Exists(path)) return new();
        var json = System.IO.File.ReadAllText(path);
        return JsonSerializer.Deserialize<Dictionary<string, object>>(json) ?? new();
    }

    [HttpGet("bootstrap")]
    public IActionResult Bootstrap()
    {
        return Ok(new HydrationPayloadDto(repository.GetSummary(), repository.List(), LoadAppData()));
    }

    [HttpGet("records")]
    public IActionResult ListRecords() => Ok(repository.List());

    [HttpPost("records")]
    public IActionResult CreateRecord([FromBody] EntityRecordDto input) => Ok(repository.Create(input));

    [HttpPatch("records/{id}")]
    public IActionResult UpdateRecord(string id, [FromBody] EntityRecordDto patch)
        => repository.Update(id, patch) is { } updated ? Ok(updated) : NotFound();

    [HttpPost("sync")]
    public IActionResult Sync() => Ok(new { ok = true, syncedAt = DateTimeOffset.UtcNow.ToString("O") });
}
`,
      'backend/Controllers/SapPortalController.cs': `using Microsoft.AspNetCore.Mvc;
using NttApp.Api.Services;

namespace NttApp.Api.Controllers;

[ApiController]
[Route("api/sap")]
public class SapPortalController(SapODataService sapService) : ControllerBase
{
    [HttpGet("health")]
    public IActionResult Health() => Ok(sapService.CheckHealth());

    [HttpGet("atp")]
    public IActionResult Atp([FromQuery] string material, [FromQuery] string plant = "1000")
        => Ok(sapService.CheckAtpStock(material, plant));

    [HttpPost("orders")]
    public IActionResult CreateOrder([FromBody] Dictionary<string, object> payload)
        => Ok(sapService.CreateSalesOrder(payload));
}
`,
      'backend/Services/SapODataService.cs': `namespace NttApp.Api.Services;

public class SapODataService(HttpClient httpClient, IConfiguration config)
{
    private readonly string _baseUrl = config["Sap:ODataBaseUrl"] ?? string.Empty;
    private readonly HttpClient _http = httpClient;

    public object CheckHealth() => new
    {
        connected = !string.IsNullOrWhiteSpace(_baseUrl),
        system = string.IsNullOrWhiteSpace(_baseUrl) ? "${blueprint.integration || 'SAP S/4HANA'} (Mock)" : "SAP S/4HANA Live"
    };

    public object CheckAtpStock(string material, string plant) => new
    {
        material,
        plant,
        availableQty = 120,
        unit = "EA",
        source = string.IsNullOrWhiteSpace(_baseUrl) ? "mock" : "live-odata"
    };

    public object CreateSalesOrder(Dictionary<string, object> payload) => new
    {
        documentNumber = "SO-4500089412",
        status = "CREATED",
        source = string.IsNullOrWhiteSpace(_baseUrl) ? "mock" : "live-odata",
        receivedKeys = payload.Keys
    };
}
`,
      'backend/appsettings.json': JSON.stringify(
        {
          Logging: { LogLevel: { Default: 'Information', 'Microsoft.AspNetCore': 'Warning' } },
          AllowedHosts: '*',
          Cors: { AllowedOrigins: ['http://localhost:5173', 'http://localhost:4200', 'http://localhost:3000'] },
          Sap: { ODataBaseUrl: '' },
        },
        null,
        2
      ),
      'backend/Dockerfile': `FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080
ENTRYPOINT ["dotnet", "NttApp.Api.dll"]
`,
    };
  }

  if (backend === 'nodejs') {
    const seededRecords = buildSeededRecords(blueprint, extractEmbeddedAppData(blueprint));
    return {
      'backend/package.json': JSON.stringify(
        {
          name: `${appSlug}-backend`,
          version: '1.0.0',
          private: true,
          type: 'module',
          scripts: {
            dev: 'tsx watch src/index.ts',
            build: 'tsc',
            start: 'node dist/index.js',
          },
          dependencies: {
            cors: '^2.8.5',
            express: '^4.21.2',
          },
          devDependencies: {
            '@types/cors': '^2.8.17',
            '@types/express': '^5.0.0',
            '@types/node': '^22.10.0',
            tsx: '^4.19.2',
            typescript: '^5.7.3',
          },
        },
        null,
        2
      ),
      'backend/src/index.ts': `import express from 'express';
import cors from 'cors';
import { portalRouter } from './routes/portalRoutes.js';
import { sapRouter } from './routes/sapRoutes.js';

const app = express();
const port = Number(process.env.PORT || 8080);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4200,http://localhost:3000')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use('/api', portalRouter);
app.use('/api/sap', sapRouter);

app.listen(port, () => {
  console.log(\`API running on http://localhost:\${port}\`);
});
`,
      'backend/src/data/mockRepository.ts': `export interface EntityRecord {
  id: string;
  title: string;
  status: string;
  amount?: string;
  payload: Record<string, unknown>;
}

const records: EntityRecord[] = ${JSON.stringify(seededRecords, null, 2)};

export const summary = {
  appName: ${JSON.stringify(blueprint.appName)},
  clientName: ${JSON.stringify(blueprint.clientName)},
  sector: ${JSON.stringify(blueprint.sector)},
  integration: ${JSON.stringify(blueprint.integration || 'SAP S/4HANA')},
  lastSyncedAt: new Date().toISOString(),
};

export function listRecords(): EntityRecord[] {
  return [...records];
}

export function createRecord(input: Omit<EntityRecord, 'id'>): EntityRecord {
  const saved: EntityRecord = { ...input, id: \`REC-\${Math.floor(1000 + Math.random() * 9000)}\` };
  records.unshift(saved);
  return saved;
}

export function updateRecord(id: string, patch: Partial<EntityRecord>): EntityRecord | null {
  const idx = records.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  records[idx] = { ...records[idx], ...patch, id };
  return records[idx];
}
`,
      'backend/src/mock/app-data.json': JSON.stringify(extractEmbeddedAppData(blueprint), null, 2),
      'backend/src/routes/portalRoutes.ts': `import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { createRecord, listRecords, summary, updateRecord } from '../data/mockRepository.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const appData = JSON.parse(readFileSync(join(__dir, '../mock/app-data.json'), 'utf8')) as Record<string, unknown>;

export const portalRouter = Router();

portalRouter.get('/bootstrap', (_req, res) => {
  const records = listRecords();
  res.json({ summary: { ...summary, lastSyncedAt: new Date().toISOString() }, records, rawAppData: appData });
});

portalRouter.get('/records', (_req, res) => res.json(listRecords()));

portalRouter.post('/records', (req, res) => res.json(createRecord(req.body || {})));

portalRouter.patch('/records/:id', (req, res) => {
  const updated = updateRecord(String(req.params.id), req.body || {});
  if (!updated) return res.status(404).json({ error: 'Not found' });
  return res.json(updated);
});

portalRouter.post('/sync', (_req, res) => res.json({ ok: true, syncedAt: new Date().toISOString() }));
`,
      'backend/src/routes/sapRoutes.ts': `import { Router } from 'express';
import { checkAtpStock, checkSapHealth, createSapOrder } from '../services/sapODataService.js';

export const sapRouter = Router();

sapRouter.get('/health', (_req, res) => {
  res.json(checkSapHealth());
});

sapRouter.get('/atp', (req, res) => {
  const material = String(req.query.material || '');
  const plant = String(req.query.plant || '1000');
  res.json(checkAtpStock(material, plant));
});

sapRouter.post('/orders', (req, res) => {
  res.json(createSapOrder(req.body || {}));
});
`,
      'backend/src/services/sapODataService.ts': `const ODATA_URL = (process.env.SAP_ODATA_URL || '').trim();

export function checkSapHealth() {
  return {
    connected: Boolean(ODATA_URL),
    system: ODATA_URL ? 'SAP S/4HANA Live' : '${blueprint.integration || 'SAP S/4HANA'} (Mock)',
  };
}

export function checkAtpStock(material: string, plant: string) {
  return {
    material,
    plant,
    availableQty: 120,
    unit: 'EA',
    source: ODATA_URL ? 'live-odata' : 'mock',
  };
}

export function createSapOrder(payload: Record<string, unknown>) {
  return {
    documentNumber: \`SO-45000\${Math.floor(89412 + Math.random() * 500)}\`,
    status: 'CREATED',
    source: ODATA_URL ? 'live-odata' : 'mock',
    customerCode: payload.customerCode || '100482',
  };
}
`,
      'backend/Dockerfile': `FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
EXPOSE 8080
CMD ["npm", "run", "dev"]
`,
    };
  }

  // sap-cap
  return {
    'backend/package.json': JSON.stringify(
      {
        name: `${appSlug}-cap`,
        version: '1.0.0',
        private: true,
        scripts: {
          start: 'cds-serve',
          watch: 'cds watch',
        },
        dependencies: {
          '@sap/cds': '^8.7.0',
          express: '^4.21.2',
        },
        devDependencies: {
          '@cap-js/sqlite': '^1.8.0',
        },
      },
      null,
      2
    ),
    'backend/db/schema.cds': `namespace ntt.portal;

entity SalesOrders {
  key ID        : UUID;
  orderNumber   : String(20);
  customerCode  : String(20);
  plant         : String(10);
  netAmount     : Decimal(15, 2);
  currency      : String(3) default 'TRY';
  status        : String(20) default 'CREATED';
  createdAt     : Timestamp @cds.on.insert: \$now;
}

entity AtpInventory {
  key material  : String(40);
  key plant     : String(10);
  availableQty  : Integer;
  unit          : String(10) default 'EA';
}
`,
    'backend/srv/portal-service.cds': `using { ntt.portal as db } from '../db/schema';

service PortalService @(path: '/api/sap') {
  entity SalesOrders as projection on db.SalesOrders;
  entity AtpInventory as projection on db.AtpInventory;

  function checkAtp(material: String, plant: String) returns {
    material: String;
    plant: String;
    availableQty: Integer;
  };
}
`,
    'backend/srv/portal-service.js': `const cds = require('@sap/cds');

module.exports = cds.service.impl(async function () {
  this.on('checkAtp', async (req) => {
    const { material, plant = '1000' } = req.data;
    return { material, plant, availableQty: 120 };
  });
});
`,
  };
}

function buildMultiStackReadme(
  blueprint: AppBlueprint,
  frontend: FrontendStack,
  backend: BackendStack,
  customPrompt?: string
): string {
  const feDir = backend === 'none' ? '.' : 'frontend';
  const feRun: Record<FrontendStack, string> = {
    react: 'npm.cmd install; npm.cmd run dev',
    angular: 'npm.cmd install; npm.cmd start',
    vue: 'npm.cmd install; npm.cmd run dev',
    nextjs: 'npm.cmd install; npm.cmd run dev',
    flutter: 'flutter pub get; flutter run',
  };
  const beRun: Record<BackendStack, string> = {
    none: '',
    'java-spring': 'mvn spring-boot:run',
    dotnet: 'dotnet run',
    nodejs: 'npm.cmd install; npm.cmd run dev',
    'sap-cap': 'npm.cmd install; npx.cmd cds watch',
  };

  return `# ${blueprint.appName} — ${blueprint.sector}

${blueprint.tagline}

**TasarlayaNTT** tarafından **${frontend.toUpperCase()}**${backend !== 'none' ? ` + **${backend.toUpperCase()}**` : ''} mimarisiyle üretilmiştir.
${customPrompt?.trim() ? `\n> Özel Mimari Not: ${customPrompt.trim()}\n` : ''}
## Frontend Kurulum (\`${feDir}\`)

\`\`\`powershell
Set-Location "${feDir}"; ${feRun[frontend]}
\`\`\`
${
  backend !== 'none'
    ? `
## Backend Kurulum (\`backend\`)

\`\`\`powershell
Set-Location "backend"; ${beRun[backend]}
\`\`\`
`
    : ''
}
## Öne Çıkan Özellikler

${blueprint.featuresSummary.map((item) => `- ${item}`).join('\n')}
`;
}

export function generateProductionWebApp(
  blueprint: AppBlueprint,
  configOrOptions?: FirebaseConfig | ExportStackOptions | null
): Record<string, string> {
  const options: ExportStackOptions = isExportStackOptions(configOrOptions)
    ? configOrOptions
    : {
        frontend: 'react',
        backend: 'none',
        firebaseConfig: configOrOptions ?? null,
      };

  const hasBackend = options.backend !== 'none';
  const feFiles =
    options.frontend === 'angular'
      ? generateAngularFrontend(blueprint, hasBackend)
      : options.frontend === 'vue'
        ? generateVueFrontend(blueprint, hasBackend)
        : options.frontend === 'nextjs'
          ? generateNextJsFrontend(blueprint, hasBackend)
          : options.frontend === 'flutter'
            ? generateFlutterFrontend(blueprint)
            : generateReactFrontend(blueprint, options.firebaseConfig ?? null, hasBackend);

  const beFiles = generateBackendFiles(options.backend, blueprint);
  const out: Record<string, string> = {};

  if (!hasBackend) {
    Object.assign(out, feFiles);
  } else {
    for (const [rel, content] of Object.entries(feFiles)) {
      if (rel === 'README.md') continue;
      out[`frontend/${rel}`] = content;
    }
    Object.assign(out, beFiles);
  }

  out['.gitignore'] = `node_modules/
dist/
.next/
.angular/
out/
target/
bin/
obj/
.env
.env.local
.env.*.local
*.log
.DS_Store
Thumbs.db
`;

  out['README.md'] = buildMultiStackReadme(
    blueprint,
    options.frontend,
    options.backend,
    options.customPrompt
  );

  out['INTEGRATION.md'] = buildIntegrationGuide(
    blueprint,
    options.frontend,
    options.backend,
    options.customPrompt
  );

  return out;
}

function buildInjectAppDataTs(): string {
  return `/**
 * Prototype HTML içine gerçek API / mock verisini güvenli biçimde gömer.
 * window.__APP_DATA__ = { ... } satırını window.__APP_DATA__ = window.__APP_DATA__ || { ... }
 * olarak yeniden yazar ki inline mock veri gerçek servis yanıtını ezmesin.
 */
export function injectAppData(html: string, data: unknown): string {
  if (!html) return html;
  const safeJson = JSON.stringify(data ?? {}).replace(/</g, '\\\\u003c');
  const scriptTag = \`<script>window.__APP_DATA__=\${safeJson};</script>\`;
  const rewritten = html.replace(
    /window\\.__APP_DATA__\\s*=\\s*\\{/g,
    'window.__APP_DATA__ = window.__APP_DATA__ || {'
  );
  if (/<head[^>]*>/i.test(rewritten)) {
    return rewritten.replace(/<head[^>]*>/i, (m) => \`\${m}\${scriptTag}\`);
  }
  if (/<html[^>]*>/i.test(rewritten)) {
    return rewritten.replace(/<html[^>]*>/i, (m) => \`\${m}<head>\${scriptTag}</head>\`);
  }
  return \`\${scriptTag}\${rewritten}\`;
}
`;
}

interface SeededEntityRecord {
  id: string;
  title: string;
  status: string;
  amount?: string;
  payload: Record<string, unknown>;
}

function buildSeededRecords(
  blueprint: AppBlueprint,
  embeddedData: Record<string, unknown>
): SeededEntityRecord[] {
  for (const page of blueprint.pages) {
    const rows = page.table?.rows;
    if (rows && rows.length > 0) {
      return rows.map((row, idx) => {
        const id = String(row.siparisNo || row.faturaNo || row.kod || row.plaka || row.id || `REC-${idx + 1}`);
        const title = String(row.musteri || row.urun || row.hasta || row.surucu || row.title || `Kayıt ${idx + 1}`);
        const status = String(row.durum || row.segment || row.status || 'Aktif');
        const amount = row.tutar !== undefined ? String(row.tutar) : row.ucret !== undefined ? String(row.ucret) : undefined;
        const consumed = new Set(['siparisNo', 'faturaNo', 'kod', 'plaka', 'id', 'musteri', 'urun', 'hasta', 'surucu', 'title', 'durum', 'segment', 'status', 'tutar', 'ucret', 'payload']);
        const basePayload: Record<string, unknown> =
          row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
            ? { ...(row.payload as Record<string, unknown>) }
            : {};
        for (const [k, v] of Object.entries(row)) {
          if (!consumed.has(k)) basePayload[k] = v;
        }
        return { id, title, status, ...(amount !== undefined ? { amount } : {}), payload: basePayload };
      });
    }
  }

  for (const key of ['orders', 'jobs', 'invoices', 'menu', 'records', 'items']) {
    const candidate = embeddedData[key];
    if (Array.isArray(candidate) && candidate.length > 0 && typeof candidate[0] === 'object' && candidate[0] !== null) {
      return candidate.slice(0, 12).map((entry, idx) => {
        const rec = entry as Record<string, unknown>;
        const id = String(rec.id || rec.no || rec.code || `${key.toUpperCase()}-${idx + 1}`);
        const title = String(rec.name || rec.customer || rec.title || rec.items || `${blueprint.appName} #${idx + 1}`);
        const status = String(rec.status || rec.priority || 'Aktif');
        const amount =
          rec.amount !== undefined
            ? String(rec.amount)
            : rec.total !== undefined
              ? String(rec.total)
              : rec.price !== undefined
                ? String(rec.price)
                : undefined;
        const consumed = new Set(['id', 'no', 'code', 'name', 'customer', 'title', 'items', 'status', 'priority', 'amount', 'total', 'price', 'payload']);
        const basePayload: Record<string, unknown> =
          rec.payload && typeof rec.payload === 'object' && !Array.isArray(rec.payload)
            ? { ...(rec.payload as Record<string, unknown>) }
            : {};
        for (const [k, v] of Object.entries(rec)) {
          if (!consumed.has(k)) basePayload[k] = v;
        }
        return { id, title, status, ...(amount !== undefined ? { amount } : {}), payload: basePayload };
      });
    }
  }

  // 3. Domain-realistic seeded records per pocCategory (never generic placeholder rows)
  if (blueprint.pocCategory === 'sap-portal') {
    return [
      { id: 'SO-4500089408', title: 'Demirtaş İnşaat — Çelik DN400 × 12', status: 'Yolda', amount: '₺240.100', payload: { plant: 'Gebze (1000)', waybill: 'IRS-2026-88412' } },
      { id: 'SO-4500089405', title: 'Marmara Altyapı — PE100 DN160 × 40', status: 'Bloke (Kredi)', amount: '₺170.000', payload: { plant: 'İzmir (1020)', reason: 'VKM3 Kredi Limiti' } },
      { id: 'SO-4500089402', title: 'Ege Sulama — PVC Koruge DN300 × 30', status: 'Teslim', amount: '₺89.400', payload: { plant: 'Gebze (1000)', waybill: 'IRS-2026-87904' } },
      { id: 'SO-4500089396', title: 'Kuzey Enerji — Çelik DN600 × 6', status: 'Hazırlanıyor', amount: '₺195.000', payload: { plant: 'Gebze (1000)' } },
    ];
  }
  if (blueprint.pocCategory === 'field-mobile') {
    return [
      { id: 'WO-80041928', title: 'Ahmet Yılmaz — WAX32M00TR Çamaşır Mak.', status: 'Acil', payload: { district: 'Kadıköy / Moda', issue: 'E:18 ısıtma hatası', slot: '14:00 - 15:30' } },
      { id: 'WO-80041929', title: 'Selin Demir — KGN56VIF0N Buzdolabı', status: 'Garantili', payload: { district: 'Ataşehir / Batı', issue: 'Soğutma performans düşüşü', slot: '15:30 - 17:00' } },
      { id: 'WO-80041931', title: 'Kerem Aydın — SMS4IKW61T Bulaşık Mak.', status: 'Bakım', payload: { district: 'Üsküdar / Çengelköy', issue: 'Periyodik bakım', slot: '17:00 - 18:30' } },
    ];
  }
  if (blueprint.pocCategory === 'consumer-mobile') {
    return [
      { id: 'SKU-C1', title: 'Buzlu Caramel Latte', status: 'Aktif', amount: '₺145', payload: { category: 'Buzlu', calories: '210 kcal' } },
      { id: 'SKU-C2', title: 'Flat White', status: 'Aktif', amount: '₺128', payload: { category: 'Sıcak', calories: '140 kcal' } },
      { id: 'SKU-C3', title: 'Voltage Chiller', status: 'Aktif', amount: '₺168', payload: { category: 'Chiller', calories: '320 kcal' } },
      { id: 'SKU-C7', title: 'San Sebastian Cheesecake', status: 'Aktif', amount: '₺175', payload: { category: 'Tatlı', calories: '410 kcal' } },
    ];
  }

  return (blueprint.pages[0]?.kpis || []).map((kpi, idx) => ({
    id: kpi.id || `KPI-${idx + 1}`,
    title: kpi.label,
    status: kpi.trend === 'up' ? 'Artış' : kpi.trend === 'down' ? 'Düşüş' : 'Stabil',
    amount: kpi.value,
    payload: { delta: kpi.delta, unit: kpi.unit || '' },
  }));
}

function sanitizeTsPropName(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

function toPascalIdentifier(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9]+/g, ' ').trim();
  const pascal = cleaned
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join('');
  if (!pascal) return 'Item';
  return /^[0-9]/.test(pascal) ? `T${pascal}` : pascal;
}

function generateTypedAppDataSchema(rootObj: Record<string, unknown>): string {
  const interfaces = new Map<string, string>();
  const usedNames = new Set<string>(['AppData', 'AppSummary', 'EntityRecord', 'ServiceResponse', 'IntegrationConfig', 'HydrationPayload']);

  function uniqueName(base: string): string {
    const pascal = toPascalIdentifier(base);
    let name = pascal;
    let n = 2;
    while (usedNames.has(name)) {
      name = `${pascal}${n++}`;
    }
    usedNames.add(name);
    return name;
  }

  function inferType(value: unknown, hint: string, depth: number): string {
    if (value === null || value === undefined) return 'unknown';
    if (typeof value === 'string') return 'string';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (Array.isArray(value)) {
      if (value.length === 0) return 'unknown[]';
      const elemType = inferType(value[0], `${hint}Item`, depth + 1);
      return elemType.includes(' ') || elemType.includes('|') ? `Array<${elemType}>` : `${elemType}[]`;
    }
    if (typeof value === 'object' && depth < 4) {
      const entries = Object.entries(value as Record<string, unknown>);
      if (entries.length === 0) return 'Record<string, unknown>';
      const ifaceName = uniqueName(hint);
      const lines = entries.map(([k, v]) => `  ${sanitizeTsPropName(k)}: ${inferType(v, k, depth + 1)};`);
      interfaces.set(ifaceName, `export interface ${ifaceName} {\n${lines.join('\n')}\n}`);
      return ifaceName;
    }
    return 'Record<string, unknown>';
  }

  const rootEntries = Object.entries(rootObj);
  const rootLines = rootEntries.map(([k, v]) => `  ${sanitizeTsPropName(k)}: ${inferType(v, k, 1)};`);
  const appDataIface =
    rootLines.length > 0
      ? `export interface AppData {\n${rootLines.join('\n')}\n}`
      : `export interface AppData {\n  appName: string;\n  records: EntityRecord[];\n}`;

  const extra = Array.from(interfaces.values()).join('\n\n');
  return extra ? `${extra}\n\n${appDataIface}` : appDataIface;
}

function extractEmbeddedAppData(blueprint: AppBlueprint): Record<string, unknown> {
  const html = blueprint.customHtmlOverlay || '';
  const markerIdx = html.indexOf('window.__APP_DATA__');
  if (markerIdx >= 0) {
    const eqIdx = html.indexOf('=', markerIdx);
    const braceStart = eqIdx >= 0 ? html.indexOf('{', eqIdx) : -1;
    if (braceStart >= 0) {
      let depth = 0;
      let inStr: string | null = null;
      let escaped = false;
      for (let i = braceStart; i < html.length; i++) {
        const ch = html[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (inStr) {
          if (ch === '\\') escaped = true;
          else if (ch === inStr) inStr = null;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          inStr = ch;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            const rawObj = html.slice(braceStart, i + 1);
            try {
              const parsed = JSON.parse(rawObj) as unknown;
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return parsed as Record<string, unknown>;
              }
            } catch {
              // Fall back to structured blueprint summary below
            }
            break;
          }
        }
      }
    }
  }

  const firstPage = blueprint.pages[0];
  const fallbackRecords = buildSeededRecords(blueprint, {});
  return {
    appName: blueprint.appName,
    clientName: blueprint.clientName,
    sector: blueprint.sector,
    integration: blueprint.integration || 'REST / OData',
    kpis: firstPage?.kpis || [],
    records: fallbackRecords,
    features: blueprint.featuresSummary,
  };
}

function generateSharedWebDataLayer(
  blueprint: AppBlueprint,
  runtime: 'vite' | 'nextjs' | 'angular',
  hasBackend = false
): Record<string, string> {
  const embeddedData = extractEmbeddedAppData(blueprint);
  const sampleRecords = buildSeededRecords(blueprint, embeddedData);
  const appDataSchema = generateTypedAppDataSchema(embeddedData);

  const modelsTs = `export interface AppSummary {
  appName: string;
  clientName: string;
  sector: string;
  integration: string;
  lastSyncedAt: string;
}

export interface EntityRecord {
  id: string;
  title: string;
  status: string;
  amount?: string;
  payload: Record<string, unknown>;
}

${appDataSchema}

export interface ServiceResponse<T> {
  data: T;
  source: 'mock' | 'live';
  latencyMs: number;
}

export interface IntegrationConfig {
  mode: 'mock' | 'live';
  apiBaseUrl: string;
  sapODataUrl: string;
}

export interface HydrationPayload {
  summary: AppSummary;
  records: EntityRecord[];
  rawAppData: AppData;
}
`;

  const mockDataTs = `import type { AppData, AppSummary, EntityRecord, HydrationPayload } from '../types/models';

export const MOCK_SUMMARY: AppSummary = ${JSON.stringify(
    {
      appName: blueprint.appName,
      clientName: blueprint.clientName,
      sector: blueprint.sector,
      integration: blueprint.integration || 'REST / SAP OData',
      lastSyncedAt: new Date().toISOString(),
    },
    null,
    2
  )};

export const MOCK_RECORDS: EntityRecord[] = ${JSON.stringify(sampleRecords, null, 2)};

export const MOCK_APP_DATA: AppData = ${JSON.stringify(embeddedData, null, 2)} as AppData;

export const MOCK_HYDRATION_PAYLOAD: HydrationPayload = {
  summary: MOCK_SUMMARY,
  records: MOCK_RECORDS,
  rawAppData: MOCK_APP_DATA,
};
`;

  const defaultBase = hasBackend ? '/api' : '';
  const envReader =
    runtime === 'vite'
      ? `const rawMode = (import.meta.env.VITE_API_MODE || 'mock').toLowerCase();
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || ${JSON.stringify(defaultBase)}).trim().replace(/\\/+$/, '');
const sapODataUrl = (import.meta.env.VITE_SAP_ODATA_URL || '').trim().replace(/\\/+$/, '');`
      : runtime === 'nextjs'
        ? `const rawMode = (process.env.NEXT_PUBLIC_API_MODE || 'mock').toLowerCase();
const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || ${JSON.stringify(defaultBase)}).trim().replace(/\\/+$/, '');
const sapODataUrl = (process.env.NEXT_PUBLIC_SAP_ODATA_URL || '').trim().replace(/\\/+$/, '');`
        : `const rawMode: string = 'mock';
const apiBaseUrl = ${JSON.stringify(defaultBase)};
const sapODataUrl = '';`;

  const dataServiceTs = `import type {
  EntityRecord,
  HydrationPayload,
  IntegrationConfig,
  ServiceResponse,
} from '../types/models';
import { MOCK_HYDRATION_PAYLOAD, MOCK_RECORDS } from '../data/mockData';

${envReader}

if (rawMode === 'live' && !apiBaseUrl) {
  console.warn('[TasarlayaNTT] API_MODE=live ancak API_BASE_URL boş; mock veriye düşülüyor.');
}

export const INTEGRATION_CONFIG: IntegrationConfig = {
  mode: rawMode === 'live' && Boolean(apiBaseUrl) ? 'live' : 'mock',
  apiBaseUrl,
  sapODataUrl,
};

function getAuthHeaders(): HeadersInit {
  // Replace with your real OAuth2 / Bearer token provider when switching to live mode.
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

export async function fetchInitialData(): Promise<ServiceResponse<HydrationPayload>> {
  const startedAt = performance.now();
  if (INTEGRATION_CONFIG.mode !== 'live') {
    return {
      data: MOCK_HYDRATION_PAYLOAD,
      source: 'mock',
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
  const res = await fetch(\`\${INTEGRATION_CONFIG.apiBaseUrl}/bootstrap\`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error(\`Bootstrap API hatası: HTTP \${res.status}\`);
  const data = (await res.json()) as HydrationPayload;
  const incomingRaw = (data.rawAppData || {}) as unknown as Record<string, unknown>;
  const expectedKeys = Object.keys(MOCK_HYDRATION_PAYLOAD.rawAppData);
  const missingKeys = expectedKeys.filter((k) => !(k in incomingRaw));
  if (missingKeys.length > 0) {
    console.warn(\`[TasarlayaNTT] /bootstrap rawAppData eksik alanlar (\${missingKeys.join(', ')}); mock alanlarla birleştiriliyor.\`);
  }
  const merged: HydrationPayload = {
    ...data,
    rawAppData: { ...MOCK_HYDRATION_PAYLOAD.rawAppData, ...incomingRaw } as HydrationPayload['rawAppData'],
  };
  return { data: merged, source: 'live', latencyMs: Math.round(performance.now() - startedAt) };
}

export async function listRecords(): Promise<ServiceResponse<EntityRecord[]>> {
  const startedAt = performance.now();
  if (INTEGRATION_CONFIG.mode !== 'live') {
    return {
      data: MOCK_RECORDS,
      source: 'mock',
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
  const res = await fetch(\`\${INTEGRATION_CONFIG.apiBaseUrl}/records\`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error(\`Records API hatası: HTTP \${res.status}\`);
  const data = (await res.json()) as EntityRecord[];
  return { data, source: 'live', latencyMs: Math.round(performance.now() - startedAt) };
}

export async function createRecord(
  input: Omit<EntityRecord, 'id'>
): Promise<ServiceResponse<EntityRecord>> {
  const startedAt = performance.now();
  if (INTEGRATION_CONFIG.mode !== 'live') {
    const created: EntityRecord = {
      ...input,
      id: \`MOCK-\${Math.floor(1000 + Math.random() * 9000)}\`,
    };
    return { data: created, source: 'mock', latencyMs: Math.round(performance.now() - startedAt) };
  }
  const res = await fetch(\`\${INTEGRATION_CONFIG.apiBaseUrl}/records\`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(\`Create API hatası: HTTP \${res.status}\`);
  const data = (await res.json()) as EntityRecord;
  return { data, source: 'live', latencyMs: Math.round(performance.now() - startedAt) };
}

export async function updateRecord(
  id: string,
  patch: Partial<EntityRecord>
): Promise<ServiceResponse<EntityRecord>> {
  const startedAt = performance.now();
  if (INTEGRATION_CONFIG.mode !== 'live') {
    const existing = MOCK_RECORDS.find((r) => r.id === id) || {
      id,
      title: patch.title || id,
      status: patch.status || 'Updated',
      payload: patch.payload || {},
    };
    return {
      data: { ...existing, ...patch, id },
      source: 'mock',
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
  const res = await fetch(\`\${INTEGRATION_CONFIG.apiBaseUrl}/records/\${encodeURIComponent(id)}\`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(\`Update API hatası: HTTP \${res.status}\`);
  const data = (await res.json()) as EntityRecord;
  return { data, source: 'live', latencyMs: Math.round(performance.now() - startedAt) };
}

export async function syncExternalSystem(): Promise<ServiceResponse<{ ok: boolean; syncedAt: string }>> {
  const startedAt = performance.now();
  if (INTEGRATION_CONFIG.mode !== 'live') {
    return {
      data: { ok: true, syncedAt: new Date().toISOString() },
      source: 'mock',
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
  const res = await fetch(\`\${INTEGRATION_CONFIG.apiBaseUrl}/sync\`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error(\`Sync API hatası: HTTP \${res.status}\`);
  const data = (await res.json()) as { ok: boolean; syncedAt: string };
  return { data, source: 'live', latencyMs: Math.round(performance.now() - startedAt) };
}
`;

  return {
    'src/types/models.ts': modelsTs,
    'src/data/mockData.ts': mockDataTs,
    'src/services/dataService.ts': dataServiceTs,
    'src/utils/injectAppData.ts': buildInjectAppDataTs(),
  };
}

function generateFlutterDataLayer(blueprint: AppBlueprint): Record<string, string> {
  const embedded = extractEmbeddedAppData(blueprint);
  const seeded = buildSeededRecords(blueprint, embedded);
  return {
    'lib/models/app_models.dart': `class EntityRecord {
  const EntityRecord({
    required this.id,
    required this.title,
    required this.status,
    required this.payload,
  });

  final String id;
  final String title;
  final String status;
  final Map<String, dynamic> payload;

  factory EntityRecord.fromJson(Map<String, dynamic> json) => EntityRecord(
        id: json['id']?.toString() ?? '',
        title: json['title']?.toString() ?? '',
        status: json['status']?.toString() ?? '',
        payload: (json['payload'] as Map<String, dynamic>?) ?? const {},
      );
}
`,
    'lib/data/mock_data.dart': `const Map<String, dynamic> mockAppData = ${JSON.stringify(embedded, null, 2)};

const List<Map<String, dynamic>> mockRecords = ${JSON.stringify(seeded, null, 2)};
`,
    'lib/services/data_service.dart': `import 'dart:convert';
import 'package:http/http.dart' as http;
import '../data/mock_data.dart';
import '../models/app_models.dart';

class DataService {
  DataService({this.apiBaseUrl = const String.fromEnvironment('API_BASE_URL')});

  final String apiBaseUrl;

  bool get isLive => apiBaseUrl.trim().isNotEmpty;

  Future<Map<String, dynamic>> fetchInitialData() async {
    if (!isLive) return mockAppData;
    final res = await http.get(Uri.parse('\$apiBaseUrl/bootstrap'));
    if (res.statusCode != 200) throw Exception('API error: HTTP \${res.statusCode}');
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  Future<List<EntityRecord>> listRecords() async {
    if (!isLive) {
      return mockRecords.map(EntityRecord.fromJson).toList();
    }
    final res = await http.get(Uri.parse('\$apiBaseUrl/records'));
    if (res.statusCode != 200) throw Exception('API error: HTTP \${res.statusCode}');
    final list = jsonDecode(res.body) as List<dynamic>;
    return list.map((e) => EntityRecord.fromJson(e as Map<String, dynamic>)).toList();
  }
}
`,
  };
}

function buildIntegrationGuide(
  blueprint: AppBlueprint,
  frontend: FrontendStack,
  backend: BackendStack,
  customPrompt?: string
): string {
  const fePrefix = backend === 'none' ? '' : 'frontend/';
  const embedded = extractEmbeddedAppData(blueprint);
  const seeded = buildSeededRecords(blueprint, embedded).slice(0, 2);
  const topKeys = Object.keys(embedded);

  const sampleBootstrapJson = JSON.stringify(
    {
      summary: {
        appName: blueprint.appName,
        clientName: blueprint.clientName,
        sector: blueprint.sector,
        integration: blueprint.integration || 'REST / SAP OData',
        lastSyncedAt: '2026-12-26T12:00:00Z',
      },
      records: seeded,
      rawAppData: Object.fromEntries(topKeys.slice(0, 5).map((k) => [k, embedded[k]])),
    },
    null,
    2
  );

  const dataServicePath =
    frontend === 'flutter'
      ? `${fePrefix}lib/services/data_service.dart`
      : frontend === 'angular'
        ? `${fePrefix}src/app/core/data.service.ts`
        : `${fePrefix}src/services/dataService.ts`;

  const modelsPath =
    frontend === 'flutter'
      ? `${fePrefix}lib/models/app_models.dart`
      : `${fePrefix}src/types/models.ts`;

  const mockDataPath =
    frontend === 'flutter'
      ? `${fePrefix}lib/data/mock_data.dart`
      : `${fePrefix}src/data/mockData.ts`;

  const sapPath =
    frontend === 'flutter'
      ? `${fePrefix}lib/services/sap_odata_service.dart`
      : frontend === 'angular'
        ? `${fePrefix}src/app/services/sap-odata.service.ts`
        : frontend === 'vue'
          ? `${fePrefix}src/services/sapODataService.ts`
          : frontend === 'nextjs'
            ? `${fePrefix}src/lib/sapODataAdapter.ts`
            : `${fePrefix}src/services/sapODataAdapter.ts`;

  const envInstructions =
    frontend === 'angular'
      ? `- Development (mock): \`${fePrefix}src/environments/environment.development.ts\` (\`apiMode: 'mock'\`, \`proxy.conf.json\` → \`http://localhost:8080\`)
- Production (live): \`${fePrefix}src/environments/environment.ts\` (\`apiMode: 'live'\`, \`apiBaseUrl: '/api'\`, \`sapODataUrl\`)`
      : frontend === 'nextjs'
        ? `- \`.env.local\`: \`NEXT_PUBLIC_API_MODE=live\`, \`NEXT_PUBLIC_API_BASE_URL=/api\`, \`NEXT_PUBLIC_SAP_ODATA_URL=https://...\``
        : frontend === 'flutter'
          ? `- Çalıştırma parametresi: \`flutter run --dart-define=API_BASE_URL=https://api.sirketiniz.com/api\``
          : `- \`.env\`: \`VITE_API_MODE=live\`, \`VITE_API_BASE_URL=/api\`, \`VITE_SAP_ODATA_URL=https://...\``;

  const verifyCommands: string[] = [];
  if (frontend === 'angular') verifyCommands.push(backend === 'none' ? 'npx ng build' : '(cd frontend && npx ng build)');
  else if (frontend === 'flutter') verifyCommands.push(backend === 'none' ? 'flutter analyze' : '(cd frontend && flutter analyze)');
  else verifyCommands.push(backend === 'none' ? 'npm run build' : '(cd frontend && npm run build)');

  if (backend === 'java-spring') verifyCommands.push('(cd backend && mvn -q verify)');
  else if (backend === 'dotnet') verifyCommands.push('(cd backend && dotnet build)');
  else if (backend === 'nodejs') verifyCommands.push('(cd backend && npm run build)');
  else if (backend === 'sap-cap') verifyCommands.push('(cd backend && npx cds build)');

  const backendContractSection =
    backend === 'none'
      ? ''
      : `\n## 3. Frontend → Backend → SAP Akışı & Endpoint Tablosu

\`${frontend.toUpperCase()} (/api/* proxy)\` → \`${backend.toUpperCase()} (:8080)\` → \`SAP S/4HANA OData / DB\`

| Method | Path | Açıklama | Response |
| --- | --- | --- | --- |
| \`GET\` | \`/api/bootstrap\` | Uygulama açılış verisi (\`injectAppData\` ile iframe'e gömülür) | \`HydrationPayloadDto\` |
| \`GET\` | \`/api/records\` | Kayıt listesi | \`EntityRecordDto[]\` |
| \`POST\` | \`/api/records\` | Yeni kayıt oluşturma | \`EntityRecordDto\` |
| \`PATCH\` | \`/api/records/{id}\` | Kayıt güncelleme | \`EntityRecordDto\` |
| \`POST\` | \`/api/sync\` | Dış sistem eşitleme | \`{ ok, syncedAt }\` |
| \`GET\` | \`/api/sap/health\` | SAP bağlantı durumu | \`{ connected, system }\` |
| \`GET\` | \`/api/sap/atp?material=&plant=1000\` | Canlı ATP stok sorgusu | \`{ material, plant, availableQty }\` |
| \`POST\` | \`/api/sap/orders\` | SAP SD sipariş oluşturma | \`{ documentNumber, status, source }\` |

> CORS: \`${backend === 'java-spring' ? 'app.cors.allowed-origins (application.yml)' : backend === 'dotnet' ? 'Cors:AllowedOrigins (appsettings.json)' : 'ALLOWED_ORIGINS env'}\` üzerinden yönetilir (wildcard \`*\` kullanılmaz).\n`;

  return `# ${blueprint.appName} — INTEGRATION.md (AI Handoff Spec)

Bu paket **TasarlayaNTT** tarafından **${frontend.toUpperCase()}**${backend !== 'none' ? ` + **${backend.toUpperCase()}**` : ''} mimarisiyle, UI katmanı ile mock/API servis katmanı temiz biçimde ayrılmış olarak üretilmiştir.

${customPrompt?.trim() ? `> **Özel Mimari Talep:** ${customPrompt.trim()}\n` : ''}
## 1. Proje Klasör Haritası

| Dosya | Sorumluluk |
| --- | --- |
| \`${modelsPath}\` | Domain DTO tipleri (inferred \`AppData\`, \`AppSummary\`, \`EntityRecord\`, \`HydrationPayload\`) |
| \`${mockDataPath}\` | İzole mock veri (gerçek API bağlandığında testlerde kalır) |
| \`${dataServicePath}\` | Mock ↔ Live repository servisi (\`fetchInitialData\`, \`listRecords\`, \`createRecord\`, \`updateRecord\`, \`syncExternalSystem\`) |
| \`${sapPath}\` | SAP S/4HANA OData v4 / BAPI adaptörü |
${frontend !== 'flutter' ? `| \`${fePrefix}${frontend === 'angular' ? 'src/app/core/inject-app-data.ts' : 'src/utils/injectAppData.ts'}\` | Açılışta veriyi \`window.__APP_DATA__\` içine güvenli enjekte eder |` : ''}
${backend !== 'none' ? `| \`backend/\` | ${backend.toUpperCase()} API katmanı (typed DTOs + \`MockDataRepository\` + CORS config) |` : ''}

## 2. \`AppData\` Üst Düzey Alanları & Örnek \`GET /api/bootstrap\` Yanıtı

- **Gerçek \`AppData\` alanları:** ${topKeys.map((k) => `\`${k}\``).join(', ')}
- **Ortam ayarları (${frontend.toUpperCase()}):**
${envInstructions
  .split('\n')
  .map((l) => `  ${l}`)
  .join('\n')}

\`\`\`json
${sampleBootstrapJson}
\`\`\`
${backendContractSection}
## 4. Mock → Gerçek API Kontrol Listesi

- [ ] Ortam değişkenlerini / environment dosyasını \`live\` moduna çevirin.
- [ ] \`${dataServicePath}\` içindeki auth başlıklarına gerçek **OAuth2 / Bearer token** sağlayıcısını ekleyin.
- [ ] \`${sapPath}\` içinde CSRF token ve \`sap-client\` başlıklarını tanımlayın.
- [ ] Prototype HTML içinde canlı güncelleme gerekirse \`window.addEventListener('tasarlayantt:data', ...)\` dinleyicisini kullanın.

## 5. Hazır AI Kodlama Ajanı Prompt'u (Cursor / Antigravity / Claude Code / Codex)

\`\`\`text
Follow INTEGRATION.md in this repository.
CRITICAL: Keep the existing visual UI, layout, typography, responsiveness, and interactions UNTOUCHED.
Replace ONLY the mock implementations inside:
- ${dataServicePath}
- ${sapPath}
${backend !== 'none' ? '- backend/ MockDataRepository & SapODataService classes\n' : ''}
Preserve the exact DTO contracts defined in ${modelsPath}.
After wiring real endpoints and auth headers, run:
${verifyCommands.map((c) => `  ${c}`).join('\n')}
Report every updated endpoint mapping and verification result.
\`\`\`
`;
}
