import { PlaywrightRenderer } from '../../src/browser/playwright-renderer.js';
import { SiteStructureDiscoverer } from '../../src/structure-discovery/site-structure-discoverer.js';

const MAX_DISCOVERY_PAGES = 10;
const MAX_DISCOVERY_NODES = 80;
const MAX_ANALYSIS_CANDIDATES = 3;
const MAX_RESULT_ROWS = 5000;

const STOP_WORDS = new Set([
  'a','an','and','are','as','at','be','by','for','from','i','in','into','is','it','me','my',
  'of','on','or','that','the','this','to','want','with','you','your','records','record','data',
  'find','get','show','need','needs','required',
]);

function norm(value) {
  return String(value ?? '').normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();
}

function words(value) {
  return norm(value).split(/[^\p{L}\p{N}]+/u).filter(v => v.length >= 2 && !STOP_WORDS.has(v));
}

function unique(values) {
  return [...new Set(values)];
}

function similarity(left, right) {
  const a = new Set(words(left));
  const b = new Set(words(right));
  if (!a.size || !b.size) return 0;
  let overlap = 0;
  for (const value of a) if (b.has(value)) overlap += 1;
  const containment = overlap / Math.max(1, Math.min(a.size, b.size));
  const union = new Set([...a, ...b]).size;
  const jaccard = overlap / Math.max(1, union);
  const la = norm(left);
  const rb = norm(right);
  const substring = la.length >= 3 && rb.length >= 3 && (la.includes(rb) || rb.includes(la)) ? 1 : 0;
  return Math.min(1, containment * 0.58 + jaccard * 0.27 + substring * 0.15);
}

function objectiveText(objective) {
  return [
    objective.name,
    objective.objective,
    ...(Array.isArray(objective.fields) ? objective.fields : []),
    ...(Array.isArray(objective.filters)
      ? objective.filters.flatMap(f => [f.fieldIntent, f.value, f.valueTo])
      : []),
  ].filter(Boolean).join(' ');
}

function sameOrigin(url, sourceUrl) {
  try { return new URL(url).origin === new URL(sourceUrl).origin; }
  catch { return false; }
}

function flattenUrlNodes(value, sourceUrl) {
  const found = [];
  const seenObjects = new Set();
  const seenUrls = new Set();

  function visit(current, depth) {
    if (current === null || typeof current !== 'object' || depth > 12 || seenObjects.has(current)) return;
    seenObjects.add(current);

    if (!Array.isArray(current)) {
      const url = typeof current.url === 'string' ? current.url : typeof current.href === 'string' ? current.href : null;
      if (url && /^https?:\/\//iu.test(url) && sameOrigin(url, sourceUrl) && !seenUrls.has(url)) {
        seenUrls.add(url);
        let fallback = url;
        try { fallback = new URL(url).pathname || url; } catch {}
        found.push({
          id: String(current.id ?? current.nodeId ?? `objective-node-${found.length + 1}`),
          label: String(current.label ?? current.title ?? current.name ?? fallback),
          url,
          confidence: Number.isFinite(current.confidence) ? current.confidence : 0.5,
        });
      }
    }

    if (Array.isArray(current)) {
      for (const item of current) visit(item, depth + 1);
      return;
    }
    for (const child of Object.values(current)) visit(child, depth + 1);
  }

  visit(value, 0);
  return found;
}

function nodeRelevance(node, objective) {
  let pathText = node.url;
  try { pathText = new URL(node.url).pathname.replace(/[\/_-]+/gu, ' '); } catch {}
  const match = similarity(objectiveText(objective), `${node.label} ${pathText}`);
  const confidence = Number.isFinite(node.confidence) ? Math.max(0, Math.min(1, node.confidence)) : 0.5;
  return match * 0.78 + confidence * 0.22;
}

function suggestionText(suggestion) {
  return [suggestion.fieldName, suggestion.aiRecommendation, suggestion.description, suggestion.recordFieldKey, suggestion.path]
    .filter(Boolean).join(' ');
}

function mapIntent(intent, analysis) {
  const suggestions = Array.isArray(analysis?.suggestions) ? analysis.suggestions : [];
  let best = null;

  for (const suggestion of suggestions) {
    const base = similarity(intent, suggestionText(suggestion));
    const score = Math.min(1,
      base
      + (typeof suggestion.recordCoverage === 'number' ? suggestion.recordCoverage * 0.08 : 0)
      + (typeof suggestion.score === 'number' ? suggestion.score * 0.04 : 0)
    );
    if (!best || score > best.score) best = { intent, score, suggestion };
  }

  if (best && best.score >= 0.16) return best;

  const diagnostics = Array.isArray(analysis?.developerDiagnostics?.fields)
    ? analysis.developerDiagnostics.fields
    : [];

  for (const field of diagnostics) {
    const score = similarity(intent, [field.label, field.technicalFieldKey, field.relativePath].filter(Boolean).join(' '));
    if (!best || score > best.score) {
      best = {
        intent,
        score,
        suggestion: {
          fieldName: field.label ?? field.technicalFieldKey,
          recordFieldKey: field.technicalFieldKey,
          sampleValue: Array.isArray(field.representativeValues) ? field.representativeValues[0] ?? '' : '',
          path: field.relativePath,
        },
      };
    }
  }

  return best && best.score >= 0.16 ? best : null;
}

function evaluate(analysis, objective, candidateScore) {
  const desired = unique([
    ...(Array.isArray(objective.fields) ? objective.fields : []),
    ...(Array.isArray(objective.filters) ? objective.filters.map(f => f.fieldIntent).filter(Boolean) : []),
  ]);
  const mappings = desired.map(intent => mapIntent(intent, analysis)).filter(Boolean);
  const mappingCoverage = desired.length
    ? mappings.length / desired.length
    : (Array.isArray(analysis?.suggestions) && analysis.suggestions.length ? 1 : 0);
  const recordCount = Number(analysis?.recordAnalysis?.recordCount ?? 0);
  const recordScore = recordCount >= 20 ? 1 : recordCount >= 10 ? 0.88 : recordCount >= 5 ? 0.72 : recordCount >= 2 ? 0.52 : recordCount === 1 ? 0.25 : 0;
  const suggestionCount = Array.isArray(analysis?.suggestions) ? analysis.suggestions.length : 0;
  const fieldBreadth = Math.min(1, suggestionCount / Math.max(4, desired.length || 4));
  const collectionBonus = analysis?.recordAnalysis?.collectionDetected === true ? 1 : 0;
  const score = mappingCoverage * 0.46 + recordScore * 0.26 + fieldBreadth * 0.12 + collectionBonus * 0.10 + Math.max(0, Math.min(1, candidateScore)) * 0.06;
  return { score, mappingCoverage, recordCount, mappings };
}

function strongEnough(value) {
  return value.recordCount >= 2 && value.mappingCoverage >= 0.5 && value.score >= 0.52;
}

function buildValueMap(record) {
  const map = new Map();
  for (const field of Array.isArray(record?.fields) ? record.fields : []) {
    const key = field.technicalFieldKey;
    const value = String(field.value ?? '').replace(/\s+/gu, ' ').trim();
    if (!key || !value) continue;
    const values = map.get(key) ?? [];
    if (!values.includes(value)) values.push(value);
    map.set(key, values);
  }
  return map;
}

function buildRows(analysis, mappingsByIntent) {
  const records = Array.isArray(analysis?.developerDiagnostics?.records) ? analysis.developerDiagnostics.records : [];
  if (records.length) {
    return records.slice(0, MAX_RESULT_ROWS).map(record => {
      const map = buildValueMap(record);
      const values = {};
      for (const [intent, mapping] of mappingsByIntent) {
        const key = mapping?.suggestion?.recordFieldKey;
        values[intent] = key && map.has(key) ? map.get(key).join(' | ') : mapping?.suggestion?.sampleValue ?? '';
      }
      return { recordId: String(record.recordId ?? `record-${record.index ?? 0}`), values };
    });
  }

  if (Array.isArray(analysis?.suggestions) && analysis.suggestions.length) {
    const values = {};
    for (const [intent, mapping] of mappingsByIntent) values[intent] = mapping?.suggestion?.sampleValue ?? '';
    return [{ recordId: 'single-page-result', values }];
  }
  return [];
}

function resolveDate(value, now = new Date()) {
  const text = norm(value);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (text === 'today') return today;
  if (text === 'yesterday') return new Date(today.getTime() - 86400000);
  const ago = /^(\d+)\s*(minute|minutes|min|mins|hour|hours|day|days|week|weeks|month|months|year|years)\s+ago$/iu.exec(text);
  if (ago) {
    const n = Number(ago[1]);
    const unit = ago[2];
    const d = new Date(now);
    if (/^min/u.test(unit)) d.setMinutes(d.getMinutes() - n);
    else if (/^hour/u.test(unit)) d.setHours(d.getHours() - n);
    else if (/^day/u.test(unit)) d.setDate(d.getDate() - n);
    else if (/^week/u.test(unit)) d.setDate(d.getDate() - n * 7);
    else if (/^month/u.test(unit)) d.setMonth(d.getMonth() - n);
    else if (/^year/u.test(unit)) d.setFullYear(d.getFullYear() - n);
    return d;
  }
  const parsed = Date.parse(String(value ?? ''));
  return Number.isNaN(parsed) ? null : new Date(parsed);
}

function dayKey(value) {
  const d = resolveDate(value);
  if (!d) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function numberOf(value) {
  const match = String(value ?? '').replace(/,/gu, '').match(/-?\d+(?:\.\d+)?/u);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}

function compare(actual, filter) {
  const operator = filter.operator;
  const type = filter.valueType ?? 'auto';
  const a = norm(actual);
  const b = norm(filter.value);
  const c = norm(filter.valueTo);

  if (operator === 'exists') return a.length > 0;
  if (operator === 'not_exists') return a.length === 0;
  if (!a.length) return false;
  if (operator === 'contains') return a.includes(b);
  if (operator === 'not_contains') return !a.includes(b);
  if (operator === 'starts_with') return a.startsWith(b);
  if (operator === 'ends_with') return a.endsWith(b);
  if (operator === 'regex') {
    try { return new RegExp(String(filter.value ?? ''), 'iu').test(String(actual ?? '')); }
    catch { return false; }
  }

  const useDate = type === 'date' || (type === 'auto' && (['before','after'].includes(operator) || b === 'today' || b === 'yesterday'));
  if (useDate) {
    const ad = resolveDate(actual);
    const bd = resolveDate(filter.value);
    const cd = resolveDate(filter.valueTo);
    if (!ad || !bd) return false;
    if (operator === 'equals') return dayKey(actual) === dayKey(filter.value);
    if (operator === 'not_equals') return dayKey(actual) !== dayKey(filter.value);
    if (operator === 'before') return ad < bd;
    if (operator === 'after') return ad > bd;
    if (operator === 'between' && cd) {
      const low = Math.min(bd.getTime(), cd.getTime());
      const high = Math.max(bd.getTime(), cd.getTime());
      return ad.getTime() >= low && ad.getTime() <= high;
    }
  }

  const an = numberOf(actual);
  const bn = numberOf(filter.value);
  const cn = numberOf(filter.valueTo);
  const useNumber = type === 'number' || (type === 'auto' && an !== null && bn !== null && ['greater_than','greater_than_or_equal','less_than','less_than_or_equal','between'].includes(operator));
  if (useNumber && an !== null && bn !== null) {
    if (operator === 'greater_than') return an > bn;
    if (operator === 'greater_than_or_equal') return an >= bn;
    if (operator === 'less_than') return an < bn;
    if (operator === 'less_than_or_equal') return an <= bn;
    if (operator === 'between' && cn !== null) return an >= Math.min(bn, cn) && an <= Math.max(bn, cn);
  }

  if (operator === 'equals') return a === b;
  if (operator === 'not_equals') return a !== b;
  if (operator === 'greater_than') return a > b;
  if (operator === 'greater_than_or_equal') return a >= b;
  if (operator === 'less_than') return a < b;
  if (operator === 'less_than_or_equal') return a <= b;
  if (operator === 'between') {
    const [low, high] = [b, c].sort();
    return a >= low && a <= high;
  }
  return true;
}

function filterRows(rows, filters, mappingsByIntent, warnings) {
  const active = Array.isArray(filters) ? filters.filter(f => f?.fieldIntent) : [];
  for (const filter of active) if (!mappingsByIntent.has(filter.fieldIntent)) warnings.push(`Filter field could not be mapped: ${filter.fieldIntent}`);
  return rows.filter(row => active.every(filter => mappingsByIntent.has(filter.fieldIntent) && compare(row.values[filter.fieldIntent] ?? '', filter)));
}

function outputFields(objective, analysis) {
  const explicit = Array.isArray(objective.fields) ? unique(objective.fields.map(v => String(v).trim()).filter(Boolean)) : [];
  if (explicit.length) return explicit;
  return Array.isArray(analysis?.suggestions) ? analysis.suggestions.slice(0, 12).map(s => s.fieldName).filter(Boolean) : [];
}

export class ObjectiveRunner {
  constructor({ analysisService }) {
    if (!analysisService || typeof analysisService.analyze !== 'function') throw new Error('ObjectiveRunner requires TargetAnalysisService.');
    this.analysisService = analysisService;
  }

  async analyzeCandidate(candidate, objective, warnings) {
    try {
      const analysis = await this.analysisService.analyze({ nodeId: candidate.id, label: candidate.label, url: candidate.url, debug: true });
      return { candidate, analysis, evaluation: evaluate(analysis, objective, candidate.relevance ?? 0) };
    } catch (error) {
      warnings.push(`Could not analyze ${candidate.url}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  async discoverCandidates(objective, warnings) {
    try {
      const discoverer = new SiteStructureDiscoverer(new PlaywrightRenderer(), {
        maxDepth: 2,
        maxPages: MAX_DISCOVERY_PAGES,
        maxNodes: MAX_DISCOVERY_NODES,
        minConfidence: 0.42,
      });
      const tree = await discoverer.discover(objective.sourceUrl);
      return flattenUrlNodes(tree, objective.sourceUrl)
        .map(node => ({ ...node, relevance: nodeRelevance(node, objective) }))
        .sort((a, b) => b.relevance - a.relevance);
    } catch (error) {
      warnings.push(`Bounded objective discovery failed: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
  }

  async run(objective) {
    const startedAt = new Date().toISOString();
    const warnings = [];
    const phases = [];
    const rootCandidate = { id: 'objective-source-root', label: objective.name || 'Objective source', url: objective.sourceUrl, relevance: 1 };

    phases.push({ phase: 'DIRECT_ANALYSIS', status: 'RUNNING', message: 'Checking the supplied source directly before discovering child pages.' });
    const root = await this.analyzeCandidate(rootCandidate, objective, warnings);
    let selected = root;

    if (root && strongEnough(root.evaluation)) {
      phases.push({ phase: 'DIRECT_ANALYSIS', status: 'COMPLETE', message: 'The source already contains a strong matching record collection. Child discovery was skipped.' });
    } else {
      phases.push({ phase: 'DIRECT_ANALYSIS', status: root ? 'PARTIAL' : 'FAILED', message: 'The source was not strong enough. Starting bounded relevance discovery.' });
      phases.push({ phase: 'BOUNDED_DISCOVERY', status: 'RUNNING', message: `Searching at most ${MAX_DISCOVERY_PAGES} pages and ${MAX_DISCOVERY_NODES} structure nodes.` });
      const candidates = await this.discoverCandidates(objective, warnings);
      phases.push({ phase: 'BOUNDED_DISCOVERY', status: 'COMPLETE', message: `${candidates.length} relevant URL candidates were identified.` });
      const rootUrl = norm(objective.sourceUrl);
      for (const candidate of candidates.filter(c => norm(c.url) !== rootUrl).slice(0, MAX_ANALYSIS_CANDIDATES)) {
        const analyzed = await this.analyzeCandidate(candidate, objective, warnings);
        if (analyzed && (!selected || analyzed.evaluation.score > selected.evaluation.score)) selected = analyzed;
      }
    }

    if (!selected) throw new Error('Objective execution could not find an analyzable target.');

    const fields = outputFields(objective, selected.analysis);
    const filterIntents = Array.isArray(objective.filters) ? objective.filters.map(f => f.fieldIntent).filter(Boolean) : [];
    const intents = unique([...fields, ...filterIntents]);
    const mappingsByIntent = new Map();
    const mappings = [];

    for (const intent of intents) {
      const mapping = mapIntent(intent, selected.analysis);
      if (!mapping) {
        warnings.push(`Requested field could not be mapped: ${intent}`);
        continue;
      }
      mappingsByIntent.set(intent, mapping);
      mappings.push({
        requested: intent,
        detected: mapping.suggestion.fieldName ?? mapping.suggestion.recordFieldKey ?? '',
        recordFieldKey: mapping.suggestion.recordFieldKey ?? null,
        confidence: Number(mapping.score.toFixed(3)),
      });
    }

    const rawRows = buildRows(selected.analysis, mappingsByIntent);
    const filtered = filterRows(rawRows, objective.filters, mappingsByIntent, warnings);
    const rows = filtered.map(row => ({
      recordId: row.recordId,
      values: Object.fromEntries(fields.map(field => [field, row.values[field] ?? ''])),
    }));

    const missing = fields.filter(field => !mappingsByIntent.has(field));
    const status = missing.length === 0 && rows.length > 0 ? 'COMPLETE' : rows.length > 0 ? 'PARTIAL' : 'NO_MATCHES';
    phases.push({ phase: 'RESULT', status, message: `${rows.length} records matched the objective after filtering.` });

    return {
      status,
      startedAt,
      completedAt: new Date().toISOString(),
      sourceUrl: objective.sourceUrl,
      selectedTarget: {
        nodeId: selected.candidate.id,
        label: selected.candidate.label,
        url: selected.candidate.url,
        objectiveScore: Number(selected.evaluation.score.toFixed(3)),
        recordCount: selected.evaluation.recordCount,
        mappingCoverage: Number(selected.evaluation.mappingCoverage.toFixed(3)),
      },
      fields,
      mappings,
      filters: objective.filters,
      recordsBeforeFilter: rawRows.length,
      recordCount: rows.length,
      rows,
      warnings: unique(warnings),
      phases,
      semanticAiUsed: false,
      executionMode: 'DETERMINISTIC_OBJECTIVE_V1',
    };
  }
}
