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

const ICON_MAP: Record<KpiMetric['icon'], React.FC<{ className?: string }>> = {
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
  const match = target.match(/(\d[\d.,]*)/);
  if (!match || match.index === undefined) return target;

  const raw = match[1];
  const hasComma = raw.includes(',');
  const hasDot = raw.includes('.');
  let numeric = 0;
  let decimals = 0;

  if (hasComma) {
    numeric = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
    decimals = (raw.split(',')[1] || '').length;
  } else if (hasDot && /\.\d{3}$/.test(raw)) {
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
    const duration = 520;
    const start = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayValue(formatAnimatedValue(metric.value, eased));
      if (t < 1) rafId = requestAnimationFrame(step);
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
    const height = 24;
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
        ? 'text-emerald-400 bg-emerald-500/10'
        : 'text-emerald-700 bg-emerald-50'
      : metric.trend === 'down'
        ? isDark
          ? 'text-amber-400 bg-amber-500/10'
          : 'text-amber-700 bg-amber-50'
        : isDark
          ? 'text-zinc-400 bg-white/[0.05]'
          : 'text-zinc-600 bg-zinc-100';

  const TrendIcon =
    metric.trend === 'up' ? ArrowUpRight : metric.trend === 'down' ? ArrowDownRight : Minus;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: Math.min(index * 0.04, 0.16), ease: [0.22, 1, 0.36, 1] }}
      className={`border transition-colors ${RADIUS_CLASS[theme.borderRadius]} ${
        compact ? 'p-3' : splitCompact ? 'p-3.5' : 'p-4'
      } ${
        isDark
          ? 'border-white/[0.07] hover:border-white/[0.13]'
          : 'border-zinc-200/90 hover:border-zinc-300'
      }`}
      style={{ backgroundColor: theme.surface }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={`font-medium leading-snug ${
              compact ? 'text-[10px]' : splitCompact ? 'text-[11px]' : 'text-xs'
            }`}
            style={{ color: isDark ? '#a1a1aa' : '#64748b' }}
          >
            {metric.label}
          </p>
          <p
            className={`mt-1 whitespace-nowrap font-semibold tracking-tight tabular-nums ${
              compact ? 'text-[15px]' : splitCompact ? 'text-xl' : 'text-2xl'
            }`}
            style={{ color: theme.text }}
          >
            {displayValue}
          </p>
        </div>

        <div
          className={`flex shrink-0 items-center justify-center rounded-lg ${
            compact ? 'h-6 w-6' : 'h-8 w-8'
          }`}
          style={{
            backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)',
            color: accent,
          }}
        >
          <Icon className={compact ? 'h-3 w-3' : 'h-4 w-4'} />
        </div>
      </div>

      <div className={`flex items-end justify-between gap-2 ${compact ? 'mt-2' : 'mt-3'}`}>
        <span
          className={`inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-md font-medium ${
            compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-[11px]'
          } ${trendColors}`}
        >
          <TrendIcon className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
          {metric.delta}
        </span>

        {spark && (
          <svg
            viewBox="0 0 100 24"
            className={`${compact ? 'h-4 w-10' : splitCompact ? 'h-5 w-16' : 'h-6 w-20'} min-w-0 shrink overflow-visible`}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity="0.26" />
                <stop offset="100%" stopColor={accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={sparkArea} fill={`url(#${gradientId})`} />
            <path
              d={sparkPath}
              fill="none"
              stroke={accent}
              strokeWidth={compact ? '2' : '1.75'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </motion.div>
  );
};
