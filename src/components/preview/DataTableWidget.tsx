import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import type { TableSpec, ThemeTokens } from '../../types/studio';

const RADIUS_CLASS: Record<ThemeTokens['borderRadius'], string> = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
};

function getBadgeClasses(rawValue: string, isDark: boolean): string {
  const val = rawValue.toLocaleLowerCase('tr-TR');
  if (
    val.includes('tamamlan') ||
    val.includes('sevk edil') ||
    val.includes('ödendi') ||
    val.includes('odendi') ||
    val.includes('aktif') ||
    val.includes('onay')
  ) {
    return isDark
      ? 'bg-emerald-500/10 text-emerald-400'
      : 'bg-emerald-50 text-emerald-700';
  }
  if (
    val.includes('kritik') ||
    val.includes('gecik') ||
    val.includes('iptal') ||
    val.includes('risk') ||
    val.includes('sorun')
  ) {
    return isDark
      ? 'bg-rose-500/10 text-rose-400'
      : 'bg-rose-50 text-rose-700';
  }
  if (
    val.includes('hazırlan') ||
    val.includes('hazirlan') ||
    val.includes('beklemede') ||
    val.includes('kısmi') ||
    val.includes('kismi')
  ) {
    return isDark
      ? 'bg-amber-500/10 text-amber-400'
      : 'bg-amber-50 text-amber-700';
  }
  return isDark
    ? 'bg-white/[0.06] text-zinc-300'
    : 'bg-zinc-100 text-zinc-700';
}

interface DataTableWidgetProps {
  table: TableSpec;
  theme: ThemeTokens;
  compact?: boolean;
}

export const DataTableWidget: React.FC<DataTableWidgetProps> = ({
  table,
  theme,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Tümü');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const isDark = theme.mode === 'dark';

  const badgeCol = useMemo(() => table.columns.find((c) => c.isBadge), [table.columns]);

  const statusOptions = useMemo(() => {
    if (!badgeCol) return [];
    const unique = new Set<string>();
    table.rows.forEach((r) => {
      const v = r[badgeCol.key];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        unique.add(String(v));
      }
    });
    return unique.size > 1 ? ['Tümü', ...Array.from(unique)] : [];
  }, [badgeCol, table.rows]);

  const processedRows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    let rows = table.rows.filter((row) => {
      if (badgeCol && statusFilter !== 'Tümü' && String(row[badgeCol.key]) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return Object.values(row).some((val) =>
        String(val ?? '').toLocaleLowerCase('tr-TR').includes(q)
      );
    });

    if (sortKey) {
      rows = [...rows].sort((a, b) => {
        const va = a[sortKey];
        const vb = b[sortKey];
        const na = typeof va === 'number' ? va : parseFloat(String(va ?? '').replace(/[^0-9,.-]/g, '').replace(',', '.'));
        const nb = typeof vb === 'number' ? vb : parseFloat(String(vb ?? '').replace(/[^0-9,.-]/g, '').replace(',', '.'));
        if (!Number.isNaN(na) && !Number.isNaN(nb)) {
          return sortDir === 'asc' ? na - nb : nb - na;
        }
        return sortDir === 'asc'
          ? String(va ?? '').localeCompare(String(vb ?? ''), 'tr')
          : String(vb ?? '').localeCompare(String(va ?? ''), 'tr');
      });
    }

    return rows;
  }, [badgeCol, query, sortDir, sortKey, statusFilter, table.rows]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div
      className={`border ${RADIUS_CLASS[theme.borderRadius]} ${compact ? 'p-3' : 'p-4'} ${
        isDark ? 'border-white/[0.07]' : 'border-zinc-200/90'
      }`}
      style={{ backgroundColor: theme.surface }}
    >
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3
            className={`truncate font-semibold tracking-tight ${compact ? 'text-xs' : 'text-sm'}`}
            style={{ color: theme.text }}
          >
            {table.title}
          </h3>
          {table.subtitle && (
            <p
              className={`mt-0.5 truncate ${compact ? 'text-[10px]' : 'text-[11px]'}`}
              style={{ color: isDark ? '#71717a' : '#64748b' }}
            >
              {table.subtitle}
            </p>
          )}
        </div>

        {table.searchable !== false && (
          <div className="relative w-full sm:w-52">
            <Search
              className={`pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                isDark ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ara..."
              className={`w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs outline-none transition-colors ${
                isDark
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-100 placeholder:text-zinc-600 focus:border-white/[0.18]'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
              }`}
            />
          </div>
        )}
      </div>

      {statusOptions.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {statusOptions.map((opt) => {
            const active = statusFilter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  active
                    ? isDark
                      ? 'bg-white/[0.12] text-white'
                      : 'bg-zinc-900 text-white'
                    : isDark
                      ? 'bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {processedRows.length === 0 ? (
        <div
          className={`rounded-lg border border-dashed py-8 text-center text-xs ${
            isDark ? 'border-white/[0.08] text-zinc-500' : 'border-zinc-200 text-zinc-500'
          }`}
        >
          Eşleşen kayıt yok.
        </div>
      ) : compact ? (
        <div className="space-y-2">
          {processedRows.map((row, rIdx) => {
            const primaryCol = table.columns[1] || table.columns[0];
            const idCol = table.columns[0];
            const secondaryCols = table.columns.filter(
              (c) => c.key !== primaryCol?.key && c.key !== badgeCol?.key && c.key !== idCol?.key
            );
            return (
              <div
                key={`m-row-${rIdx}`}
                className={`rounded-lg border p-2.5 ${
                  isDark ? 'border-white/[0.06] bg-white/[0.02]' : 'border-zinc-200 bg-zinc-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium" style={{ color: theme.text }}>
                      {String(row[primaryCol.key] ?? '')}
                    </p>
                    {idCol && idCol.key !== primaryCol.key && (
                      <p className="text-[10px] text-zinc-500">
                        {String(row[idCol.key] ?? '')}
                      </p>
                    )}
                  </div>
                  {badgeCol && (
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-medium ${getBadgeClasses(
                        String(row[badgeCol.key] ?? ''),
                        isDark
                      )}`}
                    >
                      {String(row[badgeCol.key] ?? '')}
                    </span>
                  )}
                </div>
                {secondaryCols.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1">
                    {secondaryCols.slice(0, 4).map((col) => (
                      <div key={col.key} className="min-w-0">
                        <span className="block truncate text-[9px] text-zinc-500">
                          {col.label}
                        </span>
                        <span
                          className="block truncate text-[11px] font-medium tabular-nums"
                          style={{ color: theme.text }}
                        >
                          {String(row[col.key] ?? '')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr
                className={`border-b ${
                  isDark ? 'border-white/[0.07] text-zinc-500' : 'border-zinc-200 text-zinc-500'
                }`}
              >
                {table.columns.map((col) => {
                  const alignClass =
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left';
                  return (
                    <th key={col.key} className={`whitespace-nowrap px-3 py-2 font-medium ${alignClass}`}>
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 transition-colors ${
                          isDark ? 'hover:text-zinc-200' : 'hover:text-zinc-900'
                        }`}
                      >
                        {col.label}
                        <ArrowUpDown className={`h-3 w-3 ${sortKey === col.key ? 'opacity-100' : 'opacity-35'}`} />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {processedRows.map((row, rIdx) => (
                <tr
                  key={`d-row-${rIdx}`}
                  className={`border-b transition-colors last:border-b-0 ${
                    isDark
                      ? 'border-white/[0.04] hover:bg-white/[0.025]'
                      : 'border-zinc-100 hover:bg-zinc-50'
                  }`}
                >
                  {table.columns.map((col) => {
                    const val = String(row[col.key] ?? '');
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right tabular-nums'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    return (
                      <td
                        key={col.key}
                        className={`whitespace-nowrap px-3 py-2.5 ${alignClass}`}
                        style={{ color: theme.text }}
                      >
                        {col.isBadge ? (
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium ${getBadgeClasses(
                              val,
                              isDark
                            )}`}
                          >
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
      )}
    </div>
  );
};
