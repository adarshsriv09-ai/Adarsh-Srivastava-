import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, FileSpreadsheet, Layers } from 'lucide-react';
import type { ColumnProfile, DatasetOverview, SemanticType } from '../types/analytics';

interface OverviewAndChartsProps {
  overview: DatasetOverview;
  columns: ColumnProfile[];
  onSheetChange: (sheetName: string) => void;
  onJumpToAdvisory: () => void;
  advisoryStatus: 'idle' | 'loading' | 'ready' | 'error';
}

const TYPE_COLORS: Record<SemanticType, string> = {
  'Numeric (Continuous)': '#1D4ED8',
  'Numeric (Discrete)': '#3B82F6',
  Categorical: '#0F766E',
  Boolean: '#0284C7',
  Datetime: '#D97706',
  'Text / Free-form': '#475569',
  'Identifier (High-Cardinality ID)': '#94A3B8',
};

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OverviewAndCharts({
  overview,
  columns,
  onSheetChange,
  onJumpToAdvisory,
  advisoryStatus,
}: OverviewAndChartsProps) {
  const missingChartData = useMemo(() => {
    return columns
      .filter((col) => Number.isFinite(col.missingPercentage) && col.missingPercentage > 0)
      .sort((a, b) => b.missingPercentage - a.missingPercentage)
      .slice(0, 15)
      .map((col) => ({
        name: col.name.length > 18 ? `${col.name.slice(0, 16)}…` : col.name,
        fullName: col.name,
        missingPct: Number.isFinite(col.missingPercentage) ? col.missingPercentage : 0,
        missingCount: Number.isFinite(col.missingCount) ? col.missingCount : 0,
      }));
  }, [columns]);

  const typeDistData = useMemo(() => {
    const counts = new Map<SemanticType, number>();
    for (const col of columns) {
      counts.set(col.semanticType, (counts.get(col.semanticType) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([type, count]) => ({
        type,
        count,
        color: TYPE_COLORS[type] ?? '#64748B',
      }))
      .sort((a, b) => b.count - a.count);
  }, [columns]);

  const healthLabel =
    overview.dataHealthScore >= 85
      ? 'Healthy'
      : overview.dataHealthScore >= 65
        ? 'Moderate'
        : 'Needs Attention';

  const healthTextColor =
    overview.dataHealthScore >= 85
      ? 'text-emerald-700'
      : overview.dataHealthScore >= 65
        ? 'text-amber-700'
        : 'text-red-700';

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Active Dataset</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatFileSize(overview.fileSizeBytes)}</span>
            {overview.activeSheet && (
              <>
                <span aria-hidden="true">·</span>
                <span>Sheet: {overview.activeSheet}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 truncate">
            {overview.fileName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {overview.sheetNames.length > 1 && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <Layers className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span>Worksheet:</span>
              <select
                value={overview.activeSheet ?? overview.sheetNames[0]}
                onChange={(e) => onSheetChange(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {overview.sheetNames.map((sheet) => (
                  <option key={sheet} value={sheet}>
                    {sheet}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={onJumpToAdvisory}
            className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {advisoryStatus === 'loading'
              ? 'Generating AI Advisory...'
              : advisoryStatus === 'ready'
                ? 'View AI Advisory (Ready)'
                : advisoryStatus === 'error'
                  ? 'View AI Advisory Error'
                  : 'View AI Advisory'}
          </button>
        </div>
      </div>

      <section
        aria-label="Dataset overview metrics"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Rows</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {overview.totalRows.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {overview.totalCells.toLocaleString()} total cells
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Columns</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {overview.totalColumns.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {typeDistData.length} semantic types
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Missing Values</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {overview.missingPercentage}%
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {overview.totalMissingCells.toLocaleString()} missing cells
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Duplicate Rows</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {overview.duplicateRowCount.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {overview.duplicateRowPercentage}% of rows
          </p>
        </div>

        <div className="p-5 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Data Health Score</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {overview.dataHealthScore}
            </span>
            <span className="text-xs font-mono text-slate-400">/ 100</span>
            <span className={`text-xs font-semibold ${healthTextColor}`}>
              · {healthLabel}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            C {overview.healthBreakdown.completenessScore} · U {overview.healthBreakdown.uniquenessScore} · S {overview.healthBreakdown.consistencyScore}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Missing Values by Column (%)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Top 15 columns containing missing or null entries
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
              {missingChartData.length} affected
            </span>
          </div>

          {missingChartData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 text-center px-6">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-900">
                Zero missing values detected
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Every cell across all {overview.totalColumns} columns and {overview.totalRows.toLocaleString()} rows contains a populated value.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={missingChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(value: unknown, _name: unknown, props: { payload?: { missingCount?: number; fullName?: string } }) => {
                      const num = Number(value);
                      const pctText = Number.isFinite(num) ? num.toFixed(2) : '0.00';
                      return [
                        `${pctText}% (${props?.payload?.missingCount ?? 0} rows)`,
                        props?.payload?.fullName ?? 'Missing',
                      ];
                    }}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                    }}
                  />
                  <Bar dataKey="missingPct" fill="#D97706" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Column Semantic Types
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Programmatic classification across {overview.totalColumns} columns
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeDistData}
                    dataKey="count"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {typeDistData.map((entry) => (
                      <Cell key={entry.type} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [`${value} columns`, String(name)]}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              {typeDistData.map((item) => (
                <div key={item.type} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-slate-700 truncate">{item.type}</span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
