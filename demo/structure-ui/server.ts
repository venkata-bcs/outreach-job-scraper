import {
    createServer,
    type IncomingMessage,
    type ServerResponse,
} from 'node:http';

import {
    readFile,
} from 'node:fs/promises';

import {
    dirname,
    resolve,
} from 'node:path';

import {
    fileURLToPath,
} from 'node:url';

import {
    PlaywrightRenderer,
} from '../../src/browser/playwright-renderer.js';

import {
    BrowserRenderError,
} from '../../src/core/contracts/browser/browser-render-error.js';

import {
    BrowserSessionManager,
} from '../../src/browser-session/browser-session-manager.js';

import {
    BrowserSessionHandoffService,
} from '../../src/browser-session/browser-session-handoff-service.js';

import {
    tryHandleBrowserSessionRequest,
} from '../../src/browser-session/browser-session-route.js';

import {
    SiteStructureDiscoverer,
} from '../../src/structure-discovery/site-structure-discoverer.js';

import {
    PagePreviewService,
} from './page-preview-service.js';

import {
    tryHandleStructurePreviewRequest,
} from './structure-preview-route.js';

import {
    createScraperRuntime,
    type ScraperRuntime,
} from '../../src/runtime/create-scraper-runtime.js';

import {
    SelectedTargetScrapeService,
} from '../../src/structure-scraping/selected-target-scrape-service.js';

import {
    tryHandleStructureScrapeRequest,
    type StructureScrapeSubmissionPort,
} from '../../src/structure-scraping/structure-scrape-route.js';

import {
    TargetAnalysisService,
} from '../../src/structure-scraping/target-analysis-service.js';

import {
    tryHandleStructureAnalyzeRequest,
} from '../../src/structure-scraping/structure-analyze-route.js';

import {
    OpenAICompatibleFieldSemanticInterpreter,
} from '../../src/semantic-field/providers/openai-compatible-field-semantic-interpreter.js';


import {
    loadEnvFile,
} from 'node:process';

loadEnvFile(
    '.env.local',
);

const HOST =
    '127.0.0.1';


const PORT =
    4177;


const CURRENT_DIRECTORY =
    dirname(
        fileURLToPath(
            import.meta.url,
        ),
    );


/**
 * One shared preview service.
 *
 * It keeps one headless Chromium instance available
 * and maintains the small bounded screenshot cache.
 */
const pagePreviewService =
    new PagePreviewService();


/**
 * Shared user-visible browser-session owner.
 *
 * Headful is intentional:
 * CAPTCHA/login/security states require the user to act manually.
 *
 * No challenge is solved or submitted by Agentic Loop.
 */
const browserSessionManager =
    new BrowserSessionManager({
        headless:
            false,
    });


const browserSessionHandoffService =
    new BrowserSessionHandoffService(
        browserSessionManager,
    );

/**
 * Live target analysis used by the Scrape Plan.
 *
 * This is completely independent of the crawler.
 * Merely analyzing a node does not enqueue a job.
 */

const openRouterApiKey =
    process.env
        .OPENROUTER_API_KEY
        ?.trim();


if (
    openRouterApiKey === undefined
    || openRouterApiKey.length === 0
) {

    throw new Error(
        'OPENROUTER_API_KEY is required for semantic AI recommendations.',
    );
}


const semanticFieldInterpreter =
    new OpenAICompatibleFieldSemanticInterpreter({

        baseUrl:
            'https://openrouter.ai/api',

        model:
            process.env
                .OPENROUTER_MODEL
            ?? 'z-ai/glm-5.3-flash',

        apiKey:
            openRouterApiKey,

        /**
         * Never send more than five semantic
         * fields in one paid model request.
         */
        batchSize:
            5,

        /**
         * GLM-5.3 Flash requires reasoning.
         * Low was already validated successfully.
         */
        reasoningEffort:
            'low',

        /**
         * Reasoning tokens and visible structured output
         * share the completion budget on reasoning models.
         *
         * 512 was observed to truncate GLM-5.3-Flash after
         * reasoning consumed almost the entire budget,
         * producing invalid JSON. 1024 remains the provider
         * hard safety ceiling while leaving enough room for
         * the small strict JSON response.
         */
        maxTokensPerBatch:
            1024,

        /**
         * Timeout is per 5-field batch.
         */
        timeoutMs:
            60_000,

        onUsage:
    usage => {

        console.log(
            '\n[Semantic AI Usage]',
        );


        console.table([
            {
                model:
                    usage.model,

                fields:
                    usage.fieldCount,

                input:
                    usage.inputTokens,

                reasoning:
                    usage.reasoningTokens,

                output:
                    usage.outputTokens,

                total:
                    usage.totalTokens,
            },
        ]);
    },
    });

    const targetAnalysisService =
        new TargetAnalysisService(
            new PlaywrightRenderer(),
            {
                semanticInterpreter:
                    semanticFieldInterpreter,
            },
        );

/**
 * ------------------------------------------------
 * Scraper runtime integration
 * ------------------------------------------------
 *
 * The scraper runtime is created lazily.
 *
 * Structure discovery and static preview can
 * continue working without starting the scraper.
 *
 * The real scraper runtime is created only when
 * the first valid scrape submission occurs.
 */
let scraperRuntimePromise:
    Promise<ScraperRuntime> | null =
    null;


let scraperCrawlerRunPromise:
    Promise<void> | null =
    null;


let scraperCrawlerFailure:
    Error | null =
    null;


let shutdownRequested =
    false;


/**
 * Normalize unknown runtime failures.
 */
function normalizeRuntimeError(
    error:
        unknown,
): Error {

    return error instanceof Error
        ? error
        : new Error(
            String(
                error,
            ),
        );
}


/**
 * Create exactly one shared scraper runtime.
 */
function getScraperRuntime():
    Promise<ScraperRuntime> {

    if (
        scraperRuntimePromise === null
    ) {

        scraperRuntimePromise =
            createScraperRuntime();
    }


    return scraperRuntimePromise;
}


/**
 * Start the shared BasicCrawler exactly once.
 *
 * keepAlive=true allows the crawler to remain
 * available for jobs submitted later through
 * the Structure UI.
 */
function ensureScraperCrawlerStarted(
    runtime:
        ScraperRuntime,
): void {

    if (
        scraperCrawlerFailure !== null
    ) {

        throw new Error(
            'Scraper crawler is unavailable: '
            + scraperCrawlerFailure.message,
        );
    }


    if (
        scraperCrawlerRunPromise !== null
    ) {

        return;
    }


    console.log(
        '[Structure Scrape] Crawler started.',
    );


    const rawRunPromise =
        (
            async () => {

                try {

                    await runtime
                        .crawler
                        .run();

                } finally {

                    await runtime
                        .retryScheduler
                        .shutdown();
                }
            }
        )();


    /**
     * Keep a handled lifecycle promise so crawler
     * failures never become unhandled rejections.
     */
    scraperCrawlerRunPromise =
        rawRunPromise.then(

            () => {

                if (
                    !shutdownRequested
                ) {

                    scraperCrawlerFailure =
                        new Error(
                            'Scraper crawler stopped unexpectedly.',
                        );


                    console.error(
                        '[Structure Scrape] '
                        + scraperCrawlerFailure.message,
                    );
                }
            },

            error => {

                const normalizedError =
                    normalizeRuntimeError(
                        error,
                    );


                scraperCrawlerFailure =
                    normalizedError;


                if (
                    !shutdownRequested
                ) {

                    console.error(
                        '[Structure Scrape] Crawler failed:',
                        normalizedError,
                    );
                }
            },
        );
}


/**
 * Lazy HTTP submission port.
 *
 * Merely visiting the Structure UI or previewing
 * pages does NOT initialize the scraper.
 *
 * Runtime initialization occurs only when the
 * scrape route calls submit().
 */
const structureScrapeSubmissionPort:
    StructureScrapeSubmissionPort = {

        async submit(
            input,
        ) {

            const runtime =
                await getScraperRuntime();


            ensureScraperCrawlerStarted(
                runtime,
            );


            const service =
                new SelectedTargetScrapeService(
                    runtime.requestManager,
                );


            return service.submit(
                input,
            );
        },
    };


type DiscoveryRequest = {

    url?:
        unknown;
};


function sendJson(
    response:
        ServerResponse,

    statusCode:
        number,

    body:
        unknown,
): void {

    response.writeHead(
        statusCode,
        {
            'content-type':
                'application/json; charset=utf-8',

            'cache-control':
                'no-store',
        },
    );


    response.end(
        JSON.stringify(
            body,
        ),
    );
}


async function readJsonBody(
    request:
        IncomingMessage,
): Promise<unknown> {

    const chunks:
        Buffer[] = [];


    let totalBytes =
        0;


    const MAX_BODY_BYTES =
        16 * 1024;


    for await (
        const chunk
        of request
    ) {

        const buffer =
            Buffer.isBuffer(
                chunk,
            )
                ? chunk
                : Buffer.from(
                    chunk,
                );


        totalBytes +=
            buffer.length;


        if (
            totalBytes
            > MAX_BODY_BYTES
        ) {

            throw new Error(
                'Request body is too large.',
            );
        }


        chunks.push(
            buffer,
        );
    }


    const text =
        Buffer.concat(
            chunks,
        )
            .toString(
                'utf8',
            );


    if (
        text.trim()
            .length === 0
    ) {

        return {};
    }


    return JSON.parse(
        text,
    );
}


function normalizeWebsiteUrl(
    value:
        unknown,
): string {

    if (
        typeof value
        !== 'string'
    ) {

        throw new Error(
            'Website URL is required.',
        );
    }


    const trimmed =
        value.trim();


    if (
        trimmed.length === 0
    ) {

        throw new Error(
            'Website URL is required.',
        );
    }


    /**
     * Convenience only:
     *
     * example.com
     *
     * becomes
     *
     * https://example.com
     *
     * This is generic and contains no
     * website/domain-specific behavior.
     */
    const candidate =
        /^[a-z][a-z\d+.-]*:\/\//iu
            .test(
                trimmed,
            )
            ? trimmed
            : `https://${trimmed}`;


    let parsed:
        URL;


    try {

        parsed =
            new URL(
                candidate,
            );

    } catch {

        throw new Error(
            'Enter a valid website URL.',
        );
    }


    if (
        parsed.protocol !== 'http:'
        && parsed.protocol !== 'https:'
    ) {

        throw new Error(
            'Only HTTP(S) website URLs are supported.',
        );
    }


    return parsed.href;
}


async function serveStaticFile(
    response:
        ServerResponse,

    filename:
        string,

    contentType:
        string,
): Promise<void> {

    const path =
        resolve(
            CURRENT_DIRECTORY,
            filename,
        );


    const body =
        await readFile(
            path,
        );


    response.writeHead(
        200,
        {
            'content-type':
                contentType,

            'cache-control':
                'no-store',
        },
    );


    response.end(
        body,
    );
}


async function handleDiscovery(
    request:
        IncomingMessage,

    response:
        ServerResponse,
): Promise<void> {

    try {

        const rawBody =
            await readJsonBody(
                request,
            );


        const body =
            rawBody as DiscoveryRequest;


        const url =
            normalizeWebsiteUrl(
                body.url,
            );


        /**
         * Real Agentic Loop implementation.
         *
         * No mock HTML.
         * No static tree.
         * No site-specific rules.
         */
        const renderer =
            new PlaywrightRenderer();


        const discoverer =
            new SiteStructureDiscoverer(
                renderer,
                {
                    maxDepth:
                        4,

                    maxPages:
                        50,

                    maxNodes:
                        200,

                    minConfidence:
                        0.45,
                },
            );


        const tree =
            await discoverer.discover(
                url,
            );


        sendJson(
            response,
            200,
            tree,
        );

    } catch (
        error
    ) {

        if (
            error instanceof BrowserRenderError
            && error.code
                === 'PAGE_STATE_BLOCKED'
            && (
                error.pageState
                    === 'CAPTCHA'
                || error.pageState
                    === 'LOGIN_REQUIRED'
                || error.pageState
                    === 'SECURITY_CHALLENGE'
            )
        ) {

            const action =
                error.pageState
                    === 'CAPTCHA'
                    ? 'CAPTCHA'
                    : error.pageState
                        === 'LOGIN_REQUIRED'
                        ? 'LOGIN'
                        : 'MANUAL_INTERVENTION';


            sendJson(
                response,
                409,
                {
                    error:
                        'Manual browser action is required before structure discovery can continue.',

                    code:
                        'USER_ACTION_REQUIRED',

                    decision:
                        'USER_ACTION_REQUIRED',

                    pageState:
                        error.pageState,

                    action,
                },
            );


            return;
        }


        const message =
            error instanceof Error
                ? error.message
                : 'Structure discovery failed.';


        sendJson(
            response,
            400,
            {
                error:
                    message,
            },
        );
    }
}


const server =
    createServer(
        async (
            request,
            response,
        ) => {

            try {

                const requestUrl =
                    new URL(
                        request.url
                        ?? '/',

                        `http://${HOST}:${PORT}`,
                    );


                /**
                 * -----------------------------------------
                 * Interactive browser-session API
                 * -----------------------------------------
                 *
                 * Handles:
                 *
                 * POST   /api/browser-session/start
                 * GET    /api/browser-session/:id/status
                 * POST   /api/browser-session/:id/resume
                 * DELETE /api/browser-session/:id
                 */
                if (
                    await tryHandleBrowserSessionRequest(
                        request,
                        response,
                        browserSessionHandoffService,
                    )
                ) {

                    return;
                }


                /**
                 * -----------------------------------------
                 * Structure discovery API
                 * -----------------------------------------
                 */
                if (
                    request.method === 'POST'
                    && requestUrl.pathname
                        === '/api/structure/discover'
                ) {

                    await handleDiscovery(
                        request,
                        response,
                    );


                    return;
                }

                /**
                 * -----------------------------------------
                 * Structure target analysis API
                 * -----------------------------------------
                 *
                 * Handles:
                 *
                 * POST /api/structure/analyze-target
                 *
                 * Used by the live Scrape Plan preview.
                 *
                 * This performs deterministic discovery only.
                 * It does NOT enqueue the target.
                 */
                if (
                    await tryHandleStructureAnalyzeRequest(
                        request,
                        response,
                        targetAnalysisService,
                    )
                ) {

                    return;
                }
                
                /**
                 `* -----------------------------------------
                * Selected-target scraper API
                * -----------------------------------------
                *
                * Handles:
                *
                * POST /api/structure/scrape-selected
                *
                * This connects Structure Discovery selections
                * to the existing Agentic Loop scraper runtime.
                */
                if (
                    await tryHandleStructureScrapeRequest(
                        request,
                        response,
                        structureScrapeSubmissionPort,
                    )
                ) {

                    return;
                }

                /**
                 * -----------------------------------------
                 * Static page-preview API
                 * -----------------------------------------
                 *
                 * Handles:
                 *
                 * POST /api/structure/preview
                 *
                 * This is completely separate from:
                 *
                 * POST /api/structure/discover
                 */
                if (
                    await tryHandleStructurePreviewRequest(
                        request,
                        response,
                        pagePreviewService,
                    )
                ) {

                    return;
                }


                /**
                 * -----------------------------------------
                 * Frontend static files
                 * -----------------------------------------
                 */
                if (
                    request.method === 'GET'
                    && (
                        requestUrl.pathname === '/'
                        || requestUrl.pathname
                            === '/index.html'
                    )
                ) {

                    await serveStaticFile(
                        response,
                        'index.html',
                        'text/html; charset=utf-8',
                    );


                    return;
                }


                if (
                    request.method === 'GET'
                    && requestUrl.pathname
                        === '/styles.css'
                ) {

                    await serveStaticFile(
                        response,
                        'styles.css',
                        'text/css; charset=utf-8',
                    );


                    return;
                }


                if (
                    request.method === 'GET'
                    && requestUrl.pathname
                        === '/app.js'
                ) {

                    await serveStaticFile(
                        response,
                        'app.js',
                        'text/javascript; charset=utf-8',
                    );


                    return;
                }


                const dashboardAsset =
                    request.method === 'GET'
                        ? new Map<
                            string,
                            {
                                filename: string;
                                contentType: string;
                            }
                        >([
                            [
                                '/exact-ui.css',
                                {
                                    filename: 'exact-ui.css',
                                    contentType: 'text/css; charset=utf-8',
                                },
                            ],
                            [
                                '/exact-ui.js',
                                {
                                    filename: 'exact-ui.js',
                                    contentType: 'text/javascript; charset=utf-8',
                                },
                            ],
                            [
                                '/workspace-controls.css',
                                {
                                    filename: 'workspace-controls.css',
                                    contentType: 'text/css; charset=utf-8',
                                },
                            ],
                            [
                                '/workspace-controls.js',
                                {
                                    filename: 'workspace-controls.js',
                                    contentType: 'text/javascript; charset=utf-8',
                                },
                            ],
                        ])
                            .get(
                                requestUrl.pathname,
                            )
                        : undefined;


                if (
                    dashboardAsset !== undefined
                ) {

                    await serveStaticFile(
                        response,
                        dashboardAsset.filename,
                        dashboardAsset.contentType,
                    );


                    return;
                }


                sendJson(
                    response,
                    404,
                    {
                        error:
                            'Not found.',
                    },
                );

            } catch (
                error
            ) {

                sendJson(
                    response,
                    500,
                    {
                        error:
                            error instanceof Error
                                ? error.message
                                : 'Unexpected server error.',
                    },
                );
            }
        },
    );


server.listen(
    PORT,
    HOST,
    () => {

        console.log(
            `Structure Discovery UI: http://${HOST}:${PORT}`,
        );
    },
);


/**
 * Close the shared preview Chromium process when
 * the local demo server is stopped.
 */
async function shutdown():
    Promise<void> {

    if (
        shutdownRequested
    ) {

        return;
    }


    shutdownRequested =
        true;


    console.log(
        'Closing Structure Discovery UI...',
    );


    try {

        /**
         * Close any user-visible challenge/login sessions.
         */
        await browserSessionHandoffService
            .closeAll();


        /**
         * Close screenshot-preview Chromium.
         */
        await pagePreviewService
            .close();


        /**
         * The scraper is lazy, so there may be
         * nothing to stop.
         */
        if (
            scraperRuntimePromise
            !== null
        ) {

            const runtime =
                await scraperRuntimePromise;


            /**
             * Only stop Crawlee when it was actually
             * started and has not already failed.
             */
            if (
                scraperCrawlerRunPromise
                    !== null
                && scraperCrawlerFailure
                    === null
            ) {

                console.log(
                    '[Structure Scrape] Stopping crawler...',
                );


                await runtime
                    .crawler
                    .stop();
            }


            /**
             * Wait for crawler cleanup, including
             * retryScheduler.shutdown().
             */
            if (
                scraperCrawlerRunPromise
                !== null
            ) {

                await scraperCrawlerRunPromise;

            } else {

                /**
                 * Runtime initialized but crawler never
                 * started.
                 */
                await runtime
                    .retryScheduler
                    .shutdown();
            }
        }

    } catch (
        error
    ) {

        console.error(
            'Structure UI shutdown error:',
            normalizeRuntimeError(
                error,
            ),
        );

    } finally {

        server.close(
            () => {

                process.exit(
                    0,
                );
            },
        );
    }
}


process.once(
    'SIGINT',
    () => {

        void shutdown();
    },
);


process.once(
    'SIGTERM',
    () => {

        void shutdown();
    },
);
