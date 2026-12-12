import { RotateCcw } from 'lucide-react';
import type { HealthResponse } from '../types/analytics';

export type WorkspaceTab = 'overview' | 'columns' | 'preview' | 'advisory';

interface TopBarProps {
  hasDataset: boolean;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onReset: () => void;
  health: HealthResponse | null;
  healthLoading: boolean;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'columns', label: 'Column Profiler' },
  { id: 'preview', label: 'Data Preview' },
  { id: 'advisory', label: 'AI Advisory' },
];

export function TopBar({
  hasDataset,
  activeTab,
  onSelectTab,
  onReset,
  health,
  healthLoading,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          AI-Powered Data Analytics Advisor
        </span>

        {hasDataset ? (
          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-6 h-full"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                    isActive
                      ? 'text-blue-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-500">
            <span className="whitespace-nowrap shrink-0">Local Profiling</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap shrink-0">ML Strategy</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap shrink-0">Pipeline Blueprint</span>
          </div>
        )}

        <div className="flex items-center gap-4 shrink-0">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 ${
              healthLoading
                ? 'bg-slate-50 border-slate-200 text-slate-600'
                : health?.apiConfigured
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${
                healthLoading
                  ? 'bg-slate-400'
                  : health?.apiConfigured
                    ? 'bg-emerald-600'
                    : 'bg-amber-600'
              }`}
            />
            <span>
              {healthLoading
                ? 'Checking API...'
                : health?.apiConfigured
                  ? 'Gemini API Connected'
                  : 'API Key Missing'}
            </span>
          </div>

          {hasDataset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset / Upload New Dataset</span>
            </button>
          )}
        </div>
      </div>

      {hasDataset && (
        <div className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
