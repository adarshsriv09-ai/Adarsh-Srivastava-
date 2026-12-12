import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

interface DataPreviewTableProps {
  headers: string[];
  allRows: Record<string, string | null>[];
}

export function DataPreviewTable({ headers, allRows }: DataPreviewTableProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const visibleRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) {
      return allRows.slice(0, 15).map((row, index) => ({ row, rowIndex: index + 1 }));
    }
    const matches: { row: Record<string, string | null>; rowIndex: number }[] = [];
    for (let i = 0; i < allRows.length; i++) {
      const row = allRows[i];
      const hit = headers.some((h) => {
        const val = row[h];
        return val !== null && val.toLowerCase().includes(q);
      });
      if (hit) {
        matches.push({ row, rowIndex: i + 1 });
        if (matches.length >= 15) break;
      }
    }
    return matches;
  }, [allRows, headers, searchTerm]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Data Preview
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            Showing {visibleRows.length} of {allRows.length.toLocaleString()} parsed rows
            {searchTerm.trim() ? ' (filtered, capped at 15 rows)' : ' (first 15 rows)'}
          </p>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search cell values..."
            aria-label="Search rows in data preview"
            className="pl-8 pr-3 py-1.5 w-64 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
              <th className="py-2.5 px-4 font-mono text-slate-400 border-r border-slate-200 whitespace-nowrap w-14">
                #
              </th>
              {headers.map((header) => (
                <th
                  key={header}
                  className="py-2.5 px-4 whitespace-nowrap font-semibold text-slate-700"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={headers.length + 1} className="py-10 text-center text-slate-500">
                  No rows match "{searchTerm}".
                </td>
              </tr>
            ) : (
              visibleRows.map(({ row, rowIndex }) => (
                <tr key={rowIndex} className="h-10 hover:bg-slate-50 transition-colors">
                  <td className="py-2 px-4 font-mono tabular-nums text-slate-400 border-r border-slate-200 whitespace-nowrap">
                    {rowIndex}
                  </td>
                  {headers.map((header) => {
                    const val = row[header];
                    return (
                      <td
                        key={header}
                        className="py-2 px-4 max-w-[260px] truncate whitespace-nowrap text-slate-800"
                        title={val ?? 'NULL'}
                      >
                        {val === null ? (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-mono text-[11px]">
                            NULL
                          </span>
                        ) : (
                          val
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
