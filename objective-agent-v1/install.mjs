import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = path.dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const uiDir = path.join(root, 'demo', 'structure-ui');

const required = [
  path.join(uiDir, 'workspace-shell.js'),
  path.join(uiDir, 'workspace-shell.css'),
  path.join(uiDir, 'objective-api.js'),
];

for (const file of required) {
  if (!fs.existsSync(file)) {
    throw new Error(
      'Required product-shell file is missing: ' + file + '\nRun the previous product-shell installer first.',
    );
  }
}

function backup(filePath) {
  const target = filePath + '.before-objective-agent-v1';
  if (fs.existsSync(filePath) && !fs.existsSync(target)) {
    fs.copyFileSync(filePath, target);
  }
}

for (const name of ['objective-runner.js','objective-api.js','workspace-shell.js','workspace-shell.css']) {
  const source = path.join(packageDir, name);
  const target = path.join(uiDir, name);
  if (!fs.existsSync(source)) throw new Error('Package file missing: ' + source);
  backup(target);
  fs.copyFileSync(source, target);
}

function patchServer(filePath) {
  if (!fs.existsSync(filePath)) return false;
  backup(filePath);
  let text = fs.readFileSync(filePath, 'utf8');

  const objectiveImport = /import\s*\{([^}]*)\}\s*from '\.\/objective-api\.js';/m;
  if (objectiveImport.test(text)) {
    text = text.replace(
      objectiveImport,
      "import {\n    configureObjectiveRuntime,\n    tryHandleObjectiveRequest,\n} from './objective-api.js';",
    );
  } else if (!text.includes("from './objective-api.js';")) {
    const marker = "import {\n    loadEnvFile,";
    if (!text.includes(marker)) throw new Error('Could not locate objective-api import anchor in ' + filePath);
    text = text.replace(
      marker,
      "import {\n    configureObjectiveRuntime,\n    tryHandleObjectiveRequest,\n} from './objective-api.js';\n\n\n" + marker,
    );
  }

  if (!text.includes("from './objective-runner.js';")) {
    const anchor = "} from './objective-api.js';";
    const index = text.indexOf(anchor);
    if (index < 0) throw new Error('Could not locate objective-api import in ' + filePath);
    const point = index + anchor.length;
    text = text.slice(0, point)
      + "\n\n\nimport {\n    ObjectiveRunner,\n} from './objective-runner.js';"
      + text.slice(point);
  }

  if (!text.includes('configureObjectiveRuntime({')) {
    const marker = 'Scraper runtime integration';
    const markerIndex = text.indexOf(marker);
    if (markerIndex < 0) throw new Error('Could not locate scraper runtime marker in ' + filePath);
    const insertAt = text.lastIndexOf('/**', markerIndex);
    if (insertAt < 0) throw new Error('Could not locate runtime insertion point in ' + filePath);

    const block = `/**
 * ------------------------------------------------
 * Deterministic Objective Runtime
 * ------------------------------------------------
 *
 * Run Objective deliberately uses a separate TargetAnalysisService
 * without a semantic interpreter, so objective execution does not
 * call OpenRouter. It checks the supplied URL first, then performs
 * bounded relevance discovery only when the direct page is weak.
 */
const objectiveTargetAnalysisService =
    new TargetAnalysisService(
        new PlaywrightRenderer({
            sessionManager:
                browserSessionManager,
        }),
        {
            browserSessionManager:
                browserSessionManager,
        },
    );


const objectiveRunner =
    new ObjectiveRunner({
        analysisService:
            objectiveTargetAnalysisService,
    });


configureObjectiveRuntime({
    runObjective:
        objective =>
            objectiveRunner.run(
                objective,
            ),
});


`;

    text = text.slice(0, insertAt) + block + text.slice(insertAt);
  }

  fs.writeFileSync(filePath, text, 'utf8');
  return true;
}

const servers = [
  path.join(uiDir, 'server.js'),
  path.join(uiDir, 'server.ts'),
].filter(patchServer);

if (!servers.length) {
  throw new Error('Neither demo/structure-ui/server.js nor server.ts was found.');
}

console.log('');
console.log('[Objective Agent V1] Installed successfully.');
console.log('- Discover-only top header/flow is hidden outside Discover');
console.log('- Required fields now use removable chips');
console.log('- Universal filters now support Auto/Text/Number/Date/Boolean');
console.log('- Objective Sheet actions: Run, Edit, Duplicate, API, Delete');
console.log('- Results page stores and shows actual objective-run rows');
console.log('- API: run, status, results, objective-runs');
console.log('- Direct source analysis happens before child discovery');
console.log('- Child discovery is bounded: max 10 pages / 80 nodes');
console.log('- Objective Run V1 uses deterministic analysis only');
console.log('- OpenRouter calls from Objective Run V1: 0');
console.log('');
console.log('Backups created with suffix: .before-objective-agent-v1');
console.log('');
