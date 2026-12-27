export type ViewMode = 'desktop' | 'mobile' | 'split';

export type ThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ReferenceImage {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  base64: string;
}

export interface DesignOverrides {
  primary?: string;
  themeMode?: 'default' | 'dark' | 'light';
  radiusPx?: number | null;
  fontFamily?: 'system' | 'sans' | 'serif' | 'mono';
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface StudioSettings {
  geminiApiKey: string;
  geminiModel: string;
  thinkingLevel?: ThinkingLevel;
  firebaseConfig: FirebaseConfig | null;
  defaultExportDir: string;
  companyName: string;
}

export interface ThemeTokens {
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
  recommendedView?: ViewMode;
  pocCategory?: 'sap-portal' | 'field-mobile' | 'consumer-mobile' | 'custom';
  integration?: string;
  animationStyle: 'smooth' | 'snappy' | 'executive';
  featuresSummary: string[];
}

export interface RevisionVersion {
  id: string;
  versionNumber: number;
  label: string;
  summary: string;
  changeTags: string[];
  createdAt: string;
  source: 'preset' | 'text' | 'voice';
  blueprint: AppBlueprint;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  inputType?: 'text' | 'voice';
  transcript?: string;
  versionId?: string;
  changeTags?: string[];
  usedModel?: string;
  usedTier?: 'paid' | 'free' | 'user';
  appliedMode?: 'patch' | 'full';
  isError?: boolean;
}

export interface ProjectSession {
  id: string;
  clientName: string;
  projectName: string;
  sector: string;
  createdAt: string;
  updatedAt: string;
  versions: RevisionVersion[];
  activeVersionId: string;
  messages: ChatMessage[];
  syncedToFirebase?: boolean;
}
