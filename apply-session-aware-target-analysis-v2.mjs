import fs from 'node:fs';
import path from 'node:path';

const repo = process.cwd();

function read(rel) {
    const p = path.join(repo, rel);
    if (!fs.existsSync(p)) {
        throw new Error(`Missing ${rel}. Run from the scraper repository root.`);
    }

    /*
     * Normalize Windows CRLF to LF before matching patch anchors.
     *
     * The repository is being edited on Windows and the previous patcher
     * compared LF-only template strings against CRLF file contents, which
     * made an otherwise-correct anchor appear missing.
     */
    return fs.readFileSync(p, 'utf8')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n');
}

function write(rel, content) {
    fs.writeFileSync(
        path.join(repo, rel),
        content.replace(/\r\n/g, '\n').replace(/\r/g, '\n'),
        'utf8',
    );
}

function replaceOnce(source, before, after, label) {
    const count = source.split(before).length - 1;
    if (count !== 1) {
        throw new Error(`${label}: expected exactly one anchor, found ${count}. No safe patch.`);
    }
    return source.replace(before, after);
}

function ensureNotApplied(source, marker, label) {
    if (source.includes(marker)) {
        throw new Error(`${label}: patch already appears to be applied.`);
    }
}

/* -------------------------------------------------------------------------- */
/* 1) TargetAnalysisService: accept + reuse an existing BrowserSession         */
/* -------------------------------------------------------------------------- */

const serviceRel = 'src/structure-scraping/target-analysis-service.ts';
let service = read(serviceRel);

ensureNotApplied(
    service,
    'browserSessionId?:',
    'TargetAnalysisService',
);

service = replaceOnce(
    service,
`import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';
`,
`import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    BrowserSessionManager,
} from '../browser-session/browser-session-manager.js';
`,
    'TargetAnalysisService import',
);

service = replaceOnce(
    service,
`    url:
        string;

    /**
     * Developer-only diagnostics switch.
`,
`    url:
        string;

    /**
     * Optional retained interactive browser session.
     *
     * When present, target analysis MUST reuse that exact BrowserContext.
     * The service never creates a second interactive session.
     */
    browserSessionId?:
        string;

    /**
     * Developer-only diagnostics switch.
`,
    'TargetAnalysisInput browser session',
);

service = replaceOnce(
    service,
`    semanticInterpreter?:
        FieldSemanticInterpreter;
};
`,
`    semanticInterpreter?:
        FieldSemanticInterpreter;

    /**
     * Optional session owner used only to determine whether the retained page
     * is already on the requested URL. The renderer remains responsible for
     * rendering; BrowserSessionManager remains responsible for lifecycle.
     */
    browserSessionManager?:
        BrowserSessionManager;
};
`,
    'TargetAnalysisOptions browser session manager',
);

service = replaceOnce(
    service,
`    private readonly semanticInterpreter?:
        FieldSemanticInterpreter;


    constructor(
`,
`    private readonly semanticInterpreter?:
        FieldSemanticInterpreter;


    private readonly browserSessionManager?:
        BrowserSessionManager;


    constructor(
`,
    'TargetAnalysisService manager property',
);

service = replaceOnce(
    service,
`        this.semanticInterpreter =
            options.semanticInterpreter;


        if (
`,
`        this.semanticInterpreter =
            options.semanticInterpreter;


        this.browserSessionManager =
            options.browserSessionManager;


        if (
`,
    'TargetAnalysisService manager assignment',
);

const oldRender = `        const rendered =
            await this.renderer
                .render(
                    input.url,
                    {
                        settleTimeMs:
                            this.settleTimeMs,

                        requireNormalContent:
                            true,
                    },
                );
`;

const newRender = `        const browserSession =
            await this.resolveBrowserSession(
                input,
            );


        const rendered =
            await this.renderer
                .render(
                    input.url,
                    {
                        settleTimeMs:
                            this.settleTimeMs,

                        requireNormalContent:
                            true,

                        ...(
                            browserSession === undefined
                                ? {}
                                : {
                                    browserSession,
                                }
                        ),
                    },
                );
`;

service = replaceOnce(
    service,
    oldRender,
    newRender,
    'TargetAnalysisService render call',
);

/* Insert helper before analyzeRecordCollections so the patch is isolated. */
const helperAnchor = `    private analyzeRecordCollections(
`;

const helper = `    private async resolveBrowserSession(
        input:
            TargetAnalysisInput,
    ): Promise<
        | {
            sessionId:
                string;

            navigation:
                'CURRENT_PAGE'
                | 'NAVIGATE';
        }
        | undefined
    > {

        const sessionId =
            input.browserSessionId
                ?.trim();


        if (
            sessionId === undefined
            || sessionId.length === 0
        ) {

            return undefined;
        }


        if (
            this.browserSessionManager
            === undefined
        ) {

            throw new Error(
                'Target analysis received a browser session but no BrowserSessionManager is configured.',
            );
        }


        const resources =
            await this.browserSessionManager
                .acquire(
                    sessionId,
                );


        const currentUrl =
            resources.page.url();


        return {
            sessionId,

            /**
             * If the exact selected page is already open, inspect it without
             * refreshing. Otherwise navigate INSIDE the same BrowserContext.
             */
            navigation:
                this.urlsEquivalent(
                    currentUrl,
                    input.url,
                )
                    ? 'CURRENT_PAGE'
                    : 'NAVIGATE',
        };
    }


    private urlsEquivalent(
        left:
            string,

        right:
            string,
    ): boolean {

        try {

            const a =
                new URL(
                    left,
                );

            const b =
                new URL(
                    right,
                );


            a.hash =
                '';

            b.hash =
                '';


            return (
                a.href
                === b.href
            );

        } catch {

            return (
                left
                === right
            );
        }
    }


`;

if (!service.includes(helperAnchor)) {
    throw new Error('TargetAnalysisService helper anchor not found.');
}
service = service.replace(helperAnchor, helper + helperAnchor);
write(serviceRel, service);

/* -------------------------------------------------------------------------- */
/* 2) Analyze route: accept top-level sessionId                               */
/* -------------------------------------------------------------------------- */

const routeRel = 'src/structure-scraping/structure-analyze-route.ts';
let route = read(routeRel);

ensureNotApplied(
    route,
    'browserSessionId:',
    'Structure analyze route',
);

const routeReturnAnchor = `        url:
            requireHttpUrl(
                target.url,
            ),

        ...(rawBody.debug === true
`;

const routeReturnReplacement = `        url:
            requireHttpUrl(
                target.url,
            ),

        ...(
            rawBody.sessionId === undefined
                ? {}
                : {
                    browserSessionId:
                        requireString(
                            rawBody.sessionId,
                            'sessionId must be a non-empty string when provided.',
                        ),
                }
        ),

        ...(rawBody.debug === true
`;

route = replaceOnce(
    route,
    routeReturnAnchor,
    routeReturnReplacement,
    'Structure analyze route sessionId parse',
);
write(routeRel, route);

/* -------------------------------------------------------------------------- */
/* 3) Demo server: renderer + target analysis share BrowserSessionManager      */
/* -------------------------------------------------------------------------- */

const serverRel = 'demo/structure-ui/server.ts';
let server = read(serverRel);

if (!server.includes('const targetAnalysisService')) {
    throw new Error('Demo server targetAnalysisService anchor not found.');
}

/* Only patch the PlaywrightRenderer directly inside TargetAnalysisService. */
const targetServiceRegex =
    /(const\s+targetAnalysisService\s*=\s*new\s+TargetAnalysisService\(\s*)new PlaywrightRenderer\(\)(\s*,\s*\{)/m;

if (!targetServiceRegex.test(server)) {
    /* Allow formatting with whitespace/newlines between "new" and class name. */
    const flexible =
        /(const\s+targetAnalysisService\s*=\s*new\s+TargetAnalysisService\(\s*)new\s+PlaywrightRenderer\(\s*\)(\s*,\s*\{)/m;

    if (!flexible.test(server)) {
        throw new Error(
            'Demo server: could not safely locate TargetAnalysisService(new PlaywrightRenderer()).',
        );
    }

    server = server.replace(
        flexible,
        `$1new PlaywrightRenderer({\n                sessionManager:\n                    browserSessionManager,\n            })$2`,
    );
} else {
    server = server.replace(
        targetServiceRegex,
        `$1new PlaywrightRenderer({\n                sessionManager:\n                    browserSessionManager,\n            })$2`,
    );
}

/* Add manager to the TargetAnalysisService options object right after semantic interpreter. */
const semanticOption = `                semanticInterpreter:
                    semanticFieldInterpreter,
`;

if (!server.includes(semanticOption)) {
    throw new Error('Demo server semanticInterpreter option anchor not found.');
}

server = server.replace(
    semanticOption,
`${semanticOption}
                browserSessionManager:
                    browserSessionManager,
`,
);

write(serverRel, server);

/* -------------------------------------------------------------------------- */
/* 4) Frontend: preserve session through analyze-target + session-aware cache  */
/* -------------------------------------------------------------------------- */

const appRel = 'demo/structure-ui/app.js';
let app = read(appRel);

ensureNotApplied(
    app,
    'function getActiveAnalysisBrowserSessionId',
    'Structure UI target analysis session',
);

/* Add helpers immediately before readTargetAnalysisError. */
const appHelperAnchor = `async function readTargetAnalysisError(
`;

const appHelpers = `function getActiveAnalysisBrowserSessionId() {

    const sessionId =
        activeBrowserHandoff
            ?.sessionId;


    const decision =
        activeBrowserHandoff
            ?.evaluation
            ?.decision;


    return (
        decision === 'ALLOW'
        && typeof sessionId === 'string'
        && sessionId.length > 0
    )
        ? sessionId
        : undefined;
}


function getTargetAnalysisCacheKey(
    url,
) {

    return (
        \`\${getActiveAnalysisBrowserSessionId() ?? 'NO_SESSION'}::\${url}\`
    );
}


`;

if (!app.includes(appHelperAnchor)) {
    throw new Error('Structure UI analyze helper anchor not found.');
}
app = app.replace(appHelperAnchor, appHelpers + appHelperAnchor);

/* Make all analyze-node cache operations session-sensitive. */
app = app.replace(
    /targetAnalysisCache\.get\(\s*node\.url,\s*\)/g,
    `targetAnalysisCache.get(
            getTargetAnalysisCacheKey(
                node.url,
            ),
        )`,
);

app = app.replace(
    /targetAnalysisCache\.set\(\s*node\.url,\s*result,\s*\)/g,
    `targetAnalysisCache.set(
            getTargetAnalysisCacheKey(
                node.url,
            ),
            result,
        )`,
);

/* Add sessionId to analyze-target body before debug. */
const analyzeBodyAnchor = `                            },

                            ...(developerDiagnosticsEnabled
`;

const analyzeBodyReplacement = `                            },

                            ...(
                                getActiveAnalysisBrowserSessionId() === undefined
                                    ? {}
                                    : {
                                        sessionId:
                                            getActiveAnalysisBrowserSessionId(),
                                    }
                            ),

                            ...(developerDiagnosticsEnabled
`;

app = replaceOnce(
    app,
    analyzeBodyAnchor,
    analyzeBodyReplacement,
    'Structure UI analyze request sessionId',
);

write(appRel, app);

/* -------------------------------------------------------------------------- */
/* 5) Tests                                                                    */
/* -------------------------------------------------------------------------- */

const routeTestRel =
    'src/structure-scraping/structure-analyze-route.browser-session.test.ts';

const routeTest = `import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    parseStructureAnalyzeRequest,
} from './structure-analyze-route.js';


describe(
    'structure analyze route browser session',
    () => {

        it(
            'preserves an optional browser session id',
            () => {

                const result =
                    parseStructureAnalyzeRequest({
                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Example',

                            url:
                                'https://example.test/',
                        },

                        sessionId:
                            'session-123',
                    });


                expect(
                    result.browserSessionId,
                ).toBe(
                    'session-123',
                );
            },
        );


        it(
            'keeps historical requests sessionless',
            () => {

                const result =
                    parseStructureAnalyzeRequest({
                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Example',

                            url:
                                'https://example.test/',
                        },
                    });


                expect(
                    result.browserSessionId,
                ).toBeUndefined();
            },
        );
    },
);
`;

write(routeTestRel, routeTest);

const serviceTestRel =
    'src/structure-scraping/target-analysis-service.browser-session.test.ts';

const serviceTest = `import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    BrowserRenderer,
    RenderOptions,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';

import type {
    BrowserSessionManager,
} from '../browser-session/browser-session-manager.js';

import {
    TargetAnalysisService,
} from './target-analysis-service.js';


function rendered(
    url:
        string,
): RenderedPage {

    return {
        finalUrl:
            url,

        html:
            \`
            <html>
                <body>
                    <main>
                        <article>
                            <h1>Example page</h1>
                            <p>Useful visible content.</p>
                        </article>
                    </main>
                </body>
            </html>
            \`,

        networkResponses:
            [],

        networkCapture: {
            capturedResponseCount:
                0,

            retainedResponseCount:
                0,

            droppedResponseCount:
                0,

            totalCapturedBodyBytes:
                0,
        },

        pageState: {
            initial: {
                state:
                    'NORMAL_CONTENT',

                confidence:
                    0.9,

                safeActions:
                    [],

                metrics: {
                    meaningfulTextLength:
                        30,

                    majorRegionCount:
                        1,

                    structuralDiversity:
                        4,

                    repeatedCollectionCount:
                        0,

                    actionableControlCount:
                        0,
                },
            },

            final: {
                state:
                    'NORMAL_CONTENT',

                confidence:
                    0.9,

                safeActions:
                    [],

                metrics: {
                    meaningfulTextLength:
                        30,

                    majorRegionCount:
                        1,

                    structuralDiversity:
                        4,

                    repeatedCollectionCount:
                        0,

                    actionableControlCount:
                        0,
                },
            },

            continuationAttempts:
                [],
        },
    };
}


describe(
    'TargetAnalysisService browser-session reuse',
    () => {

        it(
            'uses CURRENT_PAGE when retained browser is already on the target URL',
            async () => {

                let captured:
                    RenderOptions
                    | undefined;


                const renderer:
                    BrowserRenderer = {

                    async render(
                        url,
                        options,
                    ) {

                        captured =
                            options;


                        return rendered(
                            url,
                        );
                    },
                };


                const manager = {
                    async acquire() {

                        return {
                            page: {
                                url: () =>
                                    'https://example.test/current',
                            },
                        };
                    },
                } as unknown as BrowserSessionManager;


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            browserSessionManager:
                                manager,
                        },
                    );


                await service.analyze({
                    nodeId:
                        'node-1',

                    label:
                        'Current',

                    url:
                        'https://example.test/current',

                    browserSessionId:
                        'session-1',
                });


                expect(
                    captured?.browserSession,
                ).toEqual({
                    sessionId:
                        'session-1',

                    navigation:
                        'CURRENT_PAGE',
                });
            },
        );


        it(
            'navigates inside the same BrowserContext when a different target URL is selected',
            async () => {

                let captured:
                    RenderOptions
                    | undefined;


                const renderer:
                    BrowserRenderer = {

                    async render(
                        url,
                        options,
                    ) {

                        captured =
                            options;


                        return rendered(
                            url,
                        );
                    },
                };


                const manager = {
                    async acquire() {

                        return {
                            page: {
                                url: () =>
                                    'https://example.test/current',
                            },
                        };
                    },
                } as unknown as BrowserSessionManager;


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            browserSessionManager:
                                manager,
                        },
                    );


                await service.analyze({
                    nodeId:
                        'node-2',

                    label:
                        'Different',

                    url:
                        'https://example.test/next',

                    browserSessionId:
                        'session-1',
                });


                expect(
                    captured?.browserSession,
                ).toEqual({
                    sessionId:
                        'session-1',

                    navigation:
                        'NAVIGATE',
                });
            },
        );


        it(
            'preserves historical temporary-browser behavior without a session id',
            async () => {

                let captured:
                    RenderOptions
                    | undefined;


                const renderer:
                    BrowserRenderer = {

                    async render(
                        url,
                        options,
                    ) {

                        captured =
                            options;


                        return rendered(
                            url,
                        );
                    },
                };


                const service =
                    new TargetAnalysisService(
                        renderer,
                    );


                await service.analyze({
                    nodeId:
                        'node-3',

                    label:
                        'Historical',

                    url:
                        'https://example.test/',
                });


                expect(
                    captured?.browserSession,
                ).toBeUndefined();
            },
        );
    },
);
`;

write(serviceTestRel, serviceTest);

console.log('[Session-aware analysis] Patched TargetAnalysisService.');
console.log('[Session-aware analysis] Patched analyze-target route.');
console.log('[Session-aware analysis] Patched demo server shared session renderer.');
console.log('[Session-aware analysis] Patched Structure UI request + cache.');
console.log('[Session-aware analysis] Added 5 focused tests.');
console.log('[Session-aware analysis] Done.');
