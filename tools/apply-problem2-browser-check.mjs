import {
    readFile,
    writeFile,
} from 'node:fs/promises';

import {
    resolve,
} from 'node:path';


const ROOT =
    process.cwd();


async function readText(
    relativePath,
) {

    const path =
        resolve(
            ROOT,
            relativePath,
        );


    const text =
        await readFile(
            path,
            'utf8',
        );


    const eol =
        text.includes(
            '\r\n',
        )
            ? '\r\n'
            : '\n';


    return {
        path,
        text,
        eol,
    };
}


function withEol(
    value,
    eol,
) {

    return value.replace(
        /\r?\n/gu,
        eol,
    );
}


function replaceOnce(
    source,
    oldValue,
    newValue,
    label,
    eol,
) {

    const oldText =
        withEol(
            oldValue,
            eol,
        );

    const newText =
        withEol(
            newValue,
            eol,
        );


    const first =
        source.indexOf(
            oldText,
        );


    if (
        first
        < 0
    ) {

        throw new Error(
            `Patch anchor not found: ${label}`,
        );
    }


    const second =
        source.indexOf(
            oldText,
            first
            + oldText.length,
        );


    if (
        second
        >= 0
    ) {

        throw new Error(
            `Patch anchor is not unique: ${label}`,
        );
    }


    return (
        source.slice(
            0,
            first,
        )
        + newText
        + source.slice(
            first
            + oldText.length,
        )
    );
}


async function patchBrowserRenderError() {

    const file =
        await readText(
            'src/core/contracts/browser/browser-render-error.ts',
        );


    if (
        file.text.includes(
            'readonly documentStatusCode:'
        )
    ) {

        console.log(
            '[Problem 2] BrowserRenderError already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `    readonly pageState:
        PageState
        | undefined;


    constructor(`,
            `    readonly pageState:
        PageState
        | undefined;

    readonly documentStatusCode:
        number
        | undefined;


    constructor(`,
            'BrowserRenderError document status property',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `                pageState?:
                    PageState;
            },`,
            `                pageState?:
                    PageState;

                documentStatusCode?:
                    number;
            },`,
            'BrowserRenderError document status option',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        this.pageState =
            options?.pageState;
    }
}`,
            `        this.pageState =
            options?.pageState;


        this.documentStatusCode =
            options?.documentStatusCode;
    }
}`,
            'BrowserRenderError document status assignment',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Problem 2] Patched BrowserRenderError diagnostics.',
    );
}


async function patchPlaywrightRenderer() {

    const file =
        await readText(
            'src/browser/playwright-renderer.ts',
        );


    if (
        file.text.includes(
            'documentStatusCode:\n                            documentStatusCode'
        )
        || file.text.includes(
            'documentStatusCode:\r\n                            documentStatusCode'
        )
    ) {

        console.log(
            '[Problem 2] PlaywrightRenderer already patched.',
        );


        return;
    }


    const text =
        replaceOnce(
            file.text,
            `                    {
                        pageState:
                            finalPageState.state,
                    },`,
            `                    {
                        pageState:
                            finalPageState.state,

                        documentStatusCode:
                            documentStatusCode,
                    },`,
            'PlaywrightRenderer blocked status diagnostic',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Problem 2] Patched PlaywrightRenderer blocked status.',
    );
}


async function patchPagePreviewService() {

    const file =
        await readText(
            'src/page-preview/page-preview-service.ts',
        );


    if (
        file.text.includes(
            'PagePreviewCaptureOptions'
        )
    ) {

        console.log(
            '[Problem 2] PagePreviewService already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `export type PagePreviewErrorCode =
    | 'INVALID_PREVIEW_URL'
    | 'UNUSABLE_PAGE_STATE'
    | 'SCREENSHOT_UNAVAILABLE';`,
            `export type PagePreviewErrorCode =
    | 'INVALID_PREVIEW_URL'
    | 'UNUSABLE_PAGE_STATE'
    | 'SCREENSHOT_UNAVAILABLE';


export type PagePreviewCaptureOptions = {
    /**
     * Optional retained interactive browser session.
     *
     * This does not bypass a denied page. It only lets preview reuse
     * a browser session the user explicitly opened and confirmed.
     */
    browserSessionId?:
        string;
};`,
            'PagePreviewService capture options',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `    async capture(inputUrl: string): Promise<Buffer> {
        const url = this.normalizeUrl(inputUrl);
        const cached = this.cache.get(url);`,
            `    async capture(
        inputUrl:
            string,

        options:
            PagePreviewCaptureOptions = {},
    ): Promise<Buffer> {

        const url =
            this.normalizeUrl(
                inputUrl,
            );

        const cacheKey =
            (
                options.browserSessionId
                ?? 'standalone'
            )
            + '\\n'
            + url;

        const cached =
            this.cache.get(
                cacheKey,
            );`,
            'PagePreviewService capture signature',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `            this.cache.delete(url);
            this.cache.set(url, cached);
            return Buffer.from(cached);`,
            `            this.cache.delete(
                cacheKey,
            );

            this.cache.set(
                cacheKey,
                cached,
            );

            return Buffer.from(
                cached,
            );`,
            'PagePreviewService cache lookup',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `                screenshot: {
                    viewportWidth: PREVIEW_WIDTH,
                    viewportHeight: PREVIEW_HEIGHT,
                    fullPage: false,
                    animations: 'disabled',
                    caret: 'hide',
                },
            });`,
            `                screenshot: {
                    viewportWidth: PREVIEW_WIDTH,
                    viewportHeight: PREVIEW_HEIGHT,
                    fullPage: false,
                    animations: 'disabled',
                    caret: 'hide',
                },

                ...(
                    options.browserSessionId
                        === undefined
                        ? {}
                        : {
                            browserSession: {
                                sessionId:
                                    options.browserSessionId,

                                navigation:
                                    'NAVIGATE',
                            },
                        }
                ),
            });`,
            'PagePreviewService managed browser session',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        this.storeCache(url, screenshot);
        return Buffer.from(screenshot);`,
            `        this.storeCache(
            cacheKey,
            screenshot,
        );

        return Buffer.from(
            screenshot,
        );`,
            'PagePreviewService cache storage',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Problem 2] Patched PagePreviewService session reuse.',
    );
}


async function patchPreviewRoute() {

    const file =
        await readText(
            'demo/structure-ui/structure-preview-route.ts',
        );


    if (
        file.text.includes(
            'sessionId?:'
        )
    ) {

        console.log(
            '[Problem 2] Preview route already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `type PreviewRequestBody = {
    url?:
        unknown;
};`,
            `type PreviewRequestBody = {
    url?:
        unknown;

    sessionId?:
        unknown;
};`,
            'Preview route request body',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        const screenshot =
            await previewService.capture(
                body.url,
            );`,
            `        let sessionId:
            string
            | undefined;


        if (
            body.sessionId
            !== undefined
        ) {

            if (
                typeof body.sessionId
                    !== 'string'
                || body.sessionId.trim()
                    .length
                    === 0
                || body.sessionId.length
                    > 256
            ) {

                sendJson(
                    response,
                    400,
                    {
                        error:
                            'sessionId must be a non-empty string when provided.',
                    },
                );


                return true;
            }


            sessionId =
                body.sessionId.trim();
        }


        const screenshot =
            await previewService.capture(
                body.url,
                {
                    ...(
                        sessionId
                            === undefined
                            ? {}
                            : {
                                browserSessionId:
                                    sessionId,
                            }
                    ),
                },
            );`,
            'Preview route session-aware capture',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Problem 2] Patched preview route session reuse.',
    );
}


async function patchServer() {

    const file =
        await readText(
            'demo/structure-ui/server.ts',
        );


    if (
        file.text.includes(
            'USER_BROWSER_CHECK_REQUIRED'
        )
    ) {

        console.log(
            '[Problem 2] demo server already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `import {
    BrowserSessionHandoffService,
} from '../../src/browser-session/browser-session-handoff-service.js';

import {
    tryHandleBrowserSessionRequest,
} from '../../src/browser-session/browser-session-route.js';`,
            `import {
    BrowserSessionHandoffService,
} from '../../src/browser-session/browser-session-handoff-service.js';

import {
    BrowserSessionRenderer,
} from '../../src/browser-session/browser-session-renderer.js';

import {
    tryHandleBrowserSessionRequest,
} from '../../src/browser-session/browser-session-route.js';`,
            'Server BrowserSessionRenderer import',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `/**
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
    );`,
            `/**
 * Shared user-visible browser-session owner.
 *
 * Headful is intentional and user-controlled:
 * a denied background request is never silently retried in another
 * browser mode. The user must explicitly open the interactive browser.
 */
const browserSessionManager =
    new BrowserSessionManager({
        headless:
            false,
    });


/**
 * Preview can optionally reuse an explicitly opened interactive session.
 * Without a session id, it preserves the normal standalone behavior.
 */
const pagePreviewService =
    new PagePreviewService(
        new PlaywrightRenderer({
            sessionManager:
                browserSessionManager,
        }),
    );


const browserSessionHandoffService =
    new BrowserSessionHandoffService(
        browserSessionManager,
    );`,
            'Server preview/session service ordering',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `type DiscoveryRequest = {

    url?:
        unknown;
};`,
            `type DiscoveryRequest = {

    url?:
        unknown;

    sessionId?:
        unknown;
};`,
            'Server DiscoveryRequest session id',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        const url =
            normalizeWebsiteUrl(
                body.url,
            );


        /**
         * Real Agentic Loop implementation.`,
            `        const url =
            normalizeWebsiteUrl(
                body.url,
            );


        let sessionId:
            string
            | undefined;


        if (
            body.sessionId
            !== undefined
        ) {

            if (
                typeof body.sessionId
                    !== 'string'
                || body.sessionId.trim()
                    .length
                    === 0
                || body.sessionId.length
                    > 256
            ) {

                throw new Error(
                    'sessionId must be a non-empty string when provided.',
                );
            }


            sessionId =
                body.sessionId.trim();
        }


        /**
         * Real Agentic Loop implementation.`,
            'Server discovery session id validation',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        const renderer =
            new PlaywrightRenderer();


        const discoverer =`,
            `        const baseRenderer =
            sessionId === undefined
                ? new PlaywrightRenderer()
                : new PlaywrightRenderer({
                    sessionManager:
                        browserSessionManager,
                });


        const renderer =
            sessionId === undefined
                ? baseRenderer
                : new BrowserSessionRenderer(
                    baseRenderer,
                    {
                        sessionId,

                        /**
                         * The interactive browser already navigated to the
                         * requested page. Inspect that exact page first.
                         */
                        firstNavigation:
                            'CURRENT_PAGE',
                    },
                );


        const discoverer =`,
            'Server session-bound discovery renderer',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `            && (
                error.pageState
                    === 'CAPTCHA'
                || error.pageState
                    === 'LOGIN_REQUIRED'
                || error.pageState
                    === 'SECURITY_CHALLENGE'
            )
        ) {`,
            `            && (
                error.pageState
                    === 'CAPTCHA'
                || error.pageState
                    === 'LOGIN_REQUIRED'
                || error.pageState
                    === 'SECURITY_CHALLENGE'
                || (
                    error.pageState
                        === 'ACCESS_DENIED'
                    && error.documentStatusCode
                        === 403
                )
            )
        ) {`,
            'Server blocked-state eligibility',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `            const action =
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
            );`,
            `            const isForbiddenBrowserCheck =
                error.pageState
                    === 'ACCESS_DENIED'
                && error.documentStatusCode
                    === 403;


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
                isForbiddenBrowserCheck
                    ? {
                        error:
                            'The background browser received HTTP 403. You may open an interactive browser to check the page manually if you are permitted to access it.',

                        code:
                            'USER_BROWSER_CHECK_REQUIRED',

                        decision:
                            'USER_ACTION_REQUIRED',

                        pageState:
                            error.pageState,

                        documentStatusCode:
                            error.documentStatusCode,

                        action:
                            'MANUAL_INTERVENTION',
                    }
                    : {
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
            );`,
            'Server explicit 403 browser-check response',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Problem 2] Patched demo server browser-check flow.',
    );
}


async function patchApp() {

    const file =
        await readText(
            'demo/structure-ui/app.js',
        );


    if (
        file.text.includes(
            'pendingBrowserCheckUrl'
        )
    ) {

        console.log(
            '[Problem 2] app.js already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `let browserHandoffInFlight =
    false;


function ensurePreviewUi() {`,
            `let browserHandoffInFlight =
    false;

let pendingBrowserCheckUrl =
    null;


function ensurePreviewUi() {`,
            'App pending browser check state',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `    browserHandoffResumeButton
        .addEventListener(
            'click',
            () => {

                void resumeBrowserHandoff();
            },
        );`,
            `    browserHandoffResumeButton
        .addEventListener(
            'click',
            () => {

                if (
                    pendingBrowserCheckUrl
                    !== null
                    && activeBrowserHandoff
                        === null
                ) {

                    const url =
                        pendingBrowserCheckUrl;


                    pendingBrowserCheckUrl =
                        null;


                    void startBrowserHandoff(
                        url,
                    );


                    return;
                }


                void resumeBrowserHandoff();
            },
        );`,
            'App browser handoff button dispatch',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `async function closeBrowserHandoff() {

    const current =
        activeBrowserHandoff;


    activeBrowserHandoff =
        null;`,
            `async function closeBrowserHandoff() {

    const current =
        activeBrowserHandoff;


    activeBrowserHandoff =
        null;

    pendingBrowserCheckUrl =
        null;`,
            'App browser check cleanup',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `async function startBrowserHandoff(
    url,
) {`,
            `function showBrowserCheckRequired(
    url,
    message,
) {

    ensureBrowserHandoffUi();


    activeBrowserHandoff =
        null;

    pendingBrowserCheckUrl =
        url;


    browserHandoffPanel.hidden =
        false;


    browserHandoffState.textContent =
        'ACCESS CHECK';


    browserHandoffMessage.textContent =
        message
        ?? 'The background browser was denied. Open an interactive browser only if you are permitted to access this page.';


    browserHandoffResumeButton.hidden =
        false;

    browserHandoffResumeButton.textContent =
        'Open Interactive Browser';

    browserHandoffCancelButton.textContent =
        'Cancel';
}


async function startBrowserHandoff(
    url,
) {`,
            'App explicit browser-check panel',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `    ensureBrowserHandoffUi();

    setBrowserHandoffBusy(`,
            `    ensureBrowserHandoffUi();

    pendingBrowserCheckUrl =
        null;

    setBrowserHandoffBusy(`,
            'App clear pending check when opening browser',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `            discoveryStatus.textContent =
                'Interactive browser reached usable content and the same session is preserved.';


            return;`,
            `            discoveryStatus.textContent =
                'Interactive browser reached usable content. Continuing structure discovery in the same user-opened session...';


            await discoverWebsite(
                url,
                result.sessionId,
            );


            return;`,
            'App ALLOW handoff continues discovery',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `            discoveryStatus.textContent =
                'Verification complete. The same browser session is ready for structure discovery.';


            return;`,
            `            discoveryStatus.textContent =
                'Verification complete. Continuing structure discovery in the same browser session...';


            await discoverWebsite(
                normalizeWebsiteInput(
                    websiteInput.value,
                ),
                result.sessionId,
            );


            return;`,
            'App resumed handoff continues discovery',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `async function discoverWebsite(
    url,
) {

    setDiscoveryLoading(`,
            `async function discoverWebsite(
    url,
    browserSessionId =
        null,
) {

    /**
     * A brand-new discovery should not accidentally reuse an older
     * interactive session. Session-backed rediscovery passes its id
     * explicitly and therefore keeps that exact user-opened session.
     */
    if (
        browserSessionId === null
        && activeBrowserHandoff
            !== null
    ) {

        await closeBrowserHandoff();
    }


    setDiscoveryLoading(`,
            'App discoverWebsite session parameter',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `                    body:
                        JSON.stringify({
                            url,
                        }),`,
            `                    body:
                        JSON.stringify({
                            url,

                            ...(
                                browserSessionId === null
                                    ? {}
                                    : {
                                        sessionId:
                                            browserSessionId,
                                    }
                            ),
                        }),`,
            'App session-aware discovery request',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `            if (
                result?.code
                    === 'USER_ACTION_REQUIRED'
                && result?.decision
                    === 'USER_ACTION_REQUIRED'
            ) {`,
            `            if (
                result?.code
                    === 'USER_BROWSER_CHECK_REQUIRED'
                && result?.decision
                    === 'USER_ACTION_REQUIRED'
            ) {

                structureTree =
                    null;

                selectedNodeIds.clear();
                collapsedNodeIds.clear();
                clearScrapeSubmissionStatus();

                indexStructureTree();


                websiteValue.textContent =
                    'Browser check required';


                discoveryStatus.textContent =
                    'The background browser received HTTP 403. Open the interactive browser only if you are permitted to access this page.';


                refresh();


                showBrowserCheckRequired(
                    url,
                    result.error,
                );


                return;
            }


            if (
                result?.code
                    === 'USER_ACTION_REQUIRED'
                && result?.decision
                    === 'USER_ACTION_REQUIRED'
            ) {`,
            'App explicit 403 browser-check branch',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `                    body:
                        JSON.stringify({
                            url:
                                node.url,
                        }),`,
            `                    body:
                        JSON.stringify({
                            url:
                                node.url,

                            ...(
                                activeBrowserHandoff
                                    ?.evaluation
                                    ?.decision
                                    === 'ALLOW'
                                    ? {
                                        sessionId:
                                            activeBrowserHandoff
                                                .sessionId,
                                    }
                                    : {}
                            ),
                        }),`,
            'App session-aware page preview',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Problem 2] Patched Structure UI explicit browser-check flow.',
    );
}


async function main() {

    await patchBrowserRenderError();
    await patchPlaywrightRenderer();
    await patchPagePreviewService();
    await patchPreviewRoute();
    await patchServer();
    await patchApp();


    console.log(
        '\nProblem 2 browser-check patch applied successfully.',
    );
}


main()
    .catch(
        error => {

            console.error(
                '\nProblem 2 patch failed:',
                error,
            );


            process.exitCode =
                1;
        },
    );
