import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  RefreshCw,
} from 'lucide-react';
import type {
  AdvisoryReport,
  ApiErrorPayload,
  DatasetOverview,
} from '../types/analytics';
import { buildMarkdownReport, triggerTextDownload } from '../utils/reportExport';

interface AdvisoryPanelProps {
  overview: DatasetOverview;
  report: AdvisoryReport | null;
  loading: boolean;
  error: ApiErrorPayload | null;
  customGoal: string;
  onCustomGoalChange: (val: string) => void;
  onRunAnalysis: (goalOverride?: string) => void;
}

type AdvisorySubTab = 'executive' | 'objectives' | 'features' | 'blueprint';

const SUB_TABS: { id: AdvisorySubTab; label: string }[] = [
  { id: 'executive', label: '01. Executive & Quality' },
  { id: 'objectives', label: '02. Objectives & Algorithms' },
  { id: 'features', label: '03. Features & Validation' },
  { id: 'blueprint', label: '04. Visuals, Actions & Code' },
];

function getSeverityColor(severity: string): string {
  if (severity === 'High') return 'text-red-700 font-semibold';
  if (severity === 'Medium') return 'text-amber-700 font-semibold';
  return 'text-slate-600 font-medium';
}

function getPriorityColor(priority: string): string {
  if (priority === 'Immediate') return 'text-red-700 font-semibold';
  if (priority === 'Short-Term') return 'text-blue-700 font-semibold';
  return 'text-slate-700 font-medium';
}

export function AdvisoryPanel({
  overview,
  report,
  loading,
  error,
  customGoal,
  onCustomGoalChange,
  onRunAnalysis,
}: AdvisoryPanelProps) {
  const [subTab, setSubTab] = useState<AdvisorySubTab>('executive');
  const [selectedObjectiveIdx, setSelectedObjectiveIdx] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setSelectedObjectiveIdx(0);
  }, [report]);

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRunAnalysis(customGoal);
  };

  const handleExportMarkdown = () => {
    if (!report) return;
    const md = buildMarkdownReport(overview, report);
    const base = overview.fileName.replace(/\.[^/.]+$/, '');
    triggerTextDownload(md, `${base}_analytics_advisory.md`, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    if (!report) return;
    const base = overview.fileName.replace(/\.[^/.]+$/, '');
    triggerTextDownload(
      JSON.stringify(report, null, 2),
      `${base}_analytics_advisory.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleCopyCode = async () => {
    const code = report?.implementationBlueprint.pythonStarterPipeline;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard may be restricted in certain iframe contexts; ignore silently
    }
  };

  const activeObjective =
    report?.analyticalObjectives[selectedObjectiveIdx] ??
    report?.analyticalObjectives[0] ??
    null;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Gemini Analytical Strategy & ML Advisory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated strictly from {overview.fileName} schema statistics ({overview.totalRows.toLocaleString()} rows × {overview.totalColumns} columns)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!report || loading}
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>
            <button
              type="button"
              disabled={!report || loading}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleGoalSubmit} className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-200">
          <input
            type="text"
            value={customGoal}
            onChange={(e) => onCustomGoalChange(e.target.value)}
            placeholder="Optional: Specify a custom business or modeling goal (e.g., Predict 90-day churn minimizing false negatives)..."
            aria-label="Custom analytical goal"
            className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Analyzing...' : report ? 'Re-Analyze with Goal' : 'Run Analysis'}</span>
          </button>
        </form>
      </section>

      {error && !loading && (
        <section
          role="alert"
          className="bg-white border border-red-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-red-900">
                  Gemini Analysis Failed
                </h3>
                <span className="text-xs font-mono text-red-700">· {error.code}</span>
              </div>
              <p className="text-sm text-red-800">{error.error}</p>
              {error.details && (
                <p className="text-xs text-red-700">{error.details}</p>
              )}
            </div>
          </div>
          <div>
            <button
              type="button"
              onClick={() => onRunAnalysis(customGoal)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-medium hover:bg-red-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Gemini Analysis</span>
            </button>
          </div>
        </section>
      )}

      {loading && (
        <section
          aria-busy="true"
          aria-label="Generating Gemini analytics advisory"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              Synthesizing ML strategy and preprocessing plan with Gemini...
            </p>
            <p className="text-xs text-slate-500">
              Evaluating {overview.totalColumns} column distributions, quality flags, and suitable algorithm families.
            </p>
          </div>

          <div className="space-y-4 animate-pulse">
            <div className="h-5 bg-slate-100 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-full" />
            <div className="h-4 bg-slate-100 rounded w-5/6" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="h-28 bg-slate-100 rounded-lg" />
              <div className="h-28 bg-slate-100 rounded-lg" />
              <div className="h-28 bg-slate-100 rounded-lg" />
            </div>
          </div>
        </section>
      )}

      {report && !loading && (
        <div className="space-y-6">
          <div
            role="tablist"
            aria-label="Advisory report sections"
            className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg overflow-x-auto"
          >
            {SUB_TABS.map((tab) => {
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {subTab === 'executive' && (
            <div className="space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      Domain Inference · {report.executiveSummary.readinessLevel}
                    </p>
                    <h3 className="font-display text-xl font-bold text-slate-900 mt-1">
                      {report.executiveSummary.domain}
                    </h3>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">
                  {report.executiveSummary.overviewNarrative}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2 border-t border-slate-200">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 mb-2.5">
                      Key Structural Strengths
                    </h4>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {report.executiveSummary.keyStrengths.map((item, i) => (
                        <li key={i} className="leading-relaxed">
                          · {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 mb-2.5">
                      Critical Risks & Caveats
                    </h4>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {report.executiveSummary.criticalRisks.map((item, i) => (
                        <li key={i} className="leading-relaxed">
                          · {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-6 border-b border-slate-200">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Data Quality Audit
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Column-level anomalies, leakage warnings, and distributional issues
                  </p>
                </div>

                {report.dataQualityAndPreprocessing.qualityIssues.length === 0 ? (
                  <p className="p-6 text-xs text-slate-600">
                    No major column-level quality issues were flagged.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                          <th className="py-2.5 px-5 whitespace-nowrap">Column</th>
                          <th className="py-2.5 px-5 whitespace-nowrap">Severity</th>
                          <th className="py-2.5 px-5">Detected Issue</th>
                          <th className="py-2.5 px-5">Modeling Impact</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs">
                        {report.dataQualityAndPreprocessing.qualityIssues.map((q, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-3 px-5 font-mono font-medium text-slate-900 whitespace-nowrap">
                              {q.column}
                            </td>
                            <td className={`py-3 px-5 whitespace-nowrap ${getSeverityColor(q.severity)}`}>
                              {q.severity}
                            </td>
                            <td className="py-3 px-5 text-slate-800">{q.issue}</td>
                            <td className="py-3 px-5 text-slate-600">{q.impact}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="mb-5">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Ordered Preprocessing Sequence
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recommended execution order to prevent data leakage and preserve signal
                  </p>
                </div>

                <div className="divide-y divide-slate-200 border-t border-slate-200">
                  {report.dataQualityAndPreprocessing.preprocessingSteps.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start text-xs"
                    >
                      <div className="md:col-span-4 space-y-1">
                        <p className="font-mono text-slate-500">
                          Step {String(step.stepNumber).padStart(2, '0')}
                        </p>
                        <p className="font-semibold text-slate-900 text-sm">{step.technique}</p>
                      </div>
                      <div className="md:col-span-3 font-mono text-slate-700 break-words">
                        {step.targetColumns.join(', ') || 'All relevant columns'}
                      </div>
                      <div className="md:col-span-5 text-slate-600 leading-relaxed">
                        {step.rationale}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {subTab === 'objectives' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {report.analyticalObjectives.map((obj, idx) => {
                  const isSelected = idx === selectedObjectiveIdx;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => setSelectedObjectiveIdx(idx)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        isSelected
                          ? 'bg-blue-50/60 border-blue-600'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs text-slate-500">
                        Objective {idx + 1} · {obj.problemType}
                      </p>
                      <h3 className="font-display text-sm font-semibold text-slate-900 mt-1 line-clamp-2">
                        {obj.title}
                      </h3>
                      <p className="text-xs font-mono text-slate-600 mt-2 truncate">
                        Target: {obj.targetVariable}
                      </p>
                    </button>
                  );
                })}
              </div>

              {activeObjective && (
                <div className="space-y-6">
                  <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <div className="border-b border-slate-200 pb-4">
                      <p className="text-xs text-blue-700 font-medium">
                        {activeObjective.problemType} · Target: <span className="font-mono">{activeObjective.targetVariable}</span>
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                        {activeObjective.title}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                      <div>
                        <h4 className="font-semibold text-slate-900 mb-2">
                          Relevant Input Columns ({activeObjective.relevantInputVariables.length})
                        </h4>
                        <p className="font-mono text-slate-700 leading-relaxed">
                          {activeObjective.relevantInputVariables.join(', ') || 'None specified'}
                        </p>
                      </div>

                      <div>
                        <h4 className="font-semibold text-slate-900 mb-2">
                          Excluded Variables & Rationale ({activeObjective.excludedVariables.length})
                        </h4>
                        {activeObjective.excludedVariables.length === 0 ? (
                          <p className="text-slate-500">No columns explicitly excluded.</p>
                        ) : (
                          <ul className="space-y-1.5 text-slate-600">
                            {activeObjective.excludedVariables.map((ex, i) => (
                              <li key={i}>
                                <span className="font-mono font-medium text-slate-900">{ex.column}</span>
                                {' — '}
                                {ex.reason}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </section>

                  <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="p-6 border-b border-slate-200">
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        Ranked Algorithm Recommendations
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Ordered from Rank #1 (Best Fit) based on dataset dimensions, feature types, and problem geometry
                      </p>
                    </div>

                    <div className="divide-y divide-slate-200">
                      {activeObjective.rankedAlgorithms.map((alg) => (
                        <div key={`${alg.rank}-${alg.algorithmName}`} className="p-6 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-0.5">
                              <p className="text-xs text-slate-500">
                                Rank #{alg.rank} · {alg.family}
                              </p>
                              <h4 className="font-display text-base font-bold text-slate-900">
                                {alg.algorithmName}
                              </h4>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="w-28 h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-blue-700 rounded-full"
                                  style={{ width: `${alg.fitScore}%` }}
                                />
                              </div>
                              <span className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                                Fit {alg.fitScore}/100
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-slate-700 leading-relaxed max-w-4xl">
                            {alg.rationale}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 text-xs">
                            <div>
                              <h5 className="font-semibold text-emerald-800 mb-1.5">Strengths</h5>
                              <ul className="space-y-1 text-slate-700">
                                {alg.pros.map((p, i) => (
                                  <li key={i}>· {p}</li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <h5 className="font-semibold text-amber-800 mb-1.5">Trade-offs</h5>
                              <ul className="space-y-1 text-slate-700">
                                {alg.cons.map((c, i) => (
                                  <li key={i}>· {c}</li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <h5 className="font-semibold text-slate-900 mb-1.5">
                                Key Hyperparameters
                              </h5>
                              <ul className="space-y-1 font-mono text-slate-700">
                                {alg.keyHyperparameters.map((hp, i) => (
                                  <li key={i}>· {hp}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {subTab === 'features' && (
            <div className="space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-6 border-b border-slate-200">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Recommended Engineered Features
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Domain-grounded transformations derived directly from existing columns
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                        <th className="py-2.5 px-5 whitespace-nowrap">New Feature</th>
                        <th className="py-2.5 px-5 whitespace-nowrap">Source Columns</th>
                        <th className="py-2.5 px-5">Transformation</th>
                        <th className="py-2.5 px-5">Expected Signal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {report.featureEngineering.recommendedFeatures.map((f, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="py-3 px-5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {f.newFeatureName}
                          </td>
                          <td className="py-3 px-5 font-mono text-slate-700">
                            {f.sourceColumns.join(', ')}
                          </td>
                          <td className="py-3 px-5 text-slate-800">{f.transformation}</td>
                          <td className="py-3 px-5 text-slate-600">{f.expectedSignal}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-1.5">
                      Encoding & Scaling Strategy
                    </h4>
                    <p className="text-slate-700 leading-relaxed">
                      {report.featureEngineering.encodingAndScalingStrategy}
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-1.5">
                      Feature Selection Methods
                    </h4>
                    <ul className="space-y-1 text-slate-700">
                      {report.featureEngineering.featureSelectionMethods.map((m, i) => (
                        <li key={i}>· {m}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Validation Strategy & Evaluation Metrics
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-1.5">
                      Data Splitting Protocol
                    </h4>
                    <p className="text-slate-700 leading-relaxed">
                      {report.validationAndEvaluation.splittingStrategy}
                    </p>
                  </div>

                  <div>
                    <h4 className="font-semibold text-slate-900 mb-1.5">
                      Leakage Prevention Checklist
                    </h4>
                    <ul className="space-y-1.5 text-slate-700">
                      {report.validationAndEvaluation.leakagePreventionChecks.map((check, i) => (
                        <li key={i}>· {check}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-5">
                  <h4 className="text-xs font-semibold text-slate-900 mb-3">
                    Primary Evaluation Metrics
                  </h4>
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                    {report.validationAndEvaluation.primaryMetrics.map((m, i) => (
                      <div key={i} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                        <div className="md:col-span-3 font-semibold text-slate-900">
                          {m.metricName}
                        </div>
                        <div className="md:col-span-2 font-mono text-slate-500">
                          {m.objectiveId}
                        </div>
                        <div className="md:col-span-7 text-slate-700">{m.interpretation}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {subTab === 'blueprint' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Recommended Exploratory Visuals
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      High-signal charts mapped to exact dataset columns
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200 border-t border-slate-200">
                    {report.visualizationRecommendations.map((vis, i) => (
                      <div key={i} className="py-4 space-y-1.5 text-xs">
                        <p className="text-slate-500">{vis.chartType}</p>
                        <h4 className="text-sm font-semibold text-slate-900">{vis.title}</h4>
                        <p className="font-mono text-slate-600">
                          X: {vis.xAxisColumn} · Y: {vis.yAxisColumn} · Segment: {vis.segmentByColumn}
                        </p>
                        <p className="text-slate-700 leading-relaxed">{vis.analyticalQuestion}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Stakeholder Actions & Business Impact
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Prioritized operational recommendations derived from modeling insights
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200 border-t border-slate-200">
                    {report.businessImpactAndActions.map((act, i) => (
                      <div key={i} className="py-4 space-y-1.5 text-xs">
                        <div className="flex items-center gap-2">
                          <span className={getPriorityColor(act.priority)}>{act.priority}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500">{act.targetAudience}</span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900">
                          {act.recommendation}
                        </h4>
                        <p className="text-slate-700 leading-relaxed">{act.expectedOutcome}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Starter Modeling Pipeline (Python)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Stack: {report.implementationBlueprint.recommendedTechStack.join(' · ')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy Pipeline Code</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto">
                  <code>{report.implementationBlueprint.pythonStarterPipeline}</code>
                </pre>

                <div className="pt-2 border-t border-slate-200">
                  <h4 className="text-xs font-semibold text-slate-900 mb-2">
                    Deployment & Monitoring Considerations
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {report.implementationBlueprint.deploymentConsiderations.map((item, i) => (
                      <li key={i}>· {item}</li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
