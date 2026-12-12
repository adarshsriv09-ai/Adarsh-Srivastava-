import { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, FileSpreadsheet, Upload } from 'lucide-react';
import { SAMPLE_DATASETS, type SampleDatasetSpec } from '../utils/sampleDatasets';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onSampleSelected: (sample: SampleDatasetSpec) => void;
  isParsing: boolean;
  parseError: string | null;
  onDismissError: () => void;
}

export function UploadWorkspace({
  onFileSelected,
  onSampleSelected,
  isParsing,
  parseError,
  onDismissError,
}: UploadWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <main className="max-w-[1440px] mx-auto px-6 py-10 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <section className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-blue-700 tracking-wide">
              Automated Data Profiling & Modeling Strategy
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight leading-tight max-w-2xl">
              Turn raw spreadsheets into a rigorous machine learning blueprint
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Upload any CSV or multi-sheet Excel workbook. Statistical profiling, semantic type
              inference, and outlier checks run directly in your browser before a compact summary
              is sent to Gemini for algorithm ranking and preprocessing design.
            </p>
          </div>

          <div className="mt-8 space-y-4">
            {parseError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-4 p-4 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Unable to load dataset</p>
                    <p className="text-red-800 mt-0.5">{parseError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissError}
                  className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isParsing && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isParsing) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Upload CSV or Excel dataset"
              className={`cursor-pointer rounded-xl border-2 border-dashed p-8 transition-colors text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                isDragging
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleInputChange}
                className="hidden"
              />
              <div className="mx-auto w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-4">
                <Upload className="w-5 h-5 text-blue-700" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {isParsing ? 'Parsing and profiling dataset...' : 'Drop your dataset here, or click to browse'}
              </p>
              <p className="text-xs text-slate-500 mt-1.5">
                Supports .csv, .xlsx, and .xls files · Multi-sheet workbooks supported
              </p>
              <div className="mt-5">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0">
                  Select File
                </span>
              </div>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Try with a Sample Dataset
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Load a curated dataset to test local statistical profiling and Gemini modeling advice immediately.
            </p>

            <div className="mt-6 divide-y divide-slate-200 border-t border-b border-slate-200">
              {SAMPLE_DATASETS.map((sample) => (
                <div
                  key={sample.id}
                  className="py-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {sample.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {sample.subtitle}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500 mt-1.5">
                      {sample.fileName} · {sample.rowsEstimate}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isParsing}
                    onClick={() => onSampleSelected(sample)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <span>Load</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-6 leading-relaxed">
            Privacy guard: Raw rows stay in your browser. Only compressed schema statistics and 5
            truncated sample rows are sent to the server for advisory generation.
          </p>
        </aside>
      </div>

      <section aria-label="Pipeline capabilities" className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-slate-500">01</p>
          <h3 className="text-sm font-semibold text-slate-900">Resilient Multi-Format Parsing</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Handles UTF-8 BOMs, unnamed or duplicate headers, Excel serial dates, and multi-sheet switching.
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-slate-500">02</p>
          <h3 className="text-sm font-semibold text-slate-900">Exact Statistical Profiling</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Computes skewness, IQR outliers, duplicate ratios, cardinality, and semantic types locally.
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-slate-500">03</p>
          <h3 className="text-sm font-semibold text-slate-900">Dynamic Algorithm Ranking</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Evaluates supervised, unsupervised, time-series, and survival models tailored to your schema.
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-slate-500">04</p>
          <h3 className="text-sm font-semibold text-slate-900">Actionable Pipeline Blueprint</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Delivers ordered preprocessing steps, feature ideas, leakage checks, and starter Python code.
          </p>
        </div>
      </section>
    </main>
  );
}
