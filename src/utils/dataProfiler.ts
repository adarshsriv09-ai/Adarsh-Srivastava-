import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  ColumnProfile,
  CompactColumnSummary,
  CompactDatasetProfile,
  DatasetOverview,
  FullProfileResult,
  NumericStats,
  SemanticType,
  TopValue,
} from '../types/analytics';

export interface ParsedWorkbookMeta {
  fileName: string;
  fileSizeBytes: number;
  sheetNames: string[];
  workbook: XLSX.WorkBook | null;
  csvText: string | null;
}

const MISSING_SENTINELS = new Set(['null', 'n/a', 'nan', 'none', 'nil', '#n/a', '#null!', '#value!']);
const BOOLEAN_WORDS = new Set(['true', 'false', 'yes', 'no', 't', 'f', 'y', 'n']);
const ID_NAME_REGEX = /(^|_)(id|uuid|guid|sku|code|key|ssn|phone|email|hash|token)$|^(id|uuid|guid)$/i;

function safeRound(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function formatDateValue(date: Date): string {
  if (Number.isNaN(date.getTime())) return '';
  // SheetJS cellDates can produce 23:59:59.999Z due to Excel serial floating-point precision
  const rounded = new Date(Math.round(date.getTime() / 1000) * 1000);
  const iso = rounded.toISOString();
  if (iso.endsWith('T00:00:00.000Z')) {
    return iso.slice(0, 10);
  }
  return iso.slice(0, 19).replace('T', ' ');
}

function normalizeRawCell(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number' && !Number.isFinite(raw)) return null;
  if (raw instanceof Date) {
    const formatted = formatDateValue(raw);
    return formatted || null;
  }
  const str = String(raw).replace(/^\uFEFF/, '').trim();
  if (str.length === 0) return null;
  if (MISSING_SENTINELS.has(str.toLowerCase())) return null;
  return str;
}

function deduplicateHeaders(rawHeaders: unknown[]): string[] {
  const seen = new Map<string, number>();
  const used = new Set<string>();
  const result: string[] = [];

  for (let i = 0; i < rawHeaders.length; i++) {
    const rawHeader = rawHeaders[i];
    const headerText =
      rawHeader instanceof Date
        ? formatDateValue(rawHeader)
        : String(rawHeader ?? '');
    const cleaned = headerText.replace(/^\uFEFF/, '').trim();
    const baseName = cleaned.length > 0 ? cleaned : `Column_${i + 1}`;

    if (!used.has(baseName)) {
      used.add(baseName);
      seen.set(baseName, 1);
      result.push(baseName);
    } else {
      let suffix = (seen.get(baseName) ?? 1) + 1;
      let candidate = `${baseName}_${suffix}`;
      while (used.has(candidate)) {
        suffix++;
        candidate = `${baseName}_${suffix}`;
      }
      seen.set(baseName, suffix);
      used.add(candidate);
      result.push(candidate);
    }
  }
  return result;
}

function parseNumericToken(val: string): number | null {
  const cleaned = val.replace(/,/g, '').trim();
  if (!cleaned) return null;
  // Reject values with non-numeric characters except leading sign, decimal, scientific notation
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isLikelyDateString(val: string): boolean {
  // Require date separators or month names so plain numbers like "2024" aren't mistaken for dates
  const hasDateCue = /[-/:T]/.test(val) || /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(val);
  if (!hasDateCue) return false;
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(val)) return false; // pure time string without date
  const parsed = Date.parse(val);
  return Number.isFinite(parsed);
}

function computeQuantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1] !== undefined ? sorted[base + 1] : sorted[base];
  return sorted[base] + rest * (next - sorted[base]);
}

function computeNumericStats(numbers: number[]): NumericStats {
  const n = numbers.length;
  if (n === 0) {
    return {
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      skewness: 0,
      iqrOutlierCount: 0,
      q1: 0,
      q3: 0,
    };
  }

  const sorted = [...numbers].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += numbers[i];
  }
  const mean = sum / n;

  const median = computeQuantile(sorted, 0.5);
  const q1 = computeQuantile(sorted, 0.25);
  const q3 = computeQuantile(sorted, 0.75);
  const iqr = q3 - q1;

  let sqDiffSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = numbers[i] - mean;
    sqDiffSum += diff * diff;
  }
  const variance = n > 1 ? sqDiffSum / (n - 1) : 0;
  const rawStdDev = Math.sqrt(variance);
  const stdDev = Number.isFinite(rawStdDev) ? rawStdDev : 0;

  let skewness = 0;
  if (n >= 3 && stdDev > 0) {
    let cubeSum = 0;
    for (let i = 0; i < n; i++) {
      cubeSum += Math.pow((numbers[i] - mean) / stdDev, 3);
    }
    skewness = (n / ((n - 1) * (n - 2))) * cubeSum;
  }

  let iqrOutlierCount = 0;
  if (n >= 4 && iqr >= 0) {
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    for (let i = 0; i < n; i++) {
      if (numbers[i] < lowerFence || numbers[i] > upperFence) {
        iqrOutlierCount++;
      }
    }
  }

  return {
    min: safeRound(min, 4),
    max: safeRound(max, 4),
    mean: safeRound(mean, 4),
    median: safeRound(median, 4),
    stdDev: safeRound(stdDev, 4),
    skewness: safeRound(skewness, 3),
    iqrOutlierCount,
    q1: safeRound(q1, 4),
    q3: safeRound(q3, 4),
  };
}

function classifyColumn(
  name: string,
  nonNullValues: string[],
  uniqueCount: number,
  uniquenessRatio: number
): { semanticType: SemanticType; parsedNumbers: number[] } {
  const n = nonNullValues.length;
  if (n === 0) {
    return { semanticType: 'Categorical', parsedNumbers: [] };
  }

  let boolCount = 0;
  let dateCount = 0;
  const parsedNumbers: number[] = [];
  let integerCount = 0;
  let totalCharLength = 0;
  let totalWordCount = 0;
  let hasWhitespaceCount = 0;

  for (let i = 0; i < n; i++) {
    const val = nonNullValues[i];
    const lower = val.toLowerCase();

    if (BOOLEAN_WORDS.has(lower)) {
      boolCount++;
    }
    if (isLikelyDateString(val)) {
      dateCount++;
    }
    const num = parseNumericToken(val);
    if (num !== null) {
      parsedNumbers.push(num);
      if (Number.isInteger(num)) {
        integerCount++;
      }
    }
    totalCharLength += val.length;
    totalWordCount += val.split(/\s+/).filter(Boolean).length;
    if (/\s/.test(val)) {
      hasWhitespaceCount++;
    }
  }

  // 1. Boolean check (explicit boolean words)
  if (boolCount / n >= 0.95 && uniqueCount <= 2) {
    return { semanticType: 'Boolean', parsedNumbers: [] };
  }

  // 2. Datetime check
  if (dateCount / n >= 0.85) {
    return { semanticType: 'Datetime', parsedNumbers: [] };
  }

  // 3. Numeric check
  if (parsedNumbers.length / n >= 0.9) {
    const allInts = integerCount === parsedNumbers.length;
    const isLikelyIdName = ID_NAME_REGEX.test(name);
    if (isLikelyIdName && allInts && uniquenessRatio >= 0.85 && n >= 10) {
      return { semanticType: 'Identifier (High-Cardinality ID)', parsedNumbers };
    }
    if (allInts && (uniqueCount <= 25 || uniquenessRatio < 0.05)) {
      return { semanticType: 'Numeric (Discrete)', parsedNumbers };
    }
    return { semanticType: 'Numeric (Continuous)', parsedNumbers };
  }

  // 4. Identifier check
  const avgLen = totalCharLength / n;
  const avgWords = totalWordCount / n;
  const mostlySingleToken = hasWhitespaceCount / n < 0.15;

  if (
    n >= 10 &&
    ((ID_NAME_REGEX.test(name) && uniquenessRatio >= 0.75) ||
      (uniquenessRatio >= 0.92 && mostlySingleToken && avgLen <= 64))
  ) {
    return { semanticType: 'Identifier (High-Cardinality ID)', parsedNumbers: [] };
  }

  // 5. Text / Free-form vs Categorical
  if ((avgWords >= 4 || avgLen >= 45) && uniquenessRatio >= 0.35) {
    return { semanticType: 'Text / Free-form', parsedNumbers: [] };
  }

  if (uniqueCount <= 50 || uniquenessRatio <= 0.35) {
    return { semanticType: 'Categorical', parsedNumbers: [] };
  }

  return { semanticType: 'Text / Free-form', parsedNumbers: [] };
}

export async function loadDatasetSource(file: File): Promise<ParsedWorkbookMeta> {
  if (!file || file.size === 0) {
    throw new Error('The uploaded file is empty (0 bytes). Please choose a valid dataset.');
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.csv')) {
    const rawText = await file.text();
    const cleanedText = rawText.replace(/^\uFEFF/, '');
    if (!cleanedText.trim()) {
      throw new Error('The uploaded CSV file contains no data.');
    }
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      sheetNames: [],
      workbook: null,
      csvText: cleanedText,
    };
  }

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {
      type: 'array',
      cellDates: true,
      cellNF: false,
      cellText: false,
    });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error('The Excel workbook does not contain any sheets.');
    }
    return {
      fileName: file.name,
      fileSizeBytes: file.size,
      sheetNames: workbook.SheetNames,
      workbook,
      csvText: null,
    };
  }

  throw new Error('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
}

function extractRawMatrix(meta: ParsedWorkbookMeta, targetSheet?: string): {
  rawRows: unknown[][];
  activeSheet: string | null;
} {
  if (meta.csvText !== null) {
    const parsed = Papa.parse<unknown[]>(meta.csvText, {
      header: false,
      dynamicTyping: false,
      skipEmptyLines: 'greedy',
    });

    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      throw new Error(`Failed to parse CSV: ${parsed.errors[0]?.message ?? 'Malformed CSV syntax.'}`);
    }

    return {
      rawRows: parsed.data,
      activeSheet: null,
    };
  }

  if (meta.workbook) {
    const sheetName =
      targetSheet && meta.sheetNames.includes(targetSheet) ? targetSheet : meta.sheetNames[0];
    const worksheet = meta.workbook.Sheets[sheetName];
    if (!worksheet) {
      throw new Error(`Worksheet "${sheetName}" could not be read.`);
    }
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: null,
      blankrows: false,
      raw: true,
    });
    return {
      rawRows: matrix,
      activeSheet: sheetName,
    };
  }

  throw new Error('No dataset content available to parse.');
}

export function profileDatasetSource(
  meta: ParsedWorkbookMeta,
  targetSheet?: string
): FullProfileResult {
  const { rawRows, activeSheet } = extractRawMatrix(meta, targetSheet);

  // Trim completely empty trailing/leading rows
  const nonEmptyRows = rawRows.filter(
    (row) => Array.isArray(row) && row.some((cell) => normalizeRawCell(cell) !== null)
  );

  if (nonEmptyRows.length === 0) {
    throw new Error('The selected dataset or worksheet is empty.');
  }

  const headerRow = nonEmptyRows[0];
  const dataRowsMatrix = nonEmptyRows.slice(1);

  if (dataRowsMatrix.length === 0) {
    throw new Error('The file contains column headers but 0 data rows.');
  }

  // Determine max column width across header and rows so jagged CSVs don't lose columns
  let maxCols = Array.isArray(headerRow) ? headerRow.length : 0;
  for (let r = 0; r < dataRowsMatrix.length; r++) {
    const rowLen = Array.isArray(dataRowsMatrix[r]) ? dataRowsMatrix[r].length : 0;
    if (rowLen > maxCols) {
      maxCols = rowLen;
    }
  }

  if (maxCols === 0) {
    throw new Error('No columns were detected in the dataset.');
  }

  const paddedHeaderRow = Array.from({ length: maxCols }, (_, idx) => headerRow[idx] ?? '');
  const headers = deduplicateHeaders(paddedHeaderRow);

  const totalRows = dataRowsMatrix.length;
  const totalColumns = headers.length;
  const totalCells = totalRows * totalColumns;

  // Build row objects & duplicate tracking simultaneously
  const allRows: Record<string, string | null>[] = new Array(totalRows);
  const colValues: (string | null)[][] = Array.from({ length: totalColumns }, () => new Array(totalRows));
  const rowSignatures = new Set<string>();
  let duplicateRowCount = 0;

  for (let r = 0; r < totalRows; r++) {
    const rawRow = Array.isArray(dataRowsMatrix[r]) ? dataRowsMatrix[r] : [];
    const rowObj: Record<string, string | null> = {};
    const sigParts: string[] = new Array(totalColumns);

    for (let c = 0; c < totalColumns; c++) {
      const normalized = normalizeRawCell(rawRow[c]);
      rowObj[headers[c]] = normalized;
      colValues[c][r] = normalized;
      sigParts[c] = normalized === null ? '\u0000NULL' : normalized;
    }

    allRows[r] = rowObj;
    const sig = sigParts.join('\u0001');
    if (rowSignatures.has(sig)) {
      duplicateRowCount++;
    } else {
      rowSignatures.add(sig);
    }
  }

  // Compute per-column profiles
  let totalMissingCells = 0;
  let allNullCols = 0;
  let constantCols = 0;
  let highMissingCols = 0;
  let highOutlierCols = 0;

  const columns: ColumnProfile[] = headers.map((name, idx) => {
    const values = colValues[idx];
    const nonNullValues: string[] = [];
    const freqMap = new Map<string, number>();

    for (let r = 0; r < totalRows; r++) {
      const v = values[r];
      if (v !== null) {
        nonNullValues.push(v);
        freqMap.set(v, (freqMap.get(v) ?? 0) + 1);
      }
    }

    const nonNullCount = nonNullValues.length;
    const missingCount = totalRows - nonNullCount;
    totalMissingCells += missingCount;

    const missingPercentage = totalRows > 0 ? safeRound((missingCount / totalRows) * 100, 2) : 0;
    const uniqueCount = freqMap.size;
    const uniquenessRatio = nonNullCount > 0 ? safeRound(uniqueCount / nonNullCount, 4) : 0;
    const sampleValues = Array.from(freqMap.keys()).slice(0, 3);

    const { semanticType, parsedNumbers } = classifyColumn(
      name,
      nonNullValues,
      uniqueCount,
      uniquenessRatio
    );

    let numericStats: NumericStats | undefined;
    let topValues: TopValue[] | undefined;

    if (semanticType === 'Numeric (Continuous)' || semanticType === 'Numeric (Discrete)') {
      numericStats = computeNumericStats(parsedNumbers);
      if (semanticType === 'Numeric (Discrete)' && uniqueCount <= 12) {
        topValues = Array.from(freqMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([value, count]) => ({
            value,
            count,
            percentage: nonNullCount > 0 ? safeRound((count / nonNullCount) * 100, 2) : 0,
          }));
      }
    } else {
      topValues = Array.from(freqMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([value, count]) => ({
          value,
          count,
          percentage: nonNullCount > 0 ? safeRound((count / nonNullCount) * 100, 2) : 0,
        }));
    }

    const flags: string[] = [];
    if (nonNullCount === 0) {
      flags.push('All values missing');
      allNullCols++;
    } else if (uniqueCount === 1 && totalRows > 1) {
      flags.push('Constant value');
      constantCols++;
    }
    if (missingPercentage > 20) {
      flags.push('High missingness (>20%)');
      highMissingCols++;
    } else if (missingPercentage > 0) {
      flags.push('Contains missing values');
    }
    if (numericStats && Math.abs(numericStats.skewness) >= 1.5) {
      flags.push('Highly skewed');
    }
    if (numericStats && numericStats.iqrOutlierCount > 0) {
      flags.push(`${numericStats.iqrOutlierCount} IQR outliers`);
      if (nonNullCount > 0 && numericStats.iqrOutlierCount / nonNullCount > 0.1) {
        highOutlierCols++;
      }
    }
    if (semanticType === 'Categorical' && uniqueCount > 30) {
      flags.push('High cardinality');
    }

    return {
      name,
      index: idx,
      semanticType,
      totalCount: totalRows,
      nonNullCount,
      missingCount,
      missingPercentage,
      uniqueCount,
      uniquenessRatio,
      sampleValues,
      numericStats,
      topValues,
      flags,
    };
  });

  const missingPercentage = totalCells > 0 ? safeRound((totalMissingCells / totalCells) * 100, 2) : 0;
  const duplicateRowPercentage = totalRows > 0 ? safeRound((duplicateRowCount / totalRows) * 100, 2) : 0;

  // Compute Data Health Score (0-100)
  const completenessScore = Math.max(0, Math.min(100, Math.round(100 - missingPercentage * 1.4)));
  const uniquenessScore = Math.max(0, Math.min(100, Math.round(100 - duplicateRowPercentage * 1.5)));
  const issueRatio =
    totalColumns > 0
      ? (allNullCols * 1.5 + constantCols * 0.8 + highMissingCols * 0.8 + highOutlierCols * 0.5) /
        totalColumns
      : 0;
  const consistencyScore = Math.max(0, Math.min(100, Math.round(100 - issueRatio * 100)));
  const dataHealthScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(completenessScore * 0.5 + uniquenessScore * 0.25 + consistencyScore * 0.25)
    )
  );

  const overview: DatasetOverview = {
    fileName: meta.fileName,
    fileSizeBytes: meta.fileSizeBytes,
    activeSheet,
    sheetNames: meta.sheetNames,
    totalRows,
    totalColumns,
    totalCells,
    totalMissingCells,
    missingPercentage,
    duplicateRowCount,
    duplicateRowPercentage,
    dataHealthScore,
    healthBreakdown: {
      completenessScore,
      uniquenessScore,
      consistencyScore,
    },
  };

  const compactProfile = buildCompactProfile(overview, columns, allRows);

  return {
    overview,
    columns,
    previewRows: allRows.slice(0, 15),
    allRows,
    headers,
    compactProfile,
  };
}

function truncateCell(val: string | null): string {
  if (val === null) return 'NULL';
  if (val.length <= 100) return val;
  return `${val.slice(0, 97)}...`;
}

function buildCompactProfile(
  overview: DatasetOverview,
  columns: ColumnProfile[],
  allRows: Record<string, string | null>[]
): CompactDatasetProfile {
  let selectedCols = columns;
  let omittedColumnCount = 0;
  let omittedColumnsSummary = '';

  if (columns.length > 80) {
    // Rank columns by analytical informativeness so top 80 preserve targets, dates, numerics, and non-constant features
    const scored = columns.map((col) => {
      let priority = 100;
      if (col.nonNullCount === 0) priority -= 80;
      if (col.uniqueCount <= 1) priority -= 60;
      if (col.semanticType === 'Identifier (High-Cardinality ID)') priority -= 20;
      if (col.semanticType === 'Datetime') priority += 15;
      if (col.semanticType === 'Numeric (Continuous)' || col.semanticType === 'Numeric (Discrete)') {
        priority += 10;
      }
      priority -= col.missingPercentage * 0.3;
      return { col, priority };
    });

    scored.sort((a, b) => b.priority - a.priority);
    const keptSet = new Set(scored.slice(0, 80).map((s) => s.col.name));
    selectedCols = columns.filter((c) => keptSet.has(c.name));
    const omitted = columns.filter((c) => !keptSet.has(c.name));
    omittedColumnCount = omitted.length;

    const typeCounts: Record<string, number> = {};
    for (const c of omitted) {
      typeCounts[c.semanticType] = (typeCounts[c.semanticType] ?? 0) + 1;
    }
    omittedColumnsSummary = `${omittedColumnCount} lower-priority columns omitted due to 80-column token guard (${Object.entries(
      typeCounts
    )
      .map(([t, cnt]) => `${cnt} ${t}`)
      .join(', ')}).`;
  }

  const compactColumns: CompactColumnSummary[] = selectedCols.map((col) => ({
    name: col.name,
    semanticType: col.semanticType,
    missingCount: col.missingCount,
    missingPercentage: col.missingPercentage,
    uniqueCount: col.uniqueCount,
    uniquenessRatio: col.uniquenessRatio,
    sampleValues: col.sampleValues.map((s) => (s.length > 60 ? `${s.slice(0, 57)}...` : s)),
    ...(col.numericStats ? { numericStats: col.numericStats } : {}),
    ...(col.topValues ? { topValues: col.topValues } : {}),
    flags: col.flags,
  }));

  const qualityFlags: string[] = [];
  if (overview.missingPercentage > 5) {
    qualityFlags.push(`Overall missing rate is ${overview.missingPercentage}% (${overview.totalMissingCells} cells).`);
  }
  if (overview.duplicateRowCount > 0) {
    qualityFlags.push(`Detected ${overview.duplicateRowCount} exact duplicate rows (${overview.duplicateRowPercentage}%).`);
  }
  const idCols = columns.filter((c) => c.semanticType === 'Identifier (High-Cardinality ID)').map((c) => c.name);
  if (idCols.length > 0) {
    qualityFlags.push(`Potential identifier columns (exclude from modeling): ${idCols.slice(0, 8).join(', ')}`);
  }
  const constantCols = columns.filter((c) => c.uniqueCount <= 1 && c.nonNullCount > 0).map((c) => c.name);
  if (constantCols.length > 0) {
    qualityFlags.push(`Constant/zero-variance columns: ${constantCols.slice(0, 8).join(', ')}`);
  }

  const keptNames = new Set(compactColumns.map((c) => c.name));
  const sampleRows = allRows.slice(0, 5).map((row) => {
    const compactRow: Record<string, string> = {};
    for (const key of Object.keys(row)) {
      if (keptNames.has(key)) {
        compactRow[key] = truncateCell(row[key]);
      }
    }
    return compactRow;
  });

  return {
    overview: {
      fileName: overview.fileName,
      activeSheet: overview.activeSheet,
      totalRows: overview.totalRows,
      totalColumns: overview.totalColumns,
      totalMissingCells: overview.totalMissingCells,
      missingPercentage: overview.missingPercentage,
      duplicateRowCount: overview.duplicateRowCount,
      duplicateRowPercentage: overview.duplicateRowPercentage,
      dataHealthScore: overview.dataHealthScore,
    },
    columns: compactColumns,
    omittedColumnCount,
    omittedColumnsSummary,
    qualityFlags,
    sampleRows,
  };
}
