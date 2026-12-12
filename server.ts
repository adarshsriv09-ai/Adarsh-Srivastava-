import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AdvisoryReport,
  AnalyticalObjective,
  BusinessAction,
  CompactDatasetProfile,
  QualityIssue,
} from './src/types/analytics.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_RETRIES = 2;

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ADVISORY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.OBJECT,
      properties: {
        domain: { type: Type.STRING, description: 'Inferred dataset domain such as Retail Sales, HR Attrition, Healthcare, Finance, or SaaS Telemetry.' },
        readinessLevel: { type: Type.STRING, description: 'One of: Production-Ready, Needs Moderate Cleaning, or Requires Heavy Preprocessing.' },
        overviewNarrative: { type: Type.STRING, description: 'Concise 2-4 sentence assessment of dataset structure, scale, and analytical potential.' },
        keyStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        criticalRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['domain', 'readinessLevel', 'overviewNarrative', 'keyStrengths', 'criticalRisks'],
    },
    dataQualityAndPreprocessing: {
      type: Type.OBJECT,
      properties: {
        qualityIssues: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              column: { type: Type.STRING },
              severity: { type: Type.STRING, description: 'High, Medium, or Low' },
              issue: { type: Type.STRING },
              impact: { type: Type.STRING },
            },
            required: ['column', 'severity', 'issue', 'impact'],
          },
        },
        preprocessingSteps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepNumber: { type: Type.INTEGER },
              targetColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              technique: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['stepNumber', 'targetColumns', 'technique', 'rationale'],
          },
        },
      },
      required: ['qualityIssues', 'preprocessingSteps'],
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          problemType: { type: Type.STRING, description: 'e.g. Binary Classification, Multi-Class Classification, Regression, Time-Series Forecasting, Clustering, Anomaly Detection, Survival Analysis, NLP, Association Mining.' },
          targetVariable: { type: Type.STRING, description: 'Exact column name from the dataset, or "None (Unsupervised)".' },
          relevantInputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
          excludedVariables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                column: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['column', 'reason'],
            },
          },
          rankedAlgorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithmName: { type: Type.STRING },
                family: { type: Type.STRING },
                fitScore: { type: Type.NUMBER, description: 'Suitability score from 0 to 100.' },
                rationale: { type: Type.STRING },
                pros: { type: Type.ARRAY, items: { type: Type.STRING } },
                cons: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyHyperparameters: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['rank', 'algorithmName', 'family', 'fitScore', 'rationale', 'pros', 'cons', 'keyHyperparameters'],
            },
          },
        },
        required: [
          'id',
          'title',
          'problemType',
          'targetVariable',
          'relevantInputVariables',
          'excludedVariables',
          'rankedAlgorithms',
        ],
      },
    },
    featureEngineering: {
      type: Type.OBJECT,
      properties: {
        recommendedFeatures: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              newFeatureName: { type: Type.STRING },
              sourceColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              transformation: { type: Type.STRING },
              expectedSignal: { type: Type.STRING },
            },
            required: ['newFeatureName', 'sourceColumns', 'transformation', 'expectedSignal'],
          },
        },
        encodingAndScalingStrategy: { type: Type.STRING },
        featureSelectionMethods: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['recommendedFeatures', 'encodingAndScalingStrategy', 'featureSelectionMethods'],
    },
    validationAndEvaluation: {
      type: Type.OBJECT,
      properties: {
        splittingStrategy: { type: Type.STRING },
        leakagePreventionChecks: { type: Type.ARRAY, items: { type: Type.STRING } },
        primaryMetrics: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              metricName: { type: Type.STRING },
              objectiveId: { type: Type.STRING },
              interpretation: { type: Type.STRING },
            },
            required: ['metricName', 'objectiveId', 'interpretation'],
          },
        },
      },
      required: ['splittingStrategy', 'leakagePreventionChecks', 'primaryMetrics'],
    },
    visualizationRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          chartType: { type: Type.STRING },
          xAxisColumn: { type: Type.STRING },
          yAxisColumn: { type: Type.STRING },
          segmentByColumn: { type: Type.STRING },
          analyticalQuestion: { type: Type.STRING },
        },
        required: ['title', 'chartType', 'xAxisColumn', 'yAxisColumn', 'segmentByColumn', 'analyticalQuestion'],
      },
    },
    businessImpactAndActions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          recommendation: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          expectedOutcome: { type: Type.STRING },
          priority: { type: Type.STRING, description: 'Immediate, Short-Term, or Strategic' },
        },
        required: ['recommendation', 'targetAudience', 'expectedOutcome', 'priority'],
      },
    },
    implementationBlueprint: {
      type: Type.OBJECT,
      properties: {
        recommendedTechStack: { type: Type.ARRAY, items: { type: Type.STRING } },
        pythonStarterPipeline: { type: Type.STRING, description: 'Clean Python starter script tailored to the top analytical objective and exact dataset column names.' },
        deploymentConsiderations: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['recommendedTechStack', 'pythonStarterPipeline', 'deploymentConsiderations'],
    },
  },
  required: [
    'executiveSummary',
    'dataQualityAndPreprocessing',
    'analyticalObjectives',
    'featureEngineering',
    'validationAndEvaluation',
    'visualizationRecommendations',
    'businessImpactAndActions',
    'implementationBlueprint',
  ],
};

const SYSTEM_INSTRUCTION = `You are a Principal Data Scientist and Machine Learning Architect.
Given a compact statistical profile of a user's tabular dataset (and an optional custom analytical goal), produce a deeply specific, strictly grounded, actionable JSON advisory report.

CRITICAL GROUNDING RULES:
1. Reference ONLY exact column names present in the dataset profile when naming targets, input variables, excluded variables, quality issues, preprocessing targets, feature engineering sources, visualizations, and starter code. Never invent column names.
2. Tailor every recommendation to the observed row count, column count, semantic types, missing percentages, skewness, outliers, cardinality, and sample values.
3. For analyticalObjectives:
   - Generate 3 to 4 distinct, high-value analytical objectives mixing supervised and unsupervised tasks where justified by the columns (e.g., if a datetime column exists alongside metrics, consider Time-Series Forecasting; if high-dimensional behavioral metrics exist, consider Clustering or Anomaly Detection; if clear target outcomes exist, propose Classification/Regression).
   - If the user supplied a customGoal, make Objective #1 directly address that customGoal while keeping 2 to 3 complementary objectives.
   - For each objective's rankedAlgorithms, provide 4 ML/statistical algorithms ordered from rank 1 (Best Fit) downward.
   - STRICT ALGORITHM RULE: Do NOT restrict yourself to a narrow canned list. Dynamically select from the full spectrum of machine learning, statistical modeling, time-series, clustering, anomaly detection, survival analysis, recommender systems, and NLP methods (e.g., LightGBM, CatBoost, XGBoost, TabPFN, Logistic/Ridge/Lasso/ElasticNet Regression, Generalized Additive Models, Cox Proportional Hazards, Random Survival Forests, Prophet, SARIMAX, Temporal Fusion Transformer, Holt-Winters, Isolation Forest, Local Outlier Factor, One-Class SVM, HDBSCAN, Gaussian Mixture Models, K-Prototypes, UMAP + HDBSCAN, TF-IDF + LinearSVC, Sentence Embeddings + Logistic Regression, Apriori/FP-Growth, Explainable Boosting Machine, etc.) based strictly on what fits the dataset's size, types, and problem structure.
4. Ensure preprocessingSteps are ordered logically (e.g., deduplication & identifier removal -> leakage checks -> train/test split awareness -> imputation -> outlier handling -> feature creation -> encoding/scaling).
5. Write pythonStarterPipeline as clean, readable, realistic Python code (25-45 lines) using exact column names from the dataset and the #1 ranked algorithm of Objective #1.
6. Keep every rationale, pro, con, and description crisp and high-signal (1-2 concise sentences per rationale; 2-3 concise items per pros/cons/hyperparameters array) so the full JSON generates quickly and cleanly.`;

function stripMarkdownFences(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json|JSON)?\s*\n?/, '');
    cleaned = cleaned.replace(/\n?\s*```$/, '');
  }
  return cleaned.trim();
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function normalizeSeverity(val: unknown): 'High' | 'Medium' | 'Low' {
  const s = String(val ?? '').toLowerCase();
  if (s.includes('high') || s.includes('critical')) return 'High';
  if (s.includes('low')) return 'Low';
  return 'Medium';
}

function normalizePriority(val: unknown): 'Immediate' | 'Short-Term' | 'Strategic' {
  const s = String(val ?? '').toLowerCase();
  if (s.includes('imm')) return 'Immediate';
  if (s.includes('strat') || s.includes('long')) return 'Strategic';
  return 'Short-Term';
}

function normalizeAdvisoryReport(raw: unknown): AdvisoryReport {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Parsed response is not a JSON object.');
  }
  const obj = raw as Record<string, unknown>;

  const requiredSections = [
    'executiveSummary',
    'dataQualityAndPreprocessing',
    'analyticalObjectives',
    'featureEngineering',
    'validationAndEvaluation',
    'visualizationRecommendations',
    'businessImpactAndActions',
    'implementationBlueprint',
  ];

  for (const key of requiredSections) {
    if (!(key in obj) || obj[key] == null) {
      throw new Error(`Missing required top-level section: ${key}`);
    }
  }

  const exec = (obj.executiveSummary as Record<string, unknown>) || {};
  const dq = (obj.dataQualityAndPreprocessing as Record<string, unknown>) || {};
  const fe = (obj.featureEngineering as Record<string, unknown>) || {};
  const val = (obj.validationAndEvaluation as Record<string, unknown>) || {};
  const imp = (obj.implementationBlueprint as Record<string, unknown>) || {};

  const qualityIssues: QualityIssue[] = Array.isArray(dq.qualityIssues)
    ? dq.qualityIssues.map((item) => {
        const q = (item as Record<string, unknown>) || {};
        return {
          column: String(q.column ?? 'Dataset'),
          severity: normalizeSeverity(q.severity),
          issue: String(q.issue ?? ''),
          impact: String(q.impact ?? ''),
        };
      })
    : [];

  const preprocessingSteps = Array.isArray(dq.preprocessingSteps)
    ? dq.preprocessingSteps.map((item, idx) => {
        const p = (item as Record<string, unknown>) || {};
        return {
          stepNumber: Number.isFinite(Number(p.stepNumber)) ? Number(p.stepNumber) : idx + 1,
          targetColumns: asStringArray(p.targetColumns),
          technique: String(p.technique ?? ''),
          rationale: String(p.rationale ?? ''),
        };
      })
    : [];

  const analyticalObjectives: AnalyticalObjective[] = Array.isArray(obj.analyticalObjectives)
    ? obj.analyticalObjectives.map((item, idx) => {
        const o = (item as Record<string, unknown>) || {};
        const excludedVariables = Array.isArray(o.excludedVariables)
          ? o.excludedVariables.map((ex) => {
              const e = (ex as Record<string, unknown>) || {};
              return {
                column: String(e.column ?? ''),
                reason: String(e.reason ?? ''),
              };
            })
          : [];
        const rankedAlgorithms = Array.isArray(o.rankedAlgorithms)
          ? o.rankedAlgorithms
              .map((alg, aIdx) => {
                const a = (alg as Record<string, unknown>) || {};
                const rawScore = Number(a.fitScore);
                const fitScore = Number.isFinite(rawScore)
                  ? Math.max(0, Math.min(100, Math.round(rawScore)))
                  : Math.max(50, 95 - aIdx * 8);
                return {
                  rank: Number.isFinite(Number(a.rank)) ? Number(a.rank) : aIdx + 1,
                  algorithmName: String(a.algorithmName ?? ''),
                  family: String(a.family ?? 'Statistical / ML'),
                  fitScore,
                  rationale: String(a.rationale ?? ''),
                  pros: asStringArray(a.pros),
                  cons: asStringArray(a.cons),
                  keyHyperparameters: asStringArray(a.keyHyperparameters),
                };
              })
              .sort((a, b) => a.rank - b.rank)
          : [];

        return {
          id: String(o.id ?? `obj-${idx + 1}`),
          title: String(o.title ?? `Objective ${idx + 1}`),
          problemType: String(o.problemType ?? 'Predictive Modeling'),
          targetVariable: String(o.targetVariable ?? 'None (Unsupervised)'),
          relevantInputVariables: asStringArray(o.relevantInputVariables),
          excludedVariables,
          rankedAlgorithms,
        };
      })
    : [];

  const recommendedFeatures = Array.isArray(fe.recommendedFeatures)
    ? fe.recommendedFeatures.map((item) => {
        const f = (item as Record<string, unknown>) || {};
        return {
          newFeatureName: String(f.newFeatureName ?? ''),
          sourceColumns: asStringArray(f.sourceColumns),
          transformation: String(f.transformation ?? ''),
          expectedSignal: String(f.expectedSignal ?? ''),
        };
      })
    : [];

  const primaryMetrics = Array.isArray(val.primaryMetrics)
    ? val.primaryMetrics.map((item) => {
        const m = (item as Record<string, unknown>) || {};
        return {
          metricName: String(m.metricName ?? ''),
          objectiveId: String(m.objectiveId ?? ''),
          interpretation: String(m.interpretation ?? ''),
        };
      })
    : [];

  const visualizationRecommendations = Array.isArray(obj.visualizationRecommendations)
    ? obj.visualizationRecommendations.map((item) => {
        const v = (item as Record<string, unknown>) || {};
        return {
          title: String(v.title ?? ''),
          chartType: String(v.chartType ?? ''),
          xAxisColumn: String(v.xAxisColumn ?? ''),
          yAxisColumn: String(v.yAxisColumn ?? ''),
          segmentByColumn: String(v.segmentByColumn ?? 'None'),
          analyticalQuestion: String(v.analyticalQuestion ?? ''),
        };
      })
    : [];

  const businessImpactAndActions: BusinessAction[] = Array.isArray(obj.businessImpactAndActions)
    ? obj.businessImpactAndActions.map((item) => {
        const b = (item as Record<string, unknown>) || {};
        return {
          recommendation: String(b.recommendation ?? ''),
          targetAudience: String(b.targetAudience ?? ''),
          expectedOutcome: String(b.expectedOutcome ?? ''),
          priority: normalizePriority(b.priority),
        };
      })
    : [];

  return {
    executiveSummary: {
      domain: String(exec.domain ?? 'General Tabular Dataset'),
      readinessLevel: String(exec.readinessLevel ?? 'Needs Moderate Cleaning'),
      overviewNarrative: String(exec.overviewNarrative ?? ''),
      keyStrengths: asStringArray(exec.keyStrengths),
      criticalRisks: asStringArray(exec.criticalRisks),
    },
    dataQualityAndPreprocessing: {
      qualityIssues,
      preprocessingSteps,
    },
    analyticalObjectives,
    featureEngineering: {
      recommendedFeatures,
      encodingAndScalingStrategy: String(fe.encodingAndScalingStrategy ?? ''),
      featureSelectionMethods: asStringArray(fe.featureSelectionMethods),
    },
    validationAndEvaluation: {
      splittingStrategy: String(val.splittingStrategy ?? ''),
      leakagePreventionChecks: asStringArray(val.leakagePreventionChecks),
      primaryMetrics,
    },
    visualizationRecommendations,
    businessImpactAndActions,
    implementationBlueprint: {
      recommendedTechStack: asStringArray(imp.recommendedTechStack),
      pythonStarterPipeline: String(imp.pythonStarterPipeline ?? ''),
      deploymentConsiderations: asStringArray(imp.deploymentConsiderations),
    },
  };
}

interface ParsedApiError {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
}

function classifyGeminiError(err: unknown): ParsedApiError {
  const errObj = (err && typeof err === 'object' ? err : {}) as Record<string, unknown>;
  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const statusVal = Number(errObj.status ?? errObj.statusCode ?? errObj.code ?? 0);
  const lower = rawMsg.toLowerCase();

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted')) {
    return {
      status: 504,
      code: 'GEMINI_TIMEOUT',
      message: 'The Gemini analysis request timed out after 60 seconds.',
      retryable: false,
    };
  }
  if (statusVal === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Gemini API rate limit or quota exceeded. Please retry shortly or verify your API tier in Settings > Secrets.',
      retryable: true,
    };
  }
  if (statusVal === 503 || lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Gemini service is temporarily unavailable.',
      retryable: true,
    };
  }
  if (statusVal === 401 || statusVal === 403 || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'The configured Gemini API key was rejected. Check GEMINI_API_KEY in Settings > Secrets.',
      retryable: false,
    };
  }
  if (statusVal === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `Requested Gemini model (${MODEL_NAME}) was not found.`,
      retryable: false,
    };
  }
  if (statusVal === 400 || lower.includes('invalid_argument')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: `Gemini API rejected the request payload: ${rawMsg}`,
      retryable: false,
    };
  }

  return {
    status: 502,
    code: 'GEMINI_API_ERROR',
    message: rawMsg || 'Unexpected error communicating with Gemini API.',
    retryable: statusVal >= 500,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithTimeoutAndRetry(
  ai: GoogleGenAI,
  userPrompt: string
): Promise<AdvisoryReport> {
  let lastError: ParsedApiError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Gemini request timed out after 60000ms'));
        }, REQUEST_TIMEOUT_MS);
      });

      const generatePromise = ai.models.generateContent({
        model: MODEL_NAME,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: ADVISORY_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const response = await Promise.race([generatePromise, timeoutPromise]);
      const rawText = response.text;

      if (!rawText || !rawText.trim()) {
        throw new Error('Gemini returned an empty response payload.');
      }

      const cleaned = stripMarkdownFences(rawText);
      const parsedJson = JSON.parse(cleaned);
      return normalizeAdvisoryReport(parsedJson);
    } catch (err) {
      const classified = classifyGeminiError(err);
      lastError = classified;

      const isJsonSyntaxError = err instanceof SyntaxError;
      const shouldRetry =
        attempt < MAX_RETRIES && (classified.retryable || isJsonSyntaxError);

      if (!shouldRetry) {
        throw classified;
      }

      const backoffMs = Math.min(8000, 1500 * Math.pow(2, attempt));
      await sleep(backoffMs);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  throw (
    lastError ?? {
      status: 502,
      code: 'GEMINI_API_ERROR',
      message: 'Failed to complete Gemini analysis after retries.',
      retryable: false,
    }
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    const apiKey = getConfiguredApiKey();
    res.json({
      status: 'ok',
      apiConfigured: Boolean(apiKey),
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'API_KEY_MISSING',
        details: 'Configure GEMINI_API_KEY in the Settings > Secrets panel to run AI analysis.',
      });
      return;
    }

    const body = req.body as {
      datasetProfile?: CompactDatasetProfile;
      customGoal?: string;
    };

    if (
      !body?.datasetProfile ||
      !body.datasetProfile.overview ||
      !Array.isArray(body.datasetProfile.columns) ||
      body.datasetProfile.columns.length === 0
    ) {
      res.status(400).json({
        error: 'Invalid dataset profile payload.',
        code: 'INVALID_PROFILE',
        details: 'A valid datasetProfile with overview and at least one column summary is required.',
      });
      return;
    }

    const customGoal = typeof body.customGoal === 'string' ? body.customGoal.trim().slice(0, 600) : '';

    const promptSections = [
      'Analyze the following tabular dataset profile and produce the complete 8-section JSON advisory report.',
      customGoal
        ? `USER CUSTOM ANALYTICAL GOAL: "${customGoal}"\nEnsure Objective #1 directly tackles this goal while still offering complementary objectives.`
        : 'No custom goal was provided; infer the highest-impact supervised and unsupervised objectives from the schema.',
      'DATASET PROFILE JSON:',
      JSON.stringify(body.datasetProfile),
    ];

    try {
      const ai = createGeminiClient(apiKey);
      const report = await callGeminiWithTimeoutAndRetry(ai, promptSections.join('\n\n'));
      res.json(report);
    } catch (err) {
      const parsed =
        err && typeof err === 'object' && 'code' in err && 'message' in err && 'status' in err
          ? (err as ParsedApiError)
          : classifyGeminiError(err);

      res.status(parsed.status).json({
        error: parsed.message,
        code: parsed.code,
        details: 'Try retrying the analysis or refining your dataset / custom goal.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
