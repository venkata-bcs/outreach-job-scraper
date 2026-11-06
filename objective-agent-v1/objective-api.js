import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const CURRENT_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const DATA_DIRECTORY = resolve(CURRENT_DIRECTORY, 'data');
const DATA_FILE = resolve(DATA_DIRECTORY, 'objectives.json');
const RUN_DATA_FILE = resolve(DATA_DIRECTORY, 'objective-runs.json');
const MAX_BODY_BYTES = 128 * 1024;
const MAX_RUNS = 200;

const ALLOWED_OPERATORS = new Set([
  'equals','not_equals','contains','not_contains','starts_with','ends_with',
  'greater_than','greater_than_or_equal','less_than','less_than_or_equal',
  'between','before','after','exists','not_exists','regex',
]);
const ALLOWED_OUTPUTS = new Set(['table','csv','json','api']);
const ALLOWED_VALUE_TYPES = new Set(['auto','text','number','date','boolean']);

let objectiveRuntime = null;

export function configureObjectiveRuntime(runtime) {
  if (!runtime || typeof runtime.runObjective !== 'function') {
    throw new Error('Objective runtime must provide runObjective(objective).');
  }
  objectiveRuntime = runtime;
}

async function readJsonArray(file) {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeJsonArray(file, items) {
  await mkdir(DATA_DIRECTORY, { recursive: true });
  const temp = file + '.tmp';
  await writeFile(temp, JSON.stringify(items, null, 2) + '\n', 'utf8');
  await rename(temp, file);
}

const readStore = () => readJsonArray(DATA_FILE);
const writeStore = items => writeJsonArray(DATA_FILE, items);
const readRuns = () => readJsonArray(RUN_DATA_FILE);
const writeRuns = items => writeJsonArray(RUN_DATA_FILE, items.slice(0, MAX_RUNS));

async function readBody(request) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) throw new Error('Objective request body is too large.');
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  return text ? JSON.parse(text) : {};
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

function normalizeSourceUrl(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Source website is required.');
  const raw = value.trim();
  const candidate = /^[a-z][a-z\d+.-]*:\/\//iu.test(raw) ? raw : 'https://' + raw;
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Source website must use HTTP(S).');
  return parsed.href;
}

function normalizeStringArray(value, label, maxItems = 200) {
  if (!Array.isArray(value)) return [];
  if (value.length > maxItems) throw new Error(label + ' contains too many items.');
  return [...new Set(value.map(item => String(item ?? '').trim()).filter(Boolean))];
}

function normalizeFilters(value) {
  if (!Array.isArray(value)) return [];
  if (value.length > 100) throw new Error('Too many filters.');
  return value.map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error(`Filter ${index + 1} is invalid.`);
    const fieldIntent = String(item.fieldIntent ?? '').trim();
    const operator = String(item.operator ?? '').trim();
    const valueType = String(item.valueType ?? 'auto').trim();
    if (!fieldIntent) throw new Error(`Filter ${index + 1} requires a field intent.`);
    if (!ALLOWED_OPERATORS.has(operator)) throw new Error(`Filter ${index + 1} uses an unsupported operator.`);
    if (!ALLOWED_VALUE_TYPES.has(valueType)) throw new Error(`Filter ${index + 1} uses an unsupported value type.`);
    return { fieldIntent, operator, valueType, value: item.value ?? '', valueTo: item.valueTo ?? '' };
  });
}

function normalizeObjective(body, existing = null) {
  if (!body || typeof body !== 'object') throw new Error('Objective body must be an object.');
  const description = String(body.objective ?? existing?.objective ?? '').trim();
  if (!description) throw new Error('Objective description is required.');
  if (description.length > 5000) throw new Error('Objective description is too long.');
  const sourceUrl = normalizeSourceUrl(body.sourceUrl ?? existing?.sourceUrl);
  const fields = normalizeStringArray(body.fields ?? existing?.fields ?? [], 'Fields');
  const filters = normalizeFilters(body.filters ?? existing?.filters ?? []);
  const outputsRaw = normalizeStringArray(body.outputs ?? existing?.outputs ?? ['table','api'], 'Outputs', 10);
  const outputs = outputsRaw.filter(item => ALLOWED_OUTPUTS.has(item));
  const nameRaw = String(body.name ?? existing?.name ?? '').trim();
  return {
    name: nameRaw || description.slice(0, 72),
    sourceUrl,
    objective: description,
    fields,
    filters,
    outputs: outputs.length ? outputs : ['table'],
  };
}

function summary(item) {
  return {
    objectiveId: item.objectiveId,
    name: item.name,
    sourceUrl: item.sourceUrl,
    fields: item.fields,
    filters: item.filters,
    outputs: item.outputs,
    status: item.status,
    lastRunAt: item.lastRunAt ?? null,
    lastRunId: item.lastRunId ?? null,
    lastRecordCount: item.lastRecordCount ?? 0,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

async function updateObjective(id, patch) {
  const items = await readStore();
  const index = items.findIndex(item => item.objectiveId === id);
  if (index < 0) return null;
  items[index] = { ...items[index], ...patch, updatedAt: new Date().toISOString() };
  await writeStore(items);
  return items[index];
}

async function saveRun(run) {
  const runs = await readRuns();
  runs.unshift(run);
  await writeRuns(runs);
}

async function executeObjective(objective) {
  if (!objectiveRuntime) throw new Error('Objective runtime is not configured.');
  const runId = 'run_' + randomUUID();
  const startedAt = new Date().toISOString();
  await updateObjective(objective.objectiveId, { status: 'RUNNING', activeRunId: runId });

  try {
    const result = await objectiveRuntime.runObjective(objective);
    const run = {
      runId,
      objectiveId: objective.objectiveId,
      objectiveName: objective.name,
      sourceUrl: objective.sourceUrl,
      status: result.status ?? 'COMPLETE',
      startedAt,
      completedAt: result.completedAt ?? new Date().toISOString(),
      selectedTarget: result.selectedTarget ?? null,
      fields: result.fields ?? [],
      mappings: result.mappings ?? [],
      filters: result.filters ?? objective.filters ?? [],
      recordsBeforeFilter: result.recordsBeforeFilter ?? 0,
      recordCount: result.recordCount ?? 0,
      rows: result.rows ?? [],
      warnings: result.warnings ?? [],
      phases: result.phases ?? [],
      semanticAiUsed: result.semanticAiUsed === true,
      executionMode: result.executionMode ?? 'UNKNOWN',
    };
    await saveRun(run);
    await updateObjective(objective.objectiveId, {
      status: run.status,
      lastRunAt: run.completedAt,
      lastRunId: runId,
      activeRunId: null,
      lastRecordCount: run.recordCount,
    });
    return run;
  } catch (error) {
    const completedAt = new Date().toISOString();
    const run = {
      runId,
      objectiveId: objective.objectiveId,
      objectiveName: objective.name,
      sourceUrl: objective.sourceUrl,
      status: 'FAILED',
      startedAt,
      completedAt,
      selectedTarget: null,
      fields: objective.fields ?? [],
      mappings: [],
      filters: objective.filters ?? [],
      recordsBeforeFilter: 0,
      recordCount: 0,
      rows: [],
      warnings: [],
      phases: [],
      semanticAiUsed: false,
      executionMode: 'DETERMINISTIC_OBJECTIVE_V1',
      error: error instanceof Error ? error.message : String(error),
    };
    await saveRun(run);
    await updateObjective(objective.objectiveId, {
      status: 'FAILED',
      lastRunAt: completedAt,
      lastRunId: runId,
      activeRunId: null,
      lastRecordCount: 0,
    });
    return run;
  }
}

export async function tryHandleObjectiveRequest(request, response) {
  const requestUrl = new URL(request.url || '/', 'http://127.0.0.1');

  if (requestUrl.pathname.startsWith('/api/objective-runs')) {
    if (request.method !== 'GET') {
      sendJson(response, 405, { error: 'Method not allowed.' });
      return true;
    }
    const parts = requestUrl.pathname.split('/').filter(Boolean);
    const runId = parts.length >= 3 ? parts[2] : null;
    const runs = await readRuns();
    if (runId !== null) {
      const run = runs.find(item => item.runId === runId);
      if (!run) {
        sendJson(response, 404, { error: 'Objective run not found.' });
        return true;
      }
      sendJson(response, 200, run);
      return true;
    }
    sendJson(response, 200, {
      runs: runs.map(({ rows, ...rest }) => rest),
      count: runs.length,
    });
    return true;
  }

  if (!requestUrl.pathname.startsWith('/api/objectives')) return false;

  try {
    const parts = requestUrl.pathname.split('/').filter(Boolean);
    const id = parts.length >= 3 ? parts[2] : null;
    const action = parts.length >= 4 ? parts[3] : null;

    if (request.method === 'GET' && id === null) {
      const items = await readStore();
      sendJson(response, 200, { objectives: items.map(summary), count: items.length });
      return true;
    }

    if (request.method === 'POST' && id === null) {
      const normalized = normalizeObjective(await readBody(request));
      const now = new Date().toISOString();
      const item = {
        objectiveId: 'obj_' + randomUUID(),
        ...normalized,
        status: 'READY',
        lastRunAt: null,
        lastRunId: null,
        lastRecordCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      const items = await readStore();
      items.unshift(item);
      await writeStore(items);
      sendJson(response, 201, item);
      return true;
    }

    if (id !== null) {
      const items = await readStore();
      const item = items.find(entry => entry.objectiveId === id);
      if (!item) {
        sendJson(response, 404, { error: 'Objective not found.' });
        return true;
      }

      if (action === 'run' && request.method === 'POST') {
        const run = await executeObjective(item);
        sendJson(response, run.status === 'FAILED' ? 500 : 200, run);
        return true;
      }

      if (action === 'status' && request.method === 'GET') {
        const fresh = (await readStore()).find(entry => entry.objectiveId === id) ?? item;
        sendJson(response, 200, {
          objectiveId: id,
          status: fresh.status,
          activeRunId: fresh.activeRunId ?? null,
          lastRunId: fresh.lastRunId ?? null,
          lastRunAt: fresh.lastRunAt ?? null,
          lastRecordCount: fresh.lastRecordCount ?? 0,
        });
        return true;
      }

      if (action === 'results' && request.method === 'GET') {
        const run = (await readRuns()).find(entry => entry.objectiveId === id);
        if (!run) {
          sendJson(response, 404, { error: 'No objective results are available yet.' });
          return true;
        }
        sendJson(response, 200, run);
        return true;
      }

      if (action !== null) {
        sendJson(response, 404, { error: 'Objective action not found.' });
        return true;
      }

      if (request.method === 'GET') {
        sendJson(response, 200, item);
        return true;
      }

      if (request.method === 'PATCH') {
        const index = items.findIndex(entry => entry.objectiveId === id);
        const normalized = normalizeObjective(await readBody(request), items[index]);
        items[index] = {
          ...items[index],
          ...normalized,
          status: items[index].status === 'RUNNING' ? 'RUNNING' : 'READY',
          updatedAt: new Date().toISOString(),
        };
        await writeStore(items);
        sendJson(response, 200, items[index]);
        return true;
      }

      if (request.method === 'DELETE') {
        await writeStore(items.filter(entry => entry.objectiveId !== id));
        sendJson(response, 200, { deleted: true, objectiveId: id });
        return true;
      }
    }

    sendJson(response, 405, { error: 'Method not allowed.' });
    return true;
  } catch (error) {
    sendJson(response, 400, { error: error instanceof Error ? error.message : 'Objective request failed.' });
    return true;
  }
}
