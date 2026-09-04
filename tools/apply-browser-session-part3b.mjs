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

    return value
        .replace(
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
            'readonly pageState:',
        )
    ) {

        console.log(
            '[Part 3B] browser-render-error.ts already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        withEol(
            `import type {
    PageState,
} from '../../../page-state/contracts/page-state.js';


`,
            file.eol,
        )
        + text;


    text =
        replaceOnce(
            text,
            `    readonly url:
        string;


    constructor(`,
            `    readonly url:
        string;

    readonly pageState:
        PageState
        | undefined;


    constructor(`,
            'BrowserRenderError pageState property',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        options?:
            {
                cause?: unknown;
            },`,
            `        options?:
            {
                cause?: unknown;

                pageState?:
                    PageState;
            },`,
            'BrowserRenderError constructor options',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        this.url =
            url;
    }
}`,
            `        this.url =
            url;


        this.pageState =
            options?.pageState;
    }
}`,
            'BrowserRenderError assignment',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Part 3B] Patched BrowserRenderError.',
    );
}


async function patchPlaywrightRenderer() {

    const file =
        await readText(
            'src/browser/playwright-renderer.ts',
        );


    if (
        file.text.includes(
            'pageState:\n                        finalPageState.state'
        )
        || file.text.includes(
            'pageState:\r\n                        finalPageState.state'
        )
    ) {

        console.log(
            '[Part 3B] playwright-renderer.ts already patched.',
        );


        return;
    }


    const text =
        replaceOnce(
            file.text,
            `                throw new BrowserRenderError(
                    'PAGE_STATE_BLOCKED',
                    url,
                    \`Rendered page is not usable content: \${finalPageState.state}.\`,
                );`,
            `                throw new BrowserRenderError(
                    'PAGE_STATE_BLOCKED',
                    url,
                    \`Rendered page is not usable content: \${finalPageState.state}.\`,
                    {
                        pageState:
                            finalPageState.state,
                    },
                );`,
            'PlaywrightRenderer blocked page-state error',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Part 3B] Patched PlaywrightRenderer.',
    );
}


async function patchServer() {

    const file =
        await readText(
            'demo/structure-ui/server.ts',
        );


    if (
        file.text.includes(
            'tryHandleBrowserSessionRequest'
        )
    ) {

        console.log(
            '[Part 3B] server.ts already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `import {
    PlaywrightRenderer,
} from '../../src/browser/playwright-renderer.js';

import {
    SiteStructureDiscoverer,
} from '../../src/structure-discovery/site-structure-discoverer.js';`,
            `import {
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
} from '../../src/structure-discovery/site-structure-discoverer.js';`,
            'server browser-session imports',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `const pagePreviewService =
    new PagePreviewService();

/**
 * Live target analysis used by the Scrape Plan.`,
            `const pagePreviewService =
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
 * Live target analysis used by the Scrape Plan.`,
            'server browser-session services',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `    } catch (
        error
    ) {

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
}`,
            `    } catch (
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
}`,
            'server structured discovery challenge response',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `                /**
                 * -----------------------------------------
                 * Structure discovery API
                 * -----------------------------------------
                 */`,
            `                /**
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
                 */`,
            'server browser-session route',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `    try {

        /**
         * Close screenshot-preview Chromium.
         */
        await pagePreviewService
            .close();`,
            `    try {

        /**
         * Close any user-visible challenge/login sessions.
         */
        await browserSessionHandoffService
            .closeAll();


        /**
         * Close screenshot-preview Chromium.
         */
        await pagePreviewService
            .close();`,
            'server shutdown browser-session cleanup',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Part 3B] Patched demo server.',
    );
}


async function patchApp() {

    const file =
        await readText(
            'demo/structure-ui/app.js',
        );


    if (
        file.text.includes(
            'browserHandoffPanel'
        )
    ) {

        console.log(
            '[Part 3B] app.js already patched.',
        );


        return;
    }


    let text =
        file.text;


    text =
        replaceOnce(
            text,
            `const discoveryStatus =
    document.querySelector(
        '#discoveryStatus',
    );

function ensurePreviewUi() {`,
            `const discoveryStatus =
    document.querySelector(
        '#discoveryStatus',
    );


let activeBrowserHandoff =
    null;

let browserHandoffPanel =
    null;

let browserHandoffState =
    null;

let browserHandoffMessage =
    null;

let browserHandoffResumeButton =
    null;

let browserHandoffCancelButton =
    null;

let browserHandoffInFlight =
    false;


function ensurePreviewUi() {`,
            'app browser handoff state',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `async function discoverWebsite(
    url,
) {`,
            `function ensureBrowserHandoffUi() {

    if (
        browserHandoffPanel
        !== null
    ) {

        return;
    }


    if (
        document.getElementById(
            'browserHandoffStyles',
        ) === null
    ) {

        const style =
            document.createElement(
                'style',
            );


        style.id =
            'browserHandoffStyles';


        style.textContent = \`
            .browser-handoff-panel {
                margin: 14px 0;
                padding: 14px;
                border: 1px solid #f4c66a;
                border-radius: 12px;
                background: linear-gradient(180deg, #fffaf0 0%, #fffdf8 100%);
                box-shadow: 0 8px 24px rgba(120, 78, 0, 0.08);
            }

            .browser-handoff-panel[hidden] {
                display: none !important;
            }

            .browser-handoff-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
            }

            .browser-handoff-header strong {
                color: #7a4d00;
                font-size: 13px;
            }

            .browser-handoff-state {
                padding: 4px 8px;
                border-radius: 999px;
                background: #fff0c8;
                color: #8a5b00;
                font-size: 9px;
                font-weight: 800;
                letter-spacing: 0.04em;
            }

            .browser-handoff-message {
                margin: 8px 0 12px;
                color: #6d5b3b;
                font-size: 11px;
                line-height: 1.5;
            }

            .browser-handoff-actions {
                display: flex;
                gap: 8px;
                flex-wrap: wrap;
            }

            .browser-handoff-actions button {
                min-height: 34px;
                padding: 7px 11px;
                border-radius: 8px;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
            }

            .browser-handoff-resume {
                border: 1px solid #2563eb;
                background: #2563eb;
                color: #ffffff;
            }

            .browser-handoff-cancel {
                border: 1px solid #d6dde8;
                background: #ffffff;
                color: #516078;
            }

            .browser-handoff-actions button:disabled {
                cursor: default;
                opacity: 0.6;
            }
        \`;


        document.head.append(
            style,
        );
    }


    browserHandoffPanel =
        document.createElement(
            'div',
        );


    browserHandoffPanel.id =
        'browserHandoffPanel';

    browserHandoffPanel.className =
        'browser-handoff-panel';

    browserHandoffPanel.hidden =
        true;


    browserHandoffPanel.innerHTML = \`
        <div class="browser-handoff-header">
            <strong>
                Human browser action required
            </strong>

            <span
                id="browserHandoffState"
                class="browser-handoff-state"
            >
                WAITING
            </span>
        </div>

        <div
            id="browserHandoffMessage"
            class="browser-handoff-message"
        >
            Complete the required action in the opened browser.
        </div>

        <div class="browser-handoff-actions">
            <button
                id="browserHandoffResumeButton"
                type="button"
                class="browser-handoff-resume"
            >
                I've Completed Verification
            </button>

            <button
                id="browserHandoffCancelButton"
                type="button"
                class="browser-handoff-cancel"
            >
                Cancel
            </button>
        </div>
    \`;


    discoverForm.insertAdjacentElement(
        'afterend',
        browserHandoffPanel,
    );


    browserHandoffState =
        document.getElementById(
            'browserHandoffState',
        );

    browserHandoffMessage =
        document.getElementById(
            'browserHandoffMessage',
        );

    browserHandoffResumeButton =
        document.getElementById(
            'browserHandoffResumeButton',
        );

    browserHandoffCancelButton =
        document.getElementById(
            'browserHandoffCancelButton',
        );


    browserHandoffResumeButton
        .addEventListener(
            'click',
            () => {

                void resumeBrowserHandoff();
            },
        );


    browserHandoffCancelButton
        .addEventListener(
            'click',
            () => {

                void closeBrowserHandoff();
            },
        );
}


function setBrowserHandoffBusy(
    busy,
) {

    browserHandoffInFlight =
        busy;


    if (
        browserHandoffResumeButton
        !== null
    ) {

        browserHandoffResumeButton.disabled =
            busy;
    }


    if (
        browserHandoffCancelButton
        !== null
    ) {

        browserHandoffCancelButton.disabled =
            busy;
    }
}


function showBrowserHandoff(
    result,
) {

    ensureBrowserHandoffUi();


    activeBrowserHandoff = {
        sessionId:
            result.sessionId,

        pageState:
            result.pageState,

        evaluation:
            result.evaluation,
    };


    browserHandoffPanel.hidden =
        false;


    browserHandoffState.textContent =
        result.pageState
        ?? 'USER ACTION';


    browserHandoffMessage.textContent =
        result.evaluation?.message
        ?? 'Complete the required action manually in the opened browser, then continue.';


    browserHandoffResumeButton.hidden =
        false;

    browserHandoffResumeButton.textContent =
        'I\\'ve Completed Verification';

    browserHandoffCancelButton.textContent =
        'Cancel';
}


async function closeBrowserHandoff() {

    const current =
        activeBrowserHandoff;


    activeBrowserHandoff =
        null;


    if (
        browserHandoffPanel
        !== null
    ) {

        browserHandoffPanel.hidden =
            true;
    }


    if (
        current?.sessionId
    ) {

        try {

            await fetch(
                \`/api/browser-session/\${encodeURIComponent(current.sessionId)}\`,
                {
                    method:
                        'DELETE',
                },
            );

        } catch {

            // Best-effort cleanup only.
        }
    }
}


async function startBrowserHandoff(
    url,
) {

    ensureBrowserHandoffUi();

    setBrowserHandoffBusy(
        true,
    );


    browserHandoffPanel.hidden =
        false;

    browserHandoffState.textContent =
        'OPENING';

    browserHandoffMessage.textContent =
        'Opening a user-visible browser. Complete only the action requested by the website.';


    try {

        const response =
            await fetch(
                '/api/browser-session/start',
                {
                    method:
                        'POST',

                    headers: {
                        'content-type':
                            'application/json',
                    },

                    body:
                        JSON.stringify({
                            url,
                        }),
                },
            );


        const result =
            await response.json();


        if (
            !response.ok
        ) {

            throw new Error(
                result.error
                ?? 'Unable to start interactive browser session.',
            );
        }


        if (
            typeof result.sessionId
                !== 'string'
        ) {

            throw new Error(
                'Interactive browser did not return a session id.',
            );
        }


        if (
            result.evaluation?.decision
                === 'USER_ACTION_REQUIRED'
        ) {

            showBrowserHandoff(
                result,
            );


            discoveryStatus.textContent =
                'Complete the required action in the opened browser, then click “I\\'ve Completed Verification”.';


            return;
        }


        if (
            result.evaluation?.decision
                === 'ALLOW'
        ) {

            showBrowserHandoff(
                result,
            );


            browserHandoffState.textContent =
                'READY';

            browserHandoffMessage.textContent =
                'The interactive browser already reached usable content. The verified session is preserved.';

            browserHandoffResumeButton.hidden =
                true;

            browserHandoffCancelButton.textContent =
                'Close Browser';


            discoveryStatus.textContent =
                'Interactive browser reached usable content and the same session is preserved.';


            return;
        }


        await closeBrowserHandoff();


        throw new Error(
            result.evaluation?.message
            ?? 'The interactive browser cannot safely continue this page.',
        );

    } catch (
        error
    ) {

        activeBrowserHandoff =
            null;

        browserHandoffState.textContent =
            'FAILED';

        browserHandoffMessage.textContent =
            error instanceof Error
                ? error.message
                : 'Unable to start interactive browser session.';


        throw error;

    } finally {

        setBrowserHandoffBusy(
            false,
        );
    }
}


async function resumeBrowserHandoff() {

    if (
        activeBrowserHandoff === null
        || browserHandoffInFlight
    ) {

        return;
    }


    setBrowserHandoffBusy(
        true,
    );


    browserHandoffState.textContent =
        'CHECKING';

    browserHandoffMessage.textContent =
        'Checking the exact browser page without refreshing or navigating it...';


    try {

        const response =
            await fetch(
                \`/api/browser-session/\${encodeURIComponent(activeBrowserHandoff.sessionId)}/resume\`,
                {
                    method:
                        'POST',
                },
            );


        const result =
            await response.json();


        if (
            !response.ok
        ) {

            throw new Error(
                result.error
                ?? 'Unable to resume browser session.',
            );
        }


        if (
            result.evaluation?.decision
                === 'USER_ACTION_REQUIRED'
        ) {

            showBrowserHandoff(
                result,
            );


            discoveryStatus.textContent =
                'The website still requires manual action in the opened browser.';


            return;
        }


        if (
            result.evaluation?.decision
                === 'ALLOW'
        ) {

            activeBrowserHandoff = {
                sessionId:
                    result.sessionId,

                pageState:
                    result.pageState,

                evaluation:
                    result.evaluation,
            };


            browserHandoffState.textContent =
                'VERIFIED';

            browserHandoffMessage.textContent =
                'Verification is complete. Agentic Loop kept the exact same browser page, context, cookies and session alive.';

            browserHandoffResumeButton.hidden =
                true;

            browserHandoffCancelButton.textContent =
                'Close Browser';


            discoveryStatus.textContent =
                'Verification complete. The same browser session is ready for structure discovery.';


            return;
        }


        throw new Error(
            result.evaluation?.message
            ?? 'The page did not become usable after manual action.',
        );

    } catch (
        error
    ) {

        browserHandoffState.textContent =
            'ERROR';

        browserHandoffMessage.textContent =
            error instanceof Error
                ? error.message
                : 'Unable to resume browser session.';


        discoveryStatus.textContent =
            browserHandoffMessage.textContent;

    } finally {

        setBrowserHandoffBusy(
            false,
        );
    }
}


async function discoverWebsite(
    url,
) {`,
            'app browser handoff UI/functions',
            file.eol,
        );


    text =
        replaceOnce(
            text,
            `        if (
            !response.ok
        ) {

            throw new Error(
                result.error
                ?? 'Structure discovery failed.',
            );
        }


        structureTree =`,
            `        if (
            !response.ok
        ) {

            if (
                result?.code
                    === 'USER_ACTION_REQUIRED'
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
                    'Verification required';


                discoveryStatus.textContent =
                    'Opening an interactive browser for the required manual action...';


                refresh();


                await startBrowserHandoff(
                    url,
                );


                return;
            }


            throw new Error(
                result.error
                ?? 'Structure discovery failed.',
            );
        }


        structureTree =`,
            'app structured challenge handoff branch',
            file.eol,
        );


    await writeFile(
        file.path,
        text,
        'utf8',
    );


    console.log(
        '[Part 3B] Patched Structure UI browser handoff.',
    );
}


async function main() {

    await patchBrowserRenderError();
    await patchPlaywrightRenderer();
    await patchServer();
    await patchApp();


    console.log(
        '\nPart 3B patch applied successfully.',
    );
}


main()
    .catch(
        error => {

            console.error(
                '\nPart 3B patch failed:',
                error,
            );


            process.exitCode =
                1;
        },
    );
