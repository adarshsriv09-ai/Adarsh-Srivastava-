import type { AdvisoryReport, DatasetOverview } from '../types/analytics';

export function buildMarkdownReport(overview: DatasetOverview, report: AdvisoryReport): string {
  const lines: string[] = [];

  lines.push(`# Data Analytics Advisory Report: ${overview.fileName}`);
  lines.push('');
  if (overview.activeSheet) {
    lines.push(`**Worksheet:** ${overview.activeSheet}`);
  }
  lines.push(
    `**Dimensions:** ${overview.totalRows.toLocaleString()} rows × ${overview.totalColumns} columns · **Missingness:** ${overview.missingPercentage}% · **Duplicates:** ${overview.duplicateRowCount} · **Data Health:** ${overview.dataHealthScore}/100`
  );
  lines.push('');
  lines.push('## 1. Executive Summary');
  lines.push(`- **Inferred Domain:** ${report.executiveSummary.domain}`);
  lines.push(`- **Readiness Level:** ${report.executiveSummary.readinessLevel}`);
  lines.push('');
  lines.push(report.executiveSummary.overviewNarrative);
  lines.push('');
  if (report.executiveSummary.keyStrengths.length > 0) {
    lines.push('### Key Strengths');
    report.executiveSummary.keyStrengths.forEach((s) => lines.push(`- ${s}`));
    lines.push('');
  }
  if (report.executiveSummary.criticalRisks.length > 0) {
    lines.push('### Critical Risks');
    report.executiveSummary.criticalRisks.forEach((r) => lines.push(`- ${r}`));
    lines.push('');
  }

  lines.push('## 2. Data Quality & Preprocessing Plan');
  if (report.dataQualityAndPreprocessing.qualityIssues.length > 0) {
    lines.push('### Detected Quality Issues');
    report.dataQualityAndPreprocessing.qualityIssues.forEach((q) => {
      lines.push(`- **[${q.severity}] ${q.column}:** ${q.issue} — *Impact:* ${q.impact}`);
    });
    lines.push('');
  }
  if (report.dataQualityAndPreprocessing.preprocessingSteps.length > 0) {
    lines.push('### Ordered Preprocessing Pipeline');
    report.dataQualityAndPreprocessing.preprocessingSteps.forEach((step) => {
      lines.push(
        `${step.stepNumber}. **${step.technique}** (${step.targetColumns.join(', ')}) — ${step.rationale}`
      );
    });
    lines.push('');
  }

  lines.push('## 3. Analytical Objectives & Ranked Algorithms');
  report.analyticalObjectives.forEach((obj, idx) => {
    lines.push(`### Objective ${idx + 1}: ${obj.title}`);
    lines.push(`- **Problem Type:** ${obj.problemType}`);
    lines.push(`- **Target Variable:** \`${obj.targetVariable}\``);
    lines.push(`- **Relevant Inputs:** ${obj.relevantInputVariables.map((c) => `\`${c}\``).join(', ')}`);
    if (obj.excludedVariables.length > 0) {
      lines.push(
        `- **Excluded Columns:** ${obj.excludedVariables.map((e) => `\`${e.column}\` (${e.reason})`).join('; ')}`
      );
    }
    lines.push('');
    lines.push('#### Ranked Algorithms');
    obj.rankedAlgorithms.forEach((alg) => {
      lines.push(
        `${alg.rank}. **${alg.algorithmName}** (${alg.family}, Fit Score: ${alg.fitScore}/100) — ${alg.rationale}`
      );
    });
    lines.push('');
  });

  lines.push('## 4. Feature Engineering & Selection');
  lines.push(`**Encoding & Scaling Strategy:** ${report.featureEngineering.encodingAndScalingStrategy}`);
  lines.push('');
  report.featureEngineering.recommendedFeatures.forEach((f) => {
    lines.push(
      `- **\`${f.newFeatureName}\`** from [${f.sourceColumns.join(', ')}]: ${f.transformation} (*Signal:* ${f.expectedSignal})`
    );
  });
  lines.push('');

  lines.push('## 5. Validation & Evaluation Strategy');
  lines.push(`**Splitting Strategy:** ${report.validationAndEvaluation.splittingStrategy}`);
  lines.push('');
  report.validationAndEvaluation.primaryMetrics.forEach((m) => {
    lines.push(`- **${m.metricName}** (${m.objectiveId}): ${m.interpretation}`);
  });
  lines.push('');

  lines.push('## 6. Recommended Visualizations');
  report.visualizationRecommendations.forEach((v) => {
    lines.push(
      `- **${v.title}** (${v.chartType} — X: \`${v.xAxisColumn}\`, Y: \`${v.yAxisColumn}\`, Segment: \`${v.segmentByColumn}\`): ${v.analyticalQuestion}`
    );
  });
  lines.push('');

  lines.push('## 7. Business Recommendations');
  report.businessImpactAndActions.forEach((b) => {
    lines.push(
      `- **[${b.priority}] ${b.recommendation}** (*Audience:* ${b.targetAudience}) — *Outcome:* ${b.expectedOutcome}`
    );
  });
  lines.push('');

  lines.push('## 8. Implementation Blueprint');
  lines.push(`**Recommended Stack:** ${report.implementationBlueprint.recommendedTechStack.join(', ')}`);
  lines.push('');
  lines.push('```python');
  lines.push(report.implementationBlueprint.pythonStarterPipeline);
  lines.push('```');

  return lines.join('\n');
}

export function triggerTextDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
