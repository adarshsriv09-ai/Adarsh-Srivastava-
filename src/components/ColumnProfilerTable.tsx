import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import type { ColumnProfile, SemanticType } from '../types/analytics';

interface ColumnProfilerTableProps {
  columns: ColumnProfile[];
}

type SortField = 'index' | 'name' | 'semanticType' | 'missingPercentage' | 'uniqueCount' | 'outliers';
type SortDirection = 'asc' | 'desc';

function formatStat(val: number | undefined): string {
  if (val === undefined || !Number.isFinite(val)) return '—';
  if (Math.abs(val) >= 10000) return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return Number.isInteger(val) ? val.toLocaleString() : val.toFixed(2);
}

export function ColumnProfilerTable({ columns }: ColumnProfilerTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | SemanticType>('ALL');
  const [sortField, setSortField] = useState<SortField>('index');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [selectedColumnName, setSelectedColumnName] = useState<string>(columns[0]?.name ?? '');

  const availableTypes = useMemo(() => {
    const set = new Set<SemanticType>();
    columns.forEach((c) => set.add(c.semanticType));
    return Array.from(set);
  }, [columns]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = columns.filter((col) => {
      if (typeFilter !== 'ALL' && col.semanticType !== typeFilter) return false;
      if (!q) return true;
      return (
        col.name.toLowerCase().includes(q) ||
        col.semanticType.toLowerCase().includes(q) ||
        col.flags.some((f) => f.toLowerCase().includes(q))
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'index':
          cmp = a.index - b.index;
          break;
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'semanticType':
          cmp = a.semanticType.localeCompare(b.semanticType);
          break;
        case 'missingPercentage':
          cmp = a.missingPercentage - b.missingPercentage;
          break;
        case 'uniqueCount':
          cmp = a.uniqueCount - b.uniqueCount;
          break;
        case 'outliers':
          cmp = (a.numericStats?.iqrOutlierCount ?? -1) - (b.numericStats?.iqrOutlierCount ?? -1);
          break;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [columns, searchQuery, typeFilter, sortField, sortDirection]);

  const selectedColumn = useMemo(() => {
    return (
      columns.find((c) => c.name === selectedColumnName) ??
      filteredAndSorted[0] ??
      columns[0] ??
      null
    );
  }, [columns, filteredAndSorted, selectedColumnName]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'index' || field === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Column Statistical Profiler
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any row to inspect quartiles, skewness, and top value frequencies
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search columns..."
                aria-label="Search columns"
                className="pl-8 pr-3 py-1.5 w-48 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | SemanticType)}
              aria-label="Filter by semantic type"
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="ALL">All Types ({columns.length})</option>
              {availableTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900"
                  >
                    <span>Column</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('semanticType')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900"
                  >
                    <span>Semantic Type</span>
                    {renderSortIcon('semanticType')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('missingPercentage')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Missing</span>
                    {renderSortIcon('missingPercentage')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('uniqueCount')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Unique</span>
                    {renderSortIcon('uniqueCount')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('outliers')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 ml-auto"
                  >
                    <span>Outliers</span>
                    {renderSortIcon('outliers')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No columns match your search or type filter.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((col) => {
                  const isSelected = selectedColumn?.name === col.name;
                  return (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColumnName(col.name)}
                      className={`h-11 cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-4 font-medium text-slate-900 max-w-[200px] truncate">
                        {col.name}
                      </td>
                      <td className="py-2 px-4 text-slate-600 whitespace-nowrap">
                        {col.semanticType}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            col.missingPercentage > 20
                              ? 'text-red-700 font-semibold'
                              : col.missingPercentage > 0
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {col.missingPercentage}%
                        </span>
                        <span className="text-slate-400 ml-1">({col.missingCount})</span>
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {col.numericStats ? col.numericStats.iqrOutlierCount.toLocaleString() : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        {selectedColumn ? (
          <>
            <div className="border-b border-slate-200 pb-4">
              <p className="text-xs text-slate-500">{selectedColumn.semanticType}</p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5 break-words">
                {selectedColumn.name}
              </h3>
              <p className="text-xs font-mono tabular-nums text-slate-600 mt-1.5">
                {selectedColumn.nonNullCount.toLocaleString()} non-null ·{' '}
                {selectedColumn.uniqueCount.toLocaleString()} unique (
                {(selectedColumn.uniquenessRatio * 100).toFixed(1)}%)
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">Sample Non-Null Values</h4>
              {selectedColumn.sampleValues.length === 0 ? (
                <p className="text-xs text-slate-500">All values in this column are null.</p>
              ) : (
                <div className="space-y-1.5 font-mono text-xs text-slate-700">
                  {selectedColumn.sampleValues.map((val, i) => (
                    <div
                      key={i}
                      className="px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 truncate"
                      title={val}
                    >
                      {val}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedColumn.numericStats && (
              <div className="border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold text-slate-700 mb-3">
                  Numeric Distribution
                </h4>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Min</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.min)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Max</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.max)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Mean</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.mean)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Median</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.median)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Q1 (25%)</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.q1)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Q3 (75%)</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.q3)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Std Dev</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.stdDev)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-1">
                    <dt className="text-slate-500">Skewness</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {formatStat(selectedColumn.numericStats.skewness)}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-600">IQR Outlier Count</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {selectedColumn.numericStats.iqrOutlierCount.toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            {selectedColumn.topValues && selectedColumn.topValues.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold text-slate-700 mb-3">
                  Top Frequent Values
                </h4>
                <div className="space-y-2.5">
                  {selectedColumn.topValues.map((tv, idx) => (
                    <div key={`${tv.value}-${idx}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-800 truncate" title={tv.value}>
                          {tv.value}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {tv.count} ({tv.percentage}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(2, tv.percentage))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedColumn.flags.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold text-slate-700 mb-2">Quality Observations</h4>
                <ul className="space-y-1 text-xs text-amber-800">
                  {selectedColumn.flags.map((flag, idx) => (
                    <li key={idx}>· {flag}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-500">Select a column to inspect its statistics.</p>
        )}
      </aside>
    </div>
  );
}
