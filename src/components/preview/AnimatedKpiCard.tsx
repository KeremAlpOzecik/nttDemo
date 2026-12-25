import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Factory,
  Minus,
  Package,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import type { KpiMetric, ThemeTokens } from '../../types/studio';

const ICON_MAP: Record<KpiMetric['icon'], React.FC<{ className?: string; style?: React.CSSProperties }>> = {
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

const RADIUS_CLASS: Record<ThemeTokens['borderRadius'], string> = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
};

function formatAnimatedValue(target: string, progress: number): string {
  if (progress >= 1) return target;
  // Find first numeric run (supports Turkish dot thousands and comma decimals)
  const match = target.match(/(\d[\d.,]*)/);
  if (!match || match.index === undefined) return target;

  const raw = match[1];
  const hasComma = raw.includes(',');
  const hasDot = raw.includes('.');
  let numeric = 0;
  let decimals = 0;

  if (hasComma) {
    const normalized = raw.replace(/\./g, '').replace(',', '.');
    numeric = parseFloat(normalized);
    decimals = (raw.split(',')[1] || '').length;
  } else if (hasDot && /\.\d{3}$/.test(raw)) {
    // Turkish thousands separator like 1.284
    numeric = parseFloat(raw.replace(/\./g, ''));
    decimals = 0;
  } else {
    numeric = parseFloat(raw);
    decimals = hasDot ? (raw.split('.')[1] || '').length : 0;
  }

  if (Number.isNaN(numeric)) return target;

  const current = numeric * progress;
  let formatted = '';
  if (hasComma) {
    formatted = current.toLocaleString('tr-TR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  } else if (hasDot && /\.\d{3}$/.test(raw)) {
    formatted = Math.round(current).toLocaleString('tr-TR');
  } else {
    formatted = current.toFixed(decimals);
  }

  return target.slice(0, match.index) + formatted + target.slice(match.index + raw.length);
}

interface AnimatedKpiCardProps {
  metric: KpiMetric;
  theme: ThemeTokens;
  compact?: boolean;
  splitCompact?: boolean;
  index?: number;
}

export const AnimatedKpiCard: React.FC<AnimatedKpiCardProps> = ({
  metric,
  theme,
  compact = false,
  splitCompact = false,
  index = 0,
}) => {
  const [displayValue, setDisplayValue] = useState(metric.value);

  useEffect(() => {
    let rafId = 0;
    const duration = 650;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayValue(formatAnimatedValue(metric.value, eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [metric.value]);

  const Icon = ICON_MAP[metric.icon] || Activity;
  const accent = metric.highlightColor || theme.primary;
  const isDark = theme.mode === 'dark';

  const spark = metric.sparkline && metric.sparkline.length > 1 ? metric.sparkline : null;
  const gradientId = `spark-${metric.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${compact ? 'm' : 'd'}`;

  let sparkPath = '';
  let sparkArea = '';
  if (spark) {
    const min = Math.min(...spark);
    const max = Math.max(...spark);
    const span = max - min || 1;
    const width = 100;
    const height = 28;
    const points = spark.map((v, i) => {
      const x = (i / (spark.length - 1)) * width;
      const y = height - ((v - min) / span) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    sparkPath = `M ${points.join(' L ')}`;
    sparkArea = `${sparkPath} L ${width},${height} L 0,${height} Z`;
  }

  const trendColors =
    metric.trend === 'up'
      ? isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : metric.trend === 'down'
        ? isDark
          ? 'bg-amber-500/15 text-amber-300 border-amber-500/25'
          : 'bg-amber-50 text-amber-700 border-amber-200'
        : isDark
          ? 'bg-slate-500/15 text-slate-300 border-slate-500/25'
          : 'bg-slate-100 text-slate-600 border-slate-200';

  const TrendIcon =
    metric.trend === 'up' ? ArrowUpRight : metric.trend === 'down' ? ArrowDownRight : Minus;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.05, 0.25), ease: [0.22, 1, 0.36, 1] }}
      whileHover={compact ? undefined : { y: -2, transition: { duration: 0.16 } }}
      className={`group relative overflow-hidden border transition-shadow ${RADIUS_CLASS[theme.borderRadius]} ${
        compact ? 'p-3' : splitCompact ? 'p-3.5' : 'p-4'
      } ${
        isDark
          ? 'border-white/[0.08] hover:border-white/[0.16] shadow-lg shadow-black/20'
          : 'border-slate-200/90 hover:border-slate-300 shadow-sm hover:shadow-md'
      }`}
      style={{
        backgroundColor: isDark ? `${theme.surface}E6` : theme.surface,
      }}
    >
      {/* Subtle corner glow */}
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-25"
        style={{ backgroundColor: accent }}
      />

      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={`font-medium leading-snug ${
              compact ? 'text-[10px]' : splitCompact ? 'text-[11px]' : 'text-xs'
            }`}
            style={{ color: isDark ? 'rgba(226,232,240,0.72)' : 'rgba(15,23,42,0.65)' }}
          >
            {metric.label}
          </p>
          <p
            className={`mt-1 whitespace-nowrap font-bold tracking-tight tabular-nums ${
              compact ? 'text-[15px]' : splitCompact ? 'text-xl' : 'text-2xl'
            }`}
            style={{ color: theme.text }}
          >
            {displayValue}
          </p>
        </div>

        <div
          className={`flex shrink-0 items-center justify-center rounded-xl border ${
            compact ? 'h-7 w-7' : splitCompact ? 'h-8 w-8' : 'h-9 w-9'
          }`}
          style={{
            backgroundColor: `${accent}1A`,
            borderColor: `${accent}33`,
            color: accent,
          }}
        >
          <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        </div>
      </div>

      <div className={`relative flex items-end justify-between gap-2 ${compact ? 'mt-2' : 'mt-3'}`}>
        <span
          className={`inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border font-semibold ${
            compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[11px]'
          } ${trendColors}`}
        >
          <TrendIcon className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          {metric.delta}
        </span>

        {spark && (
          <svg
            viewBox="0 0 100 28"
            className={`${compact ? 'h-4 w-10' : splitCompact ? 'h-6 w-16' : 'h-7 w-24'} min-w-0 shrink overflow-visible`}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity="0.38" />
                <stop offset="100%" stopColor={accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={sparkArea} fill={`url(#${gradientId})`} />
            <path
              d={sparkPath}
              fill="none"
              stroke={accent}
              strokeWidth={compact ? '2.2' : '2'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </motion.div>
  );
};
