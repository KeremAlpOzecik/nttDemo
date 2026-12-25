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
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (
    val.includes('kritik') ||
    val.includes('gecik') ||
    val.includes('iptal') ||
    val.includes('risk') ||
    val.includes('sorun')
  ) {
    return isDark
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (
    val.includes('hazırlan') ||
    val.includes('hazirlan') ||
    val.includes('beklemede') ||
    val.includes('kısmi') ||
    val.includes('kismi')
  ) {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return isDark
    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border-sky-200';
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
        isDark ? 'border-white/[0.08] shadow-lg shadow-black/20' : 'border-slate-200/90 shadow-sm'
      }`}
      style={{
        backgroundColor: isDark ? `${theme.surface}E6` : theme.surface,
      }}
    >
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className={`truncate font-semibold ${compact ? 'text-xs' : 'text-sm'}`} style={{ color: theme.text }}>
            {table.title}
          </h3>
          {table.subtitle && (
            <p
              className={`mt-0.5 truncate ${compact ? 'text-[10px]' : 'text-xs'}`}
              style={{ color: isDark ? 'rgba(203,213,225,0.6)' : 'rgba(15,23,42,0.55)' }}
            >
              {table.subtitle}
            </p>
          )}
        </div>

        {table.searchable !== false && (
          <div className="relative w-full sm:w-56">
            <Search
              className={`pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ara..."
              className={`w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs outline-none transition-colors ${
                isDark
                  ? 'border-white/10 bg-white/[0.04] text-slate-100 placeholder:text-slate-500 focus:border-white/25'
                  : 'border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-slate-400'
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
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-all ${
                  active
                    ? 'border-transparent text-white shadow-sm'
                    : isDark
                      ? 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                      : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
                style={active ? { backgroundColor: theme.primary } : undefined}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {processedRows.length === 0 ? (
        <div
          className={`rounded-xl border border-dashed py-8 text-center text-xs ${
            isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'
          }`}
        >
          Filtreyle eşleşen kayıt bulunamadı.
        </div>
      ) : compact ? (
        /* Mobile-compact card view */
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
                className={`rounded-xl border p-2.5 ${
                  isDark ? 'border-white/[0.07] bg-white/[0.025]' : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold" style={{ color: theme.text }}>
                      {String(row[primaryCol.key] ?? '')}
                    </p>
                    {idCol && idCol.key !== primaryCol.key && (
                      <p
                        className="text-[10px]"
                        style={{ color: isDark ? 'rgba(148,163,184,0.8)' : 'rgba(71,85,105,0.8)' }}
                      >
                        {String(row[idCol.key] ?? '')}
                      </p>
                    )}
                  </div>
                  {badgeCol && (
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold ${getBadgeClasses(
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
                        <span
                          className="block truncate text-[9px]"
                          style={{ color: isDark ? 'rgba(148,163,184,0.7)' : 'rgba(100,116,139,0.85)' }}
                        >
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
        /* Desktop sortable table */
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr
                className={`border-b ${
                  isDark ? 'border-white/[0.08] text-slate-400' : 'border-slate-200 text-slate-500'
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
                    <th key={col.key} className={`whitespace-nowrap px-3 py-2.5 font-semibold ${alignClass}`}>
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 transition-colors ${
                          isDark ? 'hover:text-slate-200' : 'hover:text-slate-900'
                        }`}
                      >
                        {col.label}
                        <ArrowUpDown className={`h-3 w-3 ${sortKey === col.key ? 'opacity-100' : 'opacity-40'}`} />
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
                      ? 'border-white/[0.05] hover:bg-white/[0.035]'
                      : 'border-slate-100 hover:bg-slate-50'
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
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getBadgeClasses(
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
