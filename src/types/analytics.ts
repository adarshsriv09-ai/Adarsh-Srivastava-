export type SemanticType =
  | 'Numeric (Continuous)'
  | 'Numeric (Discrete)'
  | 'Categorical'
  | 'Boolean'
  | 'Datetime'
  | 'Text / Free-form'
  | 'Identifier (High-Cardinality ID)';

export interface TopValue {
  value: string;
  count: number;
  percentage: number;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  skewness: number;
  iqrOutlierCount: number;
  q1: number;
  q3: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  semanticType: SemanticType;
  totalCount: number;
  nonNullCount: number;
  missingCount: number;
  missingPercentage: number;
  uniqueCount: number;
  uniquenessRatio: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  topValues?: TopValue[];
  flags: string[];
}

export interface DatasetOverview {
  fileName: string;
  fileSizeBytes: number;
  activeSheet: string | null;
  sheetNames: string[];
  totalRows: number;
  totalColumns: number;
  totalCells: number;
  totalMissingCells: number;
  missingPercentage: number;
  duplicateRowCount: number;
  duplicateRowPercentage: number;
  dataHealthScore: number;
  healthBreakdown: {
    completenessScore: number;
    uniquenessScore: number;
    consistencyScore: number;
  };
}

export interface CompactColumnSummary {
  name: string;
  semanticType: SemanticType;
  missingCount: number;
  missingPercentage: number;
  uniqueCount: number;
  uniquenessRatio: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  topValues?: TopValue[];
  flags: string[];
}

export interface CompactDatasetProfile {
  overview: {
    fileName: string;
    activeSheet: string | null;
    totalRows: number;
    totalColumns: number;
    totalMissingCells: number;
    missingPercentage: number;
    duplicateRowCount: number;
    duplicateRowPercentage: number;
    dataHealthScore: number;
  };
  columns: CompactColumnSummary[];
  omittedColumnCount: number;
  omittedColumnsSummary: string;
  qualityFlags: string[];
  sampleRows: Record<string, string>[];
}

export interface FullProfileResult {
  overview: DatasetOverview;
  columns: ColumnProfile[];
  previewRows: Record<string, string | null>[];
  allRows: Record<string, string | null>[];
  headers: string[];
  compactProfile: CompactDatasetProfile;
}

export interface QualityIssue {
  column: string;
  severity: 'High' | 'Medium' | 'Low';
  issue: string;
  impact: string;
}

export interface PreprocessingStep {
  stepNumber: number;
  targetColumns: string[];
  technique: string;
  rationale: string;
}

export interface ExcludedVariable {
  column: string;
  reason: string;
}

export interface RankedAlgorithm {
  rank: number;
  algorithmName: string;
  family: string;
  fitScore: number;
  rationale: string;
  pros: string[];
  cons: string[];
  keyHyperparameters: string[];
}

export interface AnalyticalObjective {
  id: string;
  title: string;
  problemType: string;
  targetVariable: string;
  relevantInputVariables: string[];
  excludedVariables: ExcludedVariable[];
  rankedAlgorithms: RankedAlgorithm[];
}

export interface RecommendedFeature {
  newFeatureName: string;
  sourceColumns: string[];
  transformation: string;
  expectedSignal: string;
}

export interface EvaluationMetric {
  metricName: string;
  objectiveId: string;
  interpretation: string;
}

export interface VisualizationRecommendation {
  title: string;
  chartType: string;
  xAxisColumn: string;
  yAxisColumn: string;
  segmentByColumn: string;
  analyticalQuestion: string;
}

export interface BusinessAction {
  recommendation: string;
  targetAudience: string;
  expectedOutcome: string;
  priority: 'Immediate' | 'Short-Term' | 'Strategic';
}

export interface AdvisoryReport {
  executiveSummary: {
    domain: string;
    readinessLevel: string;
    overviewNarrative: string;
    keyStrengths: string[];
    criticalRisks: string[];
  };
  dataQualityAndPreprocessing: {
    qualityIssues: QualityIssue[];
    preprocessingSteps: PreprocessingStep[];
  };
  analyticalObjectives: AnalyticalObjective[];
  featureEngineering: {
    recommendedFeatures: RecommendedFeature[];
    encodingAndScalingStrategy: string;
    featureSelectionMethods: string[];
  };
  validationAndEvaluation: {
    splittingStrategy: string;
    leakagePreventionChecks: string[];
    primaryMetrics: EvaluationMetric[];
  };
  visualizationRecommendations: VisualizationRecommendation[];
  businessImpactAndActions: BusinessAction[];
  implementationBlueprint: {
    recommendedTechStack: string[];
    pythonStarterPipeline: string;
    deploymentConsiderations: string[];
  };
}

export interface ApiErrorPayload {
  error: string;
  code: string;
  details?: string;
}

export interface HealthResponse {
  status: string;
  apiConfigured: boolean;
}
