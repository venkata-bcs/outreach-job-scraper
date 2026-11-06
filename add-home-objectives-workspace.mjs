import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const uiDir = path.join(root, 'demo', 'structure-ui');
const indexPath = path.join(uiDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  throw new Error('demo/structure-ui/index.html not found. Run this from the scraper repository root.');
}

const homeHtml = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Agentic Loop</title>
  <style>
    :root {
      --ink:#171923;
      --muted:#676c7b;
      --line:#e8e9ef;
      --soft:#f7f7fb;
      --purple:#7c3aed;
      --green:#16865d;
      --blue:#2f72d6;
    }
    * { box-sizing:border-box; }
    body {
      margin:0;
      color:var(--ink);
      background:#fff;
      font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
    }
    a { color:inherit; text-decoration:none; }
    .home-shell { width:min(1180px,calc(100% - 40px)); margin:0 auto; }
    .home-nav {
      height:76px;
      display:flex;
      align-items:center;
      justify-content:space-between;
      border-bottom:1px solid var(--line);
    }
    .home-brand { display:flex; align-items:center; gap:12px; font-weight:800; }
    .home-mark {
      width:36px; height:36px; border-radius:11px; display:grid; place-items:center;
      background:linear-gradient(135deg,#8b5cf6,#6d28d9); color:white; font-size:18px;
    }
    .home-links { display:flex; align-items:center; gap:26px; color:var(--muted); font-size:14px; }
    .home-open {
      padding:10px 16px; border-radius:10px; background:#171923; color:white; font-weight:700;
    }
    .hero {
      min-height:620px; display:grid; grid-template-columns:1.1fr .9fr; gap:64px; align-items:center;
      padding:76px 0 68px;
    }
    .eyebrow { color:var(--purple); font-size:12px; font-weight:800; letter-spacing:.14em; }
    h1 { margin:14px 0 20px; font-size:clamp(46px,6vw,76px); line-height:.98; letter-spacing:-.045em; }
    .hero-copy { max-width:680px; color:var(--muted); font-size:19px; line-height:1.7; }
    .hero-actions { display:flex; gap:12px; margin-top:30px; flex-wrap:wrap; }
    .btn { padding:13px 18px; border-radius:11px; font-weight:750; border:1px solid var(--line); }
    .btn.primary { color:white; background:var(--purple); border-color:var(--purple); }
    .btn.secondary { background:white; }
    .hero-card {
      border:1px solid var(--line); border-radius:22px; padding:22px; background:linear-gradient(180deg,#fff,#faf9ff);
      box-shadow:0 24px 70px rgba(34,25,78,.08);
    }
    .prompt-box { border:1px solid #ded9f5; border-radius:16px; padding:18px; background:white; }
    .prompt-label { font-size:11px; font-weight:800; color:var(--purple); letter-spacing:.1em; }
    .prompt-text { margin-top:12px; font-size:16px; line-height:1.55; }
    .prompt-tags { display:flex; gap:8px; flex-wrap:wrap; margin-top:16px; }
    .tag { padding:7px 10px; border-radius:999px; background:#f2efff; color:#6540bb; font-size:11px; font-weight:700; }
    .flow { display:grid; gap:10px; margin-top:14px; }
    .flow-row { display:flex; align-items:center; gap:12px; padding:12px; border-radius:12px; background:#fff; border:1px solid var(--line); }
    .flow-dot { width:9px; height:9px; border-radius:50%; background:var(--green); }
    .section { padding:84px 0; border-top:1px solid var(--line); }
    .section-head { max-width:760px; margin-bottom:34px; }
    .section h2 { margin:8px 0 12px; font-size:38px; letter-spacing:-.03em; }
    .section p { color:var(--muted); line-height:1.7; }
    .cap-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; }
    .cap { border:1px solid var(--line); border-radius:16px; padding:20px; background:white; }
    .cap strong { display:block; margin-bottom:8px; }
    .cap span { color:var(--muted); font-size:13px; line-height:1.55; }
    .steps { display:grid; grid-template-columns:repeat(6,1fr); gap:10px; }
    .step { padding:18px; border-radius:14px; background:var(--soft); min-height:150px; }
    .step b { color:var(--purple); font-size:12px; }
    .step strong { display:block; margin:16px 0 7px; }
    .step span { color:var(--muted); font-size:12px; line-height:1.5; }
    .modes { display:grid; grid-template-columns:1fr 1fr; gap:18px; }
    .mode { border:1px solid var(--line); border-radius:18px; padding:28px; background:white; }
    .mode h3 { margin:0 0 10px; font-size:24px; }
    .mode p { margin:0 0 22px; }
    .cta {
      margin:0 0 70px; padding:38px; border-radius:22px; color:white;
      background:linear-gradient(135deg,#171923,#33225b); display:flex; justify-content:space-between; gap:24px; align-items:center;
    }
    .cta h2 { margin:0 0 8px; font-size:32px; }
    .cta p { margin:0; color:#d9d4e8; }
    .cta .btn { background:white; color:#171923; border-color:white; white-space:nowrap; }
    @media (max-width:900px) {
      .home-links a:not(.home-open) { display:none; }
      .hero { grid-template-columns:1fr; }
      .cap-grid { grid-template-columns:1fr 1fr; }
      .steps { grid-template-columns:1fr 1fr 1fr; }
      .modes { grid-template-columns:1fr; }
    }
    @media (max-width:620px) {
      .home-shell { width:min(100% - 24px,1180px); }
      .hero { padding-top:48px; }
      .cap-grid,.steps { grid-template-columns:1fr; }
      .cta { align-items:flex-start; flex-direction:column; }
    }
  </style>
</head>
<body>
  <div class="home-shell">
    <nav class="home-nav">
      <a class="home-brand" href="/">
        <span class="home-mark">◇</span>
        <span>Agentic Loop</span>
      </a>
      <div class="home-links">
        <a href="#about">About</a>
        <a href="#how">How it works</a>
        <a href="#modes">Ways to use</a>
        <a class="home-open" href="/app">Open Agentic Loop</a>
      </div>
    </nav>

    <main>
      <section class="hero" id="about">
        <div>
          <div class="eyebrow">UNIVERSAL DATA DISCOVERY + EXTRACTION</div>
          <h1>Tell us what data you need.</h1>
          <p class="hero-copy">
            Agentic Loop discovers where useful records live, identifies their fields, applies your conditions and turns the result into structured data without requiring website-specific scraping rules.
          </p>
          <div class="hero-actions">
            <a class="btn primary" href="/app#objectives">Start with an Objective</a>
            <a class="btn secondary" href="/app#discover">Explore a Website</a>
          </div>
        </div>
        <div class="hero-card">
          <div class="prompt-box">
            <div class="prompt-label">OBJECTIVE EXAMPLE</div>
            <div class="prompt-text">
              Find the records I need between two dates, keep only the fields I care about, apply my conditions and make the final data available through API.
            </div>
            <div class="prompt-tags">
              <span class="tag">Date range</span>
              <span class="tag">Text conditions</span>
              <span class="tag">Numeric filters</span>
              <span class="tag">Selected fields</span>
            </div>
          </div>
          <div class="flow">
            <div class="flow-row"><span class="flow-dot"></span><span>Understand the objective</span></div>
            <div class="flow-row"><span class="flow-dot"></span><span>Discover relevant structure and records</span></div>
            <div class="flow-row"><span class="flow-dot"></span><span>Validate, filter and deliver structured output</span></div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <div class="eyebrow">WHAT WE DO</div>
          <h2>One system for discovery, extraction and delivery.</h2>
          <p>Use the guided objective workflow when you already know what you need, or use structure discovery when you want to inspect a website first.</p>
        </div>
        <div class="cap-grid">
          <div class="cap"><strong>Universal Discovery</strong><span>Find meaningful structures without hardcoding a site, category or fixed hierarchy.</span></div>
          <div class="cap"><strong>Objective Extraction</strong><span>Describe the record, fields and requirements you want instead of manually navigating every child page.</span></div>
          <div class="cap"><strong>Universal Filters</strong><span>Apply text, number, date, boolean, existence and range conditions to discovered fields.</span></div>
          <div class="cap"><strong>Structured Delivery</strong><span>Use table, CSV, JSON and API-ready outputs for downstream systems.</span></div>
        </div>
      </section>

      <section class="section" id="how">
        <div class="section-head">
          <div class="eyebrow">HOW IT WORKS</div>
          <h2>From intent to usable records.</h2>
        </div>
        <div class="steps">
          <div class="step"><b>01</b><strong>Describe</strong><span>Define what records and fields you need.</span></div>
          <div class="step"><b>02</b><strong>Discover</strong><span>Find the relevant site structure and evidence.</span></div>
          <div class="step"><b>03</b><strong>Identify</strong><span>Detect record boundaries and candidate fields.</span></div>
          <div class="step"><b>04</b><strong>Filter</strong><span>Apply your date, text, number or existence conditions.</span></div>
          <div class="step"><b>05</b><strong>Validate</strong><span>Check that the records and selected fields are usable.</span></div>
          <div class="step"><b>06</b><strong>Deliver</strong><span>Return structured results for UI, export or API use.</span></div>
        </div>
      </section>

      <section class="section" id="modes">
        <div class="section-head">
          <div class="eyebrow">TWO WAYS TO USE AGENTIC LOOP</div>
          <h2>Start from your objective or start from the website.</h2>
        </div>
        <div class="modes">
          <article class="mode">
            <h3>I know what I want</h3>
            <p>Create an Objective Sheet with the source, desired records, required fields, filters and output requirements.</p>
            <a class="btn primary" href="/app#objectives">Create Objective</a>
          </article>
          <article class="mode">
            <h3>I want to explore first</h3>
            <p>Open the existing structure-discovery workspace, inspect the site and manually choose what should be extracted.</p>
            <a class="btn secondary" href="/app#discover">Open Discover</a>
          </article>
        </div>
      </section>

      <section class="cta">
        <div>
          <h2>Open the Agentic Loop workspace.</h2>
          <p>Objectives, discovery, results, activity, API, history and settings live inside the application.</p>
        </div>
        <a class="btn" href="/app">Open Agentic Loop</a>
      </section>
    </main>
  </div>
</body>
</html>`;

const objectiveApiJs = String.raw`import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const CURRENT_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const DATA_DIRECTORY = resolve(CURRENT_DIRECTORY, 'data');
const DATA_FILE = resolve(DATA_DIRECTORY, 'objectives.json');
const MAX_BODY_BYTES = 128 * 1024;
const ALLOWED_OPERATORS = new Set([
  'equals','not_equals','contains','not_contains','starts_with','ends_with',
  'greater_than','greater_than_or_equal','less_than','less_than_or_equal',
  'between','before','after','exists','not_exists','regex'
]);
const ALLOWED_OUTPUTS = new Set(['table','csv','json','api']);

async function readStore() {
  try {
    const text = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeStore(items) {
  await mkdir(DATA_DIRECTORY, { recursive: true });
  const temp = DATA_FILE + '.tmp';
  await writeFile(temp, JSON.stringify(items, null, 2) + '\n', 'utf8');
  await rename(temp, DATA_FILE);
}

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
  return text.length === 0 ? {} : JSON.parse(text);
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  response.end(JSON.stringify(body));
}

function normalizeSourceUrl(value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('Source website is required.');
  }
  const raw = value.trim();
  const candidate = /^[a-z][a-z\d+.-]*:\/\//iu.test(raw) ? raw : 'https://' + raw;
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Source website must use HTTP(S).');
  }
  return parsed.href;
}

function normalizeStringArray(value, label, maxItems = 200) {
  if (!Array.isArray(value)) return [];
  if (value.length > maxItems) throw new Error(label + ' contains too many items.');
  return [...new Set(value.map(item => String(item || '').trim()).filter(Boolean))];
}

function normalizeFilters(value) {
  if (!Array.isArray(value)) return [];
  if (value.length > 100) throw new Error('Too many filters.');
  return value.map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error('Filter ' + (index + 1) + ' is invalid.');
    const fieldIntent = String(item.fieldIntent || '').trim();
    const operator = String(item.operator || '').trim();
    if (!fieldIntent) throw new Error('Filter ' + (index + 1) + ' requires a field intent.');
    if (!ALLOWED_OPERATORS.has(operator)) throw new Error('Filter ' + (index + 1) + ' uses an unsupported operator.');
    return {
      fieldIntent,
      operator,
      value: item.value ?? '',
      valueTo: item.valueTo ?? ''
    };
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
  const name = nameRaw || description.slice(0, 72);
  return { name, sourceUrl, objective: description, fields, filters, outputs: outputs.length ? outputs : ['table'] };
}

export async function tryHandleObjectiveRequest(request, response) {
  const requestUrl = new URL(request.url || '/', 'http://127.0.0.1');
  if (!requestUrl.pathname.startsWith('/api/objectives')) return false;

  try {
    const parts = requestUrl.pathname.split('/').filter(Boolean);
    const id = parts.length >= 3 ? parts[2] : null;

    if (request.method === 'GET' && id === null) {
      const items = await readStore();
      sendJson(response, 200, { objectives: items, count: items.length });
      return true;
    }

    if (request.method === 'POST' && id === null) {
      const body = await readBody(request);
      const normalized = normalizeObjective(body);
      const now = new Date().toISOString();
      const item = {
        objectiveId: 'obj_' + randomUUID(),
        ...normalized,
        status: 'READY',
        createdAt: now,
        updatedAt: now
      };
      const items = await readStore();
      items.unshift(item);
      await writeStore(items);
      sendJson(response, 201, item);
      return true;
    }

    if (id !== null && request.method === 'GET') {
      const items = await readStore();
      const item = items.find(entry => entry.objectiveId === id);
      if (!item) {
        sendJson(response, 404, { error: 'Objective not found.' });
        return true;
      }
      sendJson(response, 200, item);
      return true;
    }

    if (id !== null && request.method === 'PATCH') {
      const items = await readStore();
      const index = items.findIndex(entry => entry.objectiveId === id);
      if (index < 0) {
        sendJson(response, 404, { error: 'Objective not found.' });
        return true;
      }
      const body = await readBody(request);
      const normalized = normalizeObjective(body, items[index]);
      items[index] = { ...items[index], ...normalized, updatedAt: new Date().toISOString() };
      await writeStore(items);
      sendJson(response, 200, items[index]);
      return true;
    }

    if (id !== null && request.method === 'DELETE') {
      const items = await readStore();
      const next = items.filter(entry => entry.objectiveId !== id);
      if (next.length === items.length) {
        sendJson(response, 404, { error: 'Objective not found.' });
        return true;
      }
      await writeStore(next);
      sendJson(response, 200, { deleted: true, objectiveId: id });
      return true;
    }

    sendJson(response, 405, { error: 'Method not allowed.' });
    return true;
  } catch (error) {
    sendJson(response, 400, { error: error instanceof Error ? error.message : 'Objective request failed.' });
    return true;
  }
}
`;

const workspaceCss = String.raw`.workspace-view {
  padding: 28px 32px 46px;
  min-height: 100vh;
  background: #fafbfe;
}
.workspace-view[hidden] { display:none !important; }
.workspace-page-head { display:flex; align-items:flex-start; justify-content:space-between; gap:20px; margin-bottom:22px; }
.workspace-page-head h1 { margin:0; font-size:28px; letter-spacing:-.025em; color:#1d2029; }
.workspace-page-head p { margin:7px 0 0; color:#737887; font-size:13px; }
.workspace-home-link { border:1px solid #e5e7ee; background:white; border-radius:10px; padding:9px 12px; color:#606574; font-size:12px; text-decoration:none; }
.workspace-grid { display:grid; grid-template-columns:minmax(0, .9fr) minmax(520px, 1.35fr); gap:18px; }
.workspace-card { background:white; border:1px solid #e7e9f0; border-radius:16px; padding:20px; box-shadow:0 8px 28px rgba(31,35,48,.035); }
.workspace-card h2 { margin:0 0 5px; font-size:16px; color:#262a35; }
.workspace-card .hint { margin:0 0 18px; color:#818694; font-size:11px; line-height:1.55; }
.objective-form { display:grid; gap:14px; }
.objective-field { display:grid; gap:6px; }
.objective-field label { color:#555b6b; font-size:11px; font-weight:750; }
.objective-field input,.objective-field textarea,.objective-field select {
  width:100%; border:1px solid #dfe2ea; border-radius:10px; background:#fff; color:#262a35; padding:10px 11px; font:inherit; font-size:12px;
}
.objective-field textarea { min-height:100px; resize:vertical; line-height:1.5; }
.objective-field input:focus,.objective-field textarea:focus,.objective-field select:focus { outline:2px solid rgba(124,58,237,.11); border-color:#9d7be5; }
.objective-filter-list { display:grid; gap:8px; }
.objective-filter-row { display:grid; grid-template-columns:1.1fr .9fr 1fr 1fr 34px; gap:7px; align-items:center; }
.objective-filter-remove { width:34px; height:34px; border:1px solid #e5e7ed; background:#fff; border-radius:9px; cursor:pointer; color:#8b5b61; }
.objective-inline-actions { display:flex; gap:9px; align-items:center; flex-wrap:wrap; }
.objective-button { border:1px solid #dedfeb; border-radius:10px; padding:9px 12px; background:#fff; color:#545969; font-size:11px; font-weight:750; cursor:pointer; }
.objective-button.primary { background:#7c3aed; border-color:#7c3aed; color:#fff; }
.objective-button.danger { color:#b64750; }
.objective-outputs { display:flex; gap:13px; flex-wrap:wrap; }
.objective-output { display:flex; align-items:center; gap:6px; font-size:11px; color:#626777; }
.objective-status { min-height:18px; color:#666c7c; font-size:11px; }
.objective-status.error { color:#c74747; }
.objective-table-wrap { overflow:auto; border:1px solid #eceef3; border-radius:12px; }
.objective-table { width:100%; border-collapse:collapse; min-width:940px; }
.objective-table th { padding:10px; background:#f8f9fc; border-bottom:1px solid #e9ebf1; text-align:left; color:#727788; font-size:9px; letter-spacing:.07em; }
.objective-table td { padding:11px 10px; border-bottom:1px solid #eff0f4; vertical-align:top; color:#343844; font-size:11px; line-height:1.45; }
.objective-table tr:last-child td { border-bottom:0; }
.objective-pill { display:inline-flex; align-items:center; padding:4px 7px; border-radius:999px; background:#f2efff; color:#6841b4; font-size:9px; font-weight:800; }
.objective-empty { padding:36px 20px; text-align:center; color:#8a8f9d; font-size:12px; }
.workspace-simple { max-width:920px; }
.api-endpoint { display:grid; grid-template-columns:72px 1fr; gap:10px; padding:11px 0; border-bottom:1px solid #eceef2; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:12px; }
.api-method { color:#7c3aed; font-weight:800; }
.workspace-note { margin-top:14px; padding:12px 14px; border-radius:11px; background:#f7f4ff; color:#645878; font-size:11px; line-height:1.55; }
@media (max-width:1100px) { .workspace-grid { grid-template-columns:1fr; } }
@media (max-width:760px) { .workspace-view { padding:20px 16px 40px; } .objective-filter-row { grid-template-columns:1fr; } }
`;

const workspaceJs = String.raw`(() => {
  'use strict';

  const OPERATORS = [
    ['equals','Equals'],['not_equals','Not equals'],['contains','Contains'],['not_contains','Does not contain'],
    ['starts_with','Starts with'],['ends_with','Ends with'],['greater_than','Greater than'],
    ['greater_than_or_equal','Greater than or equal'],['less_than','Less than'],['less_than_or_equal','Less than or equal'],
    ['between','Between'],['before','Before'],['after','After'],['exists','Exists'],['not_exists','Does not exist'],['regex','Regex']
  ];

  let main;
  let nativeSections = [];
  let views = {};
  let nav;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, action, active = false, id = '') {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'exact-nav-button' + (active ? ' active' : '');
    if (id) node.id = id;
    const icon = el('span','exact-nav-icon', label === 'Objectives' ? '◎' : label === 'Discover' ? '⌕' : label === 'Results' ? '◩' : label === 'Activity' ? '≋' : label === 'API' ? '{}' : label === 'History' ? '◷' : '⚙');
    const copy = el('span','exact-nav-label',label);
    node.append(icon,copy);
    node.addEventListener('click',action);
    return node;
  }

  function setActive(label) {
    nav.querySelectorAll('.exact-nav-button').forEach(item => {
      const text = item.querySelector('.exact-nav-label')?.textContent?.trim();
      item.classList.toggle('active', text === label);
    });
  }

  function hideNative(hidden) {
    nativeSections.forEach(section => { section.hidden = hidden; });
  }

  function showView(name) {
    Object.values(views).forEach(view => { view.hidden = true; });
    if (name === 'discover') {
      hideNative(false);
      setActive('Discover');
    } else {
      hideNative(true);
      if (views[name]) views[name].hidden = false;
      const label = name === 'objectives' ? 'Objectives' : name === 'results' ? 'Results' : name === 'api' ? 'API' : name === 'history' ? 'History' : 'Settings';
      setActive(label);
    }
    if (location.hash !== '#' + name) history.replaceState(null,'','#' + name);
    if (name === 'objectives') void loadObjectives();
  }

  function pageHead(title, copy) {
    const head = el('div','workspace-page-head');
    const left = el('div');
    left.append(el('h1','',title), el('p','',copy));
    const home = el('a','workspace-home-link','Product Home');
    home.href = '/';
    head.append(left,home);
    return head;
  }

  function addFilterRow(host, initial = {}) {
    const row = el('div','objective-filter-row');
    const field = document.createElement('input');
    field.placeholder = 'Field intent';
    field.value = initial.fieldIntent || '';
    field.dataset.role = 'filter-field';
    const operator = document.createElement('select');
    operator.dataset.role = 'filter-operator';
    OPERATORS.forEach(([value,label]) => {
      const option = document.createElement('option');
      option.value = value; option.textContent = label;
      if ((initial.operator || 'contains') === value) option.selected = true;
      operator.append(option);
    });
    const value = document.createElement('input');
    value.placeholder = 'Value';
    value.value = initial.value ?? '';
    value.dataset.role = 'filter-value';
    const valueTo = document.createElement('input');
    valueTo.placeholder = 'Second value';
    valueTo.value = initial.valueTo ?? '';
    valueTo.dataset.role = 'filter-value-to';
    const remove = el('button','objective-filter-remove','×');
    remove.type = 'button';
    remove.addEventListener('click',() => row.remove());
    row.append(field,operator,value,valueTo,remove);
    host.append(row);
  }

  function buildObjectivesView() {
    const view = el('section','workspace-view');
    view.id = 'workspaceObjectives';
    view.append(pageHead('Objectives','Define exactly what data you want. The saved sheet becomes a reusable contract for the future objective agent and API.'));

    const grid = el('div','workspace-grid');
    const formCard = el('div','workspace-card');
    formCard.append(el('h2','','Create Objective'), el('p','hint','Describe the source, desired records, required fields, filters and output requirements.'));

    const form = el('form','objective-form');
    form.id = 'objectiveForm';

    const nameWrap = el('div','objective-field');
    nameWrap.append(el('label','','Objective name'), Object.assign(document.createElement('input'), { id:'objectiveName', placeholder:'Optional short name' }));
    const sourceWrap = el('div','objective-field');
    sourceWrap.append(el('label','','Source website'), Object.assign(document.createElement('input'), { id:'objectiveSource', placeholder:'https://example.com', required:true }));
    const objectiveWrap = el('div','objective-field');
    objectiveWrap.append(el('label','','What data do you want?'), Object.assign(document.createElement('textarea'), { id:'objectiveDescription', placeholder:'Describe the records you want and what should qualify.', required:true }));
    const fieldsWrap = el('div','objective-field');
    fieldsWrap.append(el('label','','Required fields'), Object.assign(document.createElement('textarea'), { id:'objectiveFields', placeholder:'Title\nDate\nLocation\nURL' }));

    const filtersWrap = el('div','objective-field');
    filtersWrap.append(el('label','','Filters'));
    const filterList = el('div','objective-filter-list');
    filterList.id = 'objectiveFilterList';
    filtersWrap.append(filterList);
    const addFilter = el('button','objective-button','+ Add filter');
    addFilter.type = 'button';
    addFilter.addEventListener('click',() => addFilterRow(filterList));
    filtersWrap.append(addFilter);

    const outputsWrap = el('div','objective-field');
    outputsWrap.append(el('label','','Outputs'));
    const outputs = el('div','objective-outputs');
    [['table','Table'],['csv','CSV'],['json','JSON'],['api','API']].forEach(([value,label]) => {
      const holder = el('label','objective-output');
      const input = document.createElement('input');
      input.type = 'checkbox'; input.value = value; input.dataset.role = 'objective-output'; input.checked = value === 'table' || value === 'api';
      holder.append(input, document.createTextNode(label)); outputs.append(holder);
    });
    outputsWrap.append(outputs);

    const status = el('div','objective-status'); status.id = 'objectiveFormStatus';
    const actions = el('div','objective-inline-actions');
    const save = el('button','objective-button primary','Save Objective'); save.type = 'submit';
    const explore = el('button','objective-button','Explore Website Instead'); explore.type = 'button'; explore.addEventListener('click',() => showView('discover'));
    actions.append(save,explore);

    form.append(nameWrap,sourceWrap,objectiveWrap,fieldsWrap,filtersWrap,outputsWrap,status,actions);
    formCard.append(form);

    const sheetCard = el('div','workspace-card');
    sheetCard.append(el('h2','','Objective Sheet'), el('p','hint','Saved objectives are persisted locally and available through the Objective API.'));
    const tableWrap = el('div','objective-table-wrap');
    tableWrap.id = 'objectiveTableHost';
    sheetCard.append(tableWrap);
    grid.append(formCard,sheetCard);
    view.append(grid);

    addFilterRow(filterList);
    form.addEventListener('submit',saveObjective);
    return view;
  }

  function collectFilters() {
    return [...document.querySelectorAll('#objectiveFilterList .objective-filter-row')]
      .map(row => ({
        fieldIntent: row.querySelector('[data-role="filter-field"]').value.trim(),
        operator: row.querySelector('[data-role="filter-operator"]').value,
        value: row.querySelector('[data-role="filter-value"]').value.trim(),
        valueTo: row.querySelector('[data-role="filter-value-to"]').value.trim()
      }))
      .filter(item => item.fieldIntent.length > 0);
  }

  async function saveObjective(event) {
    event.preventDefault();
    const status = document.getElementById('objectiveFormStatus');
    status.className = 'objective-status'; status.textContent = 'Saving objective...';
    const fields = document.getElementById('objectiveFields').value.split(/[\n,]/u).map(item => item.trim()).filter(Boolean);
    const outputs = [...document.querySelectorAll('[data-role="objective-output"]:checked')].map(item => item.value);
    const payload = {
      name: document.getElementById('objectiveName').value.trim(),
      sourceUrl: document.getElementById('objectiveSource').value.trim(),
      objective: document.getElementById('objectiveDescription').value.trim(),
      fields,
      filters: collectFilters(),
      outputs
    };
    try {
      const response = await fetch('/api/objectives', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Could not save objective.');
      status.textContent = 'Objective saved.';
      event.currentTarget.reset();
      const list = document.getElementById('objectiveFilterList'); list.innerHTML = ''; addFilterRow(list);
      document.querySelectorAll('[data-role="objective-output"]').forEach(input => { input.checked = input.value === 'table' || input.value === 'api'; });
      await loadObjectives();
    } catch (error) {
      status.className = 'objective-status error';
      status.textContent = error instanceof Error ? error.message : 'Could not save objective.';
    }
  }

  function short(value, max = 80) {
    const text = String(value ?? '');
    return text.length > max ? text.slice(0,max - 1) + '…' : text;
  }

  async function deleteObjective(id) {
    if (!confirm('Delete this objective?')) return;
    await fetch('/api/objectives/' + encodeURIComponent(id), { method:'DELETE' });
    await loadObjectives();
  }

  function renderObjectives(items) {
    const host = document.getElementById('objectiveTableHost');
    if (!host) return;
    host.innerHTML = '';
    if (!items.length) {
      host.append(el('div','objective-empty','No objectives saved yet. Create your first objective on the left.'));
      return;
    }
    const table = el('table','objective-table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['NAME','SOURCE','OBJECTIVE','FIELDS','FILTERS','OUTPUT','STATUS',''].forEach(title => headRow.append(el('th','',title)));
    thead.append(headRow); table.append(thead);
    const tbody = document.createElement('tbody');
    items.forEach(item => {
      const row = document.createElement('tr');
      const values = [
        item.name,
        (() => { try { return new URL(item.sourceUrl).hostname; } catch { return item.sourceUrl; } })(),
        short(item.objective,110),
        Array.isArray(item.fields) ? item.fields.join(', ') : '',
        Array.isArray(item.filters) ? item.filters.map(f => f.fieldIntent + ' ' + f.operator.replaceAll('_',' ') + (f.value ? ' ' + f.value : '')).join('; ') : '',
        Array.isArray(item.outputs) ? item.outputs.join(', ').toUpperCase() : ''
      ];
      values.forEach(value => row.append(el('td','',value)));
      const statusCell = document.createElement('td'); statusCell.append(el('span','objective-pill',item.status || 'READY')); row.append(statusCell);
      const actionCell = document.createElement('td');
      const remove = el('button','objective-button danger','Delete'); remove.type = 'button'; remove.addEventListener('click',() => void deleteObjective(item.objectiveId));
      actionCell.append(remove); row.append(actionCell); tbody.append(row);
    });
    table.append(tbody); host.append(table);
  }

  async function loadObjectives() {
    const host = document.getElementById('objectiveTableHost');
    if (!host) return;
    try {
      const response = await fetch('/api/objectives');
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Could not load objectives.');
      renderObjectives(Array.isArray(body.objectives) ? body.objectives : []);
    } catch (error) {
      host.innerHTML = '';
      host.append(el('div','objective-empty',error instanceof Error ? error.message : 'Could not load objectives.'));
    }
  }

  function buildSimpleView(name,title,copy) {
    const view = el('section','workspace-view workspace-simple'); view.id = 'workspace' + name;
    view.append(pageHead(title,copy));
    const card = el('div','workspace-card');
    card.append(el('h2','',title),el('p','hint',copy));
    if (name === 'Api') {
      [
        ['GET','/api/objectives'],['POST','/api/objectives'],['GET','/api/objectives/:id'],['PATCH','/api/objectives/:id'],['DELETE','/api/objectives/:id']
      ].forEach(([method,url]) => {
        const row = el('div','api-endpoint'); row.append(el('span','api-method',method),el('span','',url)); card.append(row);
      });
      card.append(el('div','workspace-note','The Objective Sheet API is live. Objective execution endpoints will be added when the Objective Planner is wired to the existing Agentic Loop discovery and scraping pipeline.'));
    } else if (name === 'Results') {
      card.append(el('div','workspace-note','This will become the unified results area for Objective runs and manual Discover runs. Existing scraping behavior is unchanged in this phase.'));
    } else if (name === 'History') {
      card.append(el('div','workspace-note','History will persist completed runs, objective revisions and execution summaries.'));
    } else {
      card.append(el('div','workspace-note','Settings will hold workspace-level defaults, output preferences and future agent controls.'));
    }
    view.append(card); return view;
  }

  function rebuildNav() {
    nav = document.querySelector('.exact-nav');
    if (!nav) return false;
    nav.innerHTML = '';
    nav.append(
      button('Objectives',() => showView('objectives')),
      button('Discover',() => showView('discover')),
      button('Results',() => showView('results')),
      button('Activity',() => {
        setActive('Activity');
        if (window.AgenticActivity?.open) window.AgenticActivity.open();
        else alert('Activity monitor is not available yet.');
      },false,'agenticActivityNav'),
      button('API',() => showView('api')),
      button('History',() => showView('history')),
      button('Settings',() => showView('settings'))
    );
    return true;
  }

  function mount() {
    const dashboard = document.getElementById('exactAgenticDashboard');
    main = document.querySelector('.exact-main');
    if (!dashboard || !main || !document.querySelector('.exact-nav')) {
      setTimeout(mount,80); return;
    }
    if (document.getElementById('workspaceObjectives')) return;

    nativeSections = [...main.children];
    views = {
      objectives: buildObjectivesView(),
      results: buildSimpleView('Results','Results','Review structured outputs from objective-based and manual discovery runs.'),
      api: buildSimpleView('Api','API','Use the Objective Sheet programmatically from another application or workflow.'),
      history: buildSimpleView('History','History','Review previous objectives and completed execution history.'),
      settings: buildSimpleView('Settings','Settings','Configure workspace behavior and future agent preferences.')
    };
    Object.values(views).forEach(view => { view.hidden = true; main.append(view); });
    rebuildNav();

    const brand = document.querySelector('.exact-brand');
    if (brand) { brand.style.cursor = 'pointer'; brand.title = 'Product home'; brand.addEventListener('click',() => { location.href = '/'; }); }

    const requested = location.hash.replace('#','').toLowerCase();
    showView(['discover','results','api','history','settings'].includes(requested) ? requested : 'objectives');
    window.addEventListener('hashchange',() => {
      const value = location.hash.replace('#','').toLowerCase();
      if (['objectives','discover','results','api','history','settings'].includes(value)) showView(value);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();`;

fs.writeFileSync(path.join(uiDir, 'home.html'), homeHtml, 'utf8');
fs.writeFileSync(path.join(uiDir, 'objective-api.js'), objectiveApiJs, 'utf8');
fs.writeFileSync(path.join(uiDir, 'workspace-shell.css'), workspaceCss, 'utf8');
fs.writeFileSync(path.join(uiDir, 'workspace-shell.js'), workspaceJs, 'utf8');

let index = fs.readFileSync(indexPath, 'utf8');
if (!index.includes('/workspace-shell.css')) {
  const cssAnchor = '<link\n        rel="stylesheet"\n        href="/workspace-controls.css"\n    >';
  const exactAnchor = '<link\n        rel="stylesheet"\n        href="/exact-ui.css"\n    >';
  const anchor = index.includes(cssAnchor) ? cssAnchor : exactAnchor;
  if (!index.includes(anchor)) throw new Error('Could not locate a stylesheet anchor in index.html.');
  index = index.replace(anchor, anchor + '\n\n    <link\n        rel="stylesheet"\n        href="/workspace-shell.css"\n    >');
}
if (!index.includes('/workspace-shell.js')) {
  const scriptAnchor = '<script src="/workspace-controls.js"></script>';
  const exactScriptAnchor = '<script src="/exact-ui.js"></script>';
  const anchor = index.includes(scriptAnchor) ? scriptAnchor : exactScriptAnchor;
  if (!index.includes(anchor)) throw new Error('Could not locate a script anchor in index.html.');
  index = index.replace(anchor, anchor + '\n    <script src="/workspace-shell.js"></script>');
}
fs.writeFileSync(indexPath, index, 'utf8');

function patchServer(filePath) {
  if (!fs.existsSync(filePath)) return false;
  let text = fs.readFileSync(filePath, 'utf8');

  if (!text.includes("./objective-api.js")) {
    const marker = "import {\n    loadEnvFile,";
    const compactMarker = "import { loadEnvFile";
    if (text.includes(marker)) {
      text = text.replace(marker, "import {\n    tryHandleObjectiveRequest,\n} from './objective-api.js';\n\n\n" + marker);
    } else if (text.includes(compactMarker)) {
      text = text.replace(compactMarker, "import { tryHandleObjectiveRequest } from './objective-api.js';\n" + compactMarker);
    } else {
      const firstImport = text.indexOf('import ');
      if (firstImport < 0) throw new Error('Could not locate imports in ' + filePath);
      text = text.slice(0,firstImport) + "import { tryHandleObjectiveRequest } from './objective-api.js';\n" + text.slice(firstImport);
    }
  }

  if (!text.includes('await tryHandleObjectiveRequest(')) {
    const marker = "                /**\n                 * -----------------------------------------\n                 * Interactive browser-session API";
    if (!text.includes(marker)) throw new Error('Could not locate browser-session route anchor in ' + filePath);
    const block = "                if (\n                    await tryHandleObjectiveRequest(\n                        request,\n                        response,\n                    )\n                ) {\n                    return;\n                }\n\n\n";
    text = text.replace(marker, block + marker);
  }

  const oldRoutePattern = /if \(\s*request\.method === 'GET'\s*&& \(\s*requestUrl\.pathname === '\/'\s*\|\| requestUrl\.pathname\s*=== '\/index\.html'\s*\)\s*\) \{\s*await serveStaticFile\(\s*response,\s*'index\.html',\s*'text\/html; charset=utf-8',\s*\);\s*return;\s*\}/m;
  if (oldRoutePattern.test(text)) {
    const routeBlock = `if (\n                    request.method === 'GET'\n                    && (\n                        requestUrl.pathname === '/'\n                        || requestUrl.pathname === '/index.html'\n                    )\n                ) {\n                    await serveStaticFile(\n                        response,\n                        'home.html',\n                        'text/html; charset=utf-8',\n                    );\n                    return;\n                }\n\n                if (\n                    request.method === 'GET'\n                    && (\n                        requestUrl.pathname === '/app'\n                        || requestUrl.pathname === '/app/'\n                        || requestUrl.pathname === '/app/index.html'\n                    )\n                ) {\n                    await serveStaticFile(\n                        response,\n                        'index.html',\n                        'text/html; charset=utf-8',\n                    );\n                    return;\n                }`;
    text = text.replace(oldRoutePattern, routeBlock);
  } else if (!text.includes("requestUrl.pathname === '/app'")) {
    throw new Error('Could not patch / and /app routes in ' + filePath);
  }

  const assets = [
    ['/activity-ui.css','activity-ui.css','text/css; charset=utf-8'],
    ['/activity-ui.js','activity-ui.js','text/javascript; charset=utf-8'],
    ['/workspace-shell.css','workspace-shell.css','text/css; charset=utf-8'],
    ['/workspace-shell.js','workspace-shell.js','text/javascript; charset=utf-8']
  ];
  for (const [route,filename,type] of assets) {
    if (text.includes("'" + route + "'")) continue;
    const marker = "                            [\n                                '/workspace-controls.css',";
    if (!text.includes(marker)) throw new Error('Could not locate dashboard asset map in ' + filePath);
    const entry = "                            [\n                                '" + route + "',\n                                {\n                                    filename: '" + filename + "',\n                                    contentType: '" + type + "',\n                                },\n                            ],\n";
    text = text.replace(marker, entry + marker);
  }

  fs.writeFileSync(filePath, text, 'utf8');
  return true;
}

const patched = [
  path.join(uiDir, 'server.js'),
  path.join(uiDir, 'server.ts')
].filter(patchServer);

if (patched.length === 0) throw new Error('Neither demo/structure-ui/server.js nor server.ts was found.');

console.log('');
console.log('[Agentic Loop Product Shell] Installed successfully.');
console.log('- / is now the product homepage');
console.log('- /app opens the working Agentic Loop workspace');
console.log('- Sidebar: Objectives, Discover, Results, Activity, API, History, Settings');
console.log('- Objective Sheet UI added');
console.log('- Objective CRUD API added at /api/objectives');
console.log('- Existing Discover engine remains unchanged');
console.log('- OpenRouter calls from this installer: 0');
console.log('');
