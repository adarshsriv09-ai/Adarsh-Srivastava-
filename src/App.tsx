import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { UploadWorkspace } from './components/UploadWorkspace';
import { OverviewAndCharts } from './components/OverviewAndCharts';
import { ColumnProfilerTable } from './components/ColumnProfilerTable';
import { DataPreviewTable } from './components/DataPreviewTable';
import { AdvisoryPanel } from './components/AdvisoryPanel';
import {
  loadDatasetSource,
  profileDatasetSource,
  type ParsedWorkbookMeta,
} from './utils/dataProfiler';
import type { SampleDatasetSpec } from './utils/sampleDatasets';
import type {
  AdvisoryReport,
  ApiErrorPayload,
  CompactDatasetProfile,
  FullProfileResult,
  HealthResponse,
} from './types/analytics';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [sourceMeta, setSourceMeta] = useState<ParsedWorkbookMeta | null>(null);
  const [profile, setProfile] = useState<FullProfileResult | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [advisoryReport, setAdvisoryReport] = useState<AdvisoryReport | null>(null);
  const [advisoryLoading, setAdvisoryLoading] = useState(false);
  const [advisoryError, setAdvisoryError] = useState<ApiErrorPayload | null>(null);
  const [customGoal, setCustomGoal] = useState('');

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthResponse) => {
        if (active) {
          setHealth(data);
          setHealthLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setHealth({ status: 'error', apiConfigured: false });
          setHealthLoading(false);
        }
      });

    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const triggerGeminiAnalysis = useCallback(
    async (compactProfile: CompactDatasetProfile, goalText: string) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqId = ++requestSeqRef.current;

      setAdvisoryLoading(true);
      setAdvisoryError(null);

      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            datasetProfile: compactProfile,
            customGoal: goalText.trim() || undefined,
          }),
          signal: controller.signal,
        });

        const data = await response.json();

        if (reqId !== requestSeqRef.current) {
          return;
        }

        if (!response.ok) {
          const errPayload: ApiErrorPayload = {
            error: data?.error ?? `Request failed with status ${response.status}`,
            code: data?.code ?? `HTTP_${response.status}`,
            details: data?.details,
          };
          setAdvisoryError(errPayload);
          setAdvisoryReport(null);
          return;
        }

        setAdvisoryReport(data as AdvisoryReport);
        setAdvisoryError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (reqId !== requestSeqRef.current) {
          return;
        }
        setAdvisoryError({
          error:
            err instanceof Error
              ? err.message
              : 'Network error communicating with the analysis server.',
          code: 'NETWORK_ERROR',
          details: 'Verify the server is running and retry.',
        });
        setAdvisoryReport(null);
      } finally {
        if (reqId === requestSeqRef.current) {
          setAdvisoryLoading(false);
        }
      }
    },
    []
  );

  const handleReset = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    requestSeqRef.current++;

    setSourceMeta(null);
    setProfile(null);
    setAdvisoryReport(null);
    setAdvisoryError(null);
    setAdvisoryLoading(false);
    setParseError(null);
    setCustomGoal('');
    setActiveTab('overview');
  }, []);

  const processLoadedMeta = useCallback(
    (meta: ParsedWorkbookMeta, sheetName?: string) => {
      const profiled = profileDatasetSource(meta, sheetName);
      setSourceMeta(meta);
      setProfile(profiled);
      setActiveTab('overview');
      setAdvisoryReport(null);
      setAdvisoryError(null);
      void triggerGeminiAnalysis(profiled.compactProfile, customGoal);
    },
    [customGoal, triggerGeminiAnalysis]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsParsing(true);
      setParseError(null);
      abortControllerRef.current?.abort();

      try {
        const meta = await loadDatasetSource(file);
        processLoadedMeta(meta);
      } catch (err) {
        setParseError(
          err instanceof Error ? err.message : 'Unable to parse the selected file.'
        );
      } finally {
        setIsParsing(false);
      }
    },
    [processLoadedMeta]
  );

  const handleSampleSelected = useCallback(
    async (sample: SampleDatasetSpec) => {
      setIsParsing(true);
      setParseError(null);
      abortControllerRef.current?.abort();

      try {
        const blob = new Blob([sample.csvContent], { type: 'text/csv;charset=utf-8' });
        const file = new File([blob], sample.fileName, { type: 'text/csv' });
        const meta = await loadDatasetSource(file);
        processLoadedMeta(meta);
      } catch (err) {
        setParseError(
          err instanceof Error ? err.message : 'Failed to load sample dataset.'
        );
      } finally {
        setIsParsing(false);
      }
    },
    [processLoadedMeta]
  );

  const handleSheetChange = useCallback(
    (sheetName: string) => {
      if (!sourceMeta) return;
      try {
        setParseError(null);
        processLoadedMeta(sourceMeta, sheetName);
      } catch (err) {
        setParseError(
          err instanceof Error ? err.message : `Failed to profile worksheet "${sheetName}".`
        );
      }
    },
    [processLoadedMeta, sourceMeta]
  );

  const handleRunAnalysis = useCallback(
    (goalOverride?: string) => {
      if (!profile) return;
      const goalToUse = goalOverride !== undefined ? goalOverride : customGoal;
      void triggerGeminiAnalysis(profile.compactProfile, goalToUse);
    },
    [customGoal, profile, triggerGeminiAnalysis]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        hasDataset={Boolean(profile)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onReset={handleReset}
        health={health}
        healthLoading={healthLoading}
      />

      {!profile ? (
        <UploadWorkspace
          onFileSelected={handleFileSelected}
          onSampleSelected={handleSampleSelected}
          isParsing={isParsing}
          parseError={parseError}
          onDismissError={() => setParseError(null)}
        />
      ) : (
        <main className="max-w-[1440px] w-full mx-auto px-6 py-8 flex-1 space-y-6">
          {parseError && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs flex items-center justify-between gap-4"
            >
              <span>{parseError}</span>
              <button
                type="button"
                onClick={() => setParseError(null)}
                className="font-medium text-red-700 hover:text-red-900 shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewAndCharts
              overview={profile.overview}
              columns={profile.columns}
              onSheetChange={handleSheetChange}
              onJumpToAdvisory={() => setActiveTab('advisory')}
              advisoryStatus={
                advisoryLoading
                  ? 'loading'
                  : advisoryError
                    ? 'error'
                    : advisoryReport
                      ? 'ready'
                      : 'idle'
              }
            />
          )}

          {activeTab === 'columns' && (
            <ColumnProfilerTable columns={profile.columns} />
          )}

          {activeTab === 'preview' && (
            <DataPreviewTable headers={profile.headers} allRows={profile.allRows} />
          )}

          {activeTab === 'advisory' && (
            <AdvisoryPanel
              overview={profile.overview}
              report={advisoryReport}
              loading={advisoryLoading}
              error={advisoryError}
              customGoal={customGoal}
              onCustomGoalChange={setCustomGoal}
              onRunAnalysis={handleRunAnalysis}
            />
          )}
        </main>
      )}
    </div>
  );
}
