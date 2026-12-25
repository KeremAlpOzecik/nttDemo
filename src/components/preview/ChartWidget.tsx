import React, { useMemo, useState } from 'react';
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
import type { ChartSpec, ThemeTokens } from '../../types/studio';

const RADIUS_CLASS: Record<ThemeTokens['borderRadius'], string> = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
};

const PIE_FALLBACK_COLORS = [
  '#3B82F6',
  '#10B981',
  '#64748B',
  '#F59E0B',
  '#8B5CF6',
  '#06B6D4',
];

type PeriodFilter = '3A' | '6A' | '1Y';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
  }>;
  label?: string | number;
  isDark: boolean;
}

const TurkishTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label, isDark }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      className={`rounded-lg border px-2.5 py-2 text-xs shadow-lg ${
        isDark
          ? 'border-white/[0.1] bg-[#18181b] text-zinc-100'
          : 'border-zinc-200 bg-white text-zinc-900'
      }`}
    >
      {label !== undefined && label !== '' && (
        <p className={`mb-1 font-medium ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>
          {String(label)}
        </p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => {
          const val = entry.value;
          const formatted =
            typeof val === 'number'
              ? val.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
              : String(val ?? '');
          return (
            <div key={`${entry.name ?? idx}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-zinc-400">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: entry.color || '#3B82F6' }}
                />
                {entry.name}
              </span>
              <span className="font-semibold tabular-nums">{formatted}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ChartWidgetProps {
  chart: ChartSpec;
  theme: ThemeTokens;
  compact?: boolean;
}

export const ChartWidget: React.FC<ChartWidgetProps> = ({ chart, theme, compact = false }) => {
  const [period, setPeriod] = useState<PeriodFilter>('1Y');
  const isDark = theme.mode === 'dark';

  const canFilterPeriod = chart.type !== 'pie' && chart.data.length >= 6;

  const filteredData = useMemo(() => {
    if (!canFilterPeriod || period === '1Y') return chart.data;
    if (period === '3A') return chart.data.slice(-3);
    if (period === '6A') return chart.data.slice(-6);
    return chart.data;
  }, [canFilterPeriod, chart.data, period]);

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const tickColor = isDark ? '#71717a' : '#64748b';
  const chartHeight = compact ? 190 : 250;

  const piePalette = useMemo(() => {
    const base = [theme.primary, theme.accent, theme.secondary, ...PIE_FALLBACK_COLORS];
    return Array.from(new Set(base));
  }, [theme.accent, theme.primary, theme.secondary]);

  const renderChart = () => {
    switch (chart.type) {
      case 'area':
        return (
          <AreaChart data={filteredData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              {chart.series.map((s, idx) => (
                <linearGradient
                  key={s.key}
                  id={`grad-${chart.id}-${s.key}-${compact ? 'm' : 'd'}-${idx}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor={s.color} stopOpacity={0.26} />
                  <stop offset="95%" stopColor={s.color} stopOpacity={0.01} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={chart.xKey}
              tick={{ fill: tickColor, fontSize: compact ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: tickColor, fontSize: compact ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<TurkishTooltip isDark={isDark} />} />
            {!compact && chart.series.length > 1 && (
              <Legend wrapperStyle={{ fontSize: 11, color: tickColor }} />
            )}
            {chart.series.map((s, idx) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                fill={`url(#grad-${chart.id}-${s.key}-${compact ? 'm' : 'd'}-${idx})`}
                animationDuration={550}
              />
            ))}
          </AreaChart>
        );

      case 'line':
        return (
          <LineChart data={filteredData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={chart.xKey}
              tick={{ fill: tickColor, fontSize: compact ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: tickColor, fontSize: compact ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<TurkishTooltip isDark={isDark} />} />
            {!compact && chart.series.length > 1 && (
              <Legend wrapperStyle={{ fontSize: 11, color: tickColor }} />
            )}
            {chart.series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                dot={{ r: 3, fill: s.color }}
                activeDot={{ r: 5 }}
                animationDuration={550}
              />
            ))}
          </LineChart>
        );

      case 'bar':
        return (
          <BarChart data={filteredData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={chart.xKey}
              tick={{ fill: tickColor, fontSize: compact ? 9 : 11 }}
              axisLine={false}
              tickLine={false}
              interval={0}
            />
            <YAxis
              tick={{ fill: tickColor, fontSize: compact ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)' }}
              content={<TurkishTooltip isDark={isDark} />}
            />
            {!compact && chart.series.length > 1 && (
              <Legend wrapperStyle={{ fontSize: 11, color: tickColor }} />
            )}
            {chart.series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                radius={[4, 4, 0, 0]}
                maxBarSize={compact ? 22 : 34}
                animationDuration={550}
              />
            ))}
          </BarChart>
        );

      case 'composed':
        return (
          <ComposedChart data={filteredData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={chart.xKey}
              tick={{ fill: tickColor, fontSize: compact ? 9 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fill: tickColor, fontSize: compact ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
            />
            {chart.series.length > 1 && (
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: tickColor, fontSize: compact ? 9 : 10 }}
                axisLine={false}
                tickLine={false}
              />
            )}
            <Tooltip content={<TurkishTooltip isDark={isDark} />} />
            {!compact && <Legend wrapperStyle={{ fontSize: 11, color: tickColor }} />}
            {chart.series.map((s, idx) =>
              idx === 0 ? (
                <Bar
                  key={s.key}
                  yAxisId="left"
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={compact ? 22 : 34}
                  animationDuration={550}
                />
              ) : (
                <Line
                  key={s.key}
                  yAxisId="right"
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={{ r: 3, fill: s.color }}
                  animationDuration={550}
                />
              )
            )}
          </ComposedChart>
        );

      case 'pie': {
        const valueKey = chart.series[0]?.key || 'value';
        return (
          <PieChart>
            <Tooltip content={<TurkishTooltip isDark={isDark} />} />
            <Pie
              data={chart.data}
              dataKey={valueKey}
              nameKey={chart.xKey}
              cx="50%"
              cy="50%"
              innerRadius={compact ? 42 : 58}
              outerRadius={compact ? 66 : 88}
              paddingAngle={2}
              stroke="none"
              animationDuration={550}
            >
              {chart.data.map((_, idx) => (
                <Cell key={`cell-${idx}`} fill={piePalette[idx % piePalette.length]} />
              ))}
            </Pie>
            <Legend
              wrapperStyle={{ fontSize: compact ? 10 : 11, color: tickColor }}
              iconType="circle"
            />
          </PieChart>
        );
      }
    }
  };

  return (
    <div
      className={`flex min-w-0 flex-col border ${RADIUS_CLASS[theme.borderRadius]} ${
        compact ? 'p-3' : 'p-4'
      } ${isDark ? 'border-white/[0.07]' : 'border-zinc-200/90'} ${
        !compact && chart.colSpan === 2 ? 'lg:col-span-2' : ''
      }`}
      style={{ backgroundColor: theme.surface }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3
            className={`truncate font-semibold tracking-tight ${compact ? 'text-xs' : 'text-sm'}`}
            style={{ color: theme.text }}
          >
            {chart.title}
          </h3>
          {chart.subtitle && (
            <p
              className={`mt-0.5 truncate ${compact ? 'text-[10px]' : 'text-[11px]'}`}
              style={{ color: isDark ? '#71717a' : '#64748b' }}
            >
              {chart.subtitle}
            </p>
          )}
        </div>

        {canFilterPeriod && (
          <div
            className={`inline-flex items-center rounded-md border p-0.5 ${
              isDark ? 'border-white/[0.08] bg-white/[0.02]' : 'border-zinc-200 bg-zinc-100'
            }`}
          >
            {(['3A', '6A', '1Y'] as PeriodFilter[]).map((p) => {
              const active = period === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    active
                      ? isDark
                        ? 'bg-white/[0.12] text-white'
                        : 'bg-white text-zinc-900 shadow-xs'
                      : isDark
                        ? 'text-zinc-500 hover:text-zinc-200'
                        : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="w-full min-w-0" style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
