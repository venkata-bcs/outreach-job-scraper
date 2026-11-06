import {
    chromium,
    errors as playwrightErrors,
    type Browser,
    type BrowserContext,
    type Page,
    type Response,
} from 'playwright';

import type {
    BrowserRenderer,
    NetworkCaptureOptions,
    RenderOptions,
} from '../core/contracts/browser/browser-renderer.js';

import {
    BrowserRenderError,
} from '../core/contracts/browser/browser-render-error.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';

import {
    NetworkEvidenceCollector,
} from './network-evidence-collector.js';

import {
    getBrowserNavigationErrorCode,
    isRetryableBrowserNavigationError,
} from './navigation-retry-policy.js';

import {
    PageStateClassifier,
} from '../page-state/page-state-classifier.js';

import type {
    PageStateClassification,
    SoftContinuationDiagnostic,
} from '../page-state/contracts/page-state.js';

import type {
    BrowserSessionManager,
} from '../browser-session/browser-session-manager.js';


const DEFAULT_TIMEOUT_MS =
    30_000;

const DEFAULT_SETTLE_TIME_MS =
    250;

const DEFAULT_WAIT_UNTIL =
    'domcontentloaded' as const;

const MAX_SOFT_CONTINUATION_ACTIONS =
    2;


/**
 * Browser navigation recovery is intentionally small and bounded.
 *
 * Total possible attempts:
 *     1 initial + 2 retries = 3
 */
const MAX_NAVIGATION_RETRIES =
    2;


const NAVIGATION_RETRY_BASE_DELAY_MS =
    250;


export type PlaywrightRendererOptions = {
    /**
     * Optional owner of long-lived browser sessions.
     *
     * Supplying this does not change normal render behavior.
     * It is used only when RenderOptions.browserSession is supplied.
     */
    sessionManager?:
        BrowserSessionManager;
};


export class PlaywrightRenderer
implements BrowserRenderer {

    private readonly pageStateClassifier =
        new PageStateClassifier();

    private readonly sessionManager:
        BrowserSessionManager
        | undefined;


    constructor(
        options:
            PlaywrightRendererOptions = {},
    ) {

        this.sessionManager =
            options.sessionManager;
    }


    async render(
        url:
            string,

        options:
            RenderOptions = {},
    ): Promise<RenderedPage> {

        const timeoutMs =
            options.timeoutMs
            ?? DEFAULT_TIMEOUT_MS;

        const settleTimeMs =
            options.settleTimeMs
            ?? DEFAULT_SETTLE_TIME_MS;

        const waitUntil =
            options.waitUntil
            ?? DEFAULT_WAIT_UNTIL;

        const headless =
            options.headless
            ?? true;

        const recoverSoftInterstitial =
            options.recoverSoftInterstitial
            ?? true;

        const maxSoftContinuationActions =
            options.maxSoftContinuationActions
            ?? MAX_SOFT_CONTINUATION_ACTIONS;

        const requireNormalContent =
            options.requireNormalContent
            ?? false;

        const browserSession =
            options.browserSession;

        const sessionNavigation =
            browserSession?.navigation
            ?? 'NAVIGATE';


        this.validateOptions(
            url,
            timeoutMs,
            settleTimeMs,
            options.network,
            maxSoftContinuationActions,
            options.screenshot,
            browserSession,
            sessionNavigation,
        );


        let browser:
            Browser
            | undefined;

        let context:
            BrowserContext
            | undefined;

        let page:
            Page
            | undefined;

        let ownsBrowser =
            false;

        let networkCollector:
            NetworkEvidenceCollector
            | undefined;

        let onDocumentResponse:
            ((response: Response) => void)
            | undefined;


        /**
         * Resolve the page lifecycle first.
         *
         * Managed session:
         *     acquire existing browser/context/page and NEVER close it here.
         *
         * Normal render:
         *     preserve historical create-and-close behavior.
         */
        if (
            browserSession
            !== undefined
        ) {

            try {

                const resources =
                    await this.sessionManager!
                        .acquire(
                            browserSession.sessionId,
                        );


                browser =
                    resources.browser;

                context =
                    resources.context;

                page =
                    resources.page;


                if (
                    options.screenshot
                    !== undefined
                ) {

                    await page.setViewportSize({
                        width:
                            options.screenshot.viewportWidth,

                        height:
                            options.screenshot.viewportHeight,
                    });
                }

            } catch (
                error
            ) {

                throw new BrowserRenderError(
                    'SESSION_UNAVAILABLE',
                    url,
                    `Browser session is unavailable for ${url}.`,
                    {
                        cause:
                            error,
                    },
                );
            }

        } else {

            try {

                browser =
                    await chromium.launch({
                        headless,
                    });


                ownsBrowser =
                    true;


                context =
                    await browser.newContext(
                        options.screenshot === undefined
                            ? {}
                            : {
                                viewport: {
                                    width:
                                        options.screenshot.viewportWidth,

                                    height:
                                        options.screenshot.viewportHeight,
                                },

                                deviceScaleFactor:
                                    1,
                            },
                    );


                page =
                    await context.newPage();

            } catch (
                error
            ) {

                if (
                    browser
                    !== undefined
                    && browser.isConnected()
                ) {

                    await browser.close()
                        .catch(
                            () => {
                                // Best-effort cleanup only.
                            },
                        );
                }


                throw new BrowserRenderError(
                    'BROWSER_LAUNCH_FAILED',
                    url,
                    `Unable to launch Chromium for ${url}.`,
                    {
                        cause:
                            error,
                    },
                );
            }
        }


        let navigationCompleted =
            sessionNavigation
            === 'CURRENT_PAGE';


        let documentStatusCode =
            200;


        try {

            /**
             * Track only main-frame document responses produced while this
             * render owns the observation window.
             *
             * CURRENT_PAGE intentionally begins with 200 because the original
             * manual navigation happened before this renderer attached.
             * Page-state/body challenge evidence still remains authoritative.
             */
            onDocumentResponse =
                (
                    response:
                        Response,
                ) => {

                    if (
                        response.request().resourceType()
                            === 'document'
                        && response.frame()
                            === page!.mainFrame()
                    ) {

                        documentStatusCode =
                            response.status();
                    }
                };


            page.on(
                'response',
                onDocumentResponse,
            );


            /**
             * Attach before renderer-owned navigation so early API responses
             * are not missed.
             */
            networkCollector =
                new NetworkEvidenceCollector(
                    options.network,
                );


            networkCollector.attach(
                page,
            );


            if (
                sessionNavigation
                === 'NAVIGATE'
            ) {

                /**
                 * A page can be perfectly valid while the browser transport
                 * temporarily fails during navigation.
                 *
                 * Example failure classes:
                 *
                 *     HTTP/2 stream/protocol interruption
                 *     connection reset/closed
                 *     empty response
                 *     temporary network transition
                 *
                 * Retry ONLY those structurally classified transient errors.
                 *
                 * We do NOT retry:
                 *
                 *     access-denied pages
                 *     CAPTCHA/login challenges
                 *     certificate failures
                 *     invalid URLs
                 *     DNS/name errors
                 *     arbitrary browser errors
                 *     Playwright timeout errors
                 */
                for (
                    let navigationAttempt =
                        0;

                    navigationAttempt
                        <= MAX_NAVIGATION_RETRIES;

                    navigationAttempt +=
                        1
                ) {

                    try {

                        await page.goto(
                            url,
                            {
                                timeout:
                                    timeoutMs,

                                waitUntil,
                            },
                        );


                        navigationCompleted =
                            true;


                        break;

                    } catch (
                        navigationError
                    ) {

                        const retryable =
                            !(
                                navigationError
                                instanceof playwrightErrors.TimeoutError
                            )
                            && isRetryableBrowserNavigationError(
                                navigationError,
                            );


                        const retriesRemaining =
                            navigationAttempt
                            < MAX_NAVIGATION_RETRIES;


                        if (
                            !retryable
                            || !retriesRemaining
                        ) {

                            throw navigationError;
                        }


                        const errorCode =
                            getBrowserNavigationErrorCode(
                                navigationError,
                            )
                            ?? 'UNKNOWN_TRANSIENT_ERROR';


                        const retryNumber =
                            navigationAttempt
                            + 1;


                        console.warn(
                            '[Navigation Retry] '
                            + `Transient browser transport failure ${errorCode}. `
                            + `Retry ${retryNumber}/${MAX_NAVIGATION_RETRIES}.`,
                        );


                        /**
                         * Do not allow partial evidence from the failed
                         * navigation attempt to contaminate the successful
                         * navigation attempt.
                         */
                        networkCollector.stop();


                        await networkCollector
                            .drain();


                        networkCollector =
                            new NetworkEvidenceCollector(
                                options.network,
                            );


                        networkCollector.attach(
                            page,
                        );


                        /**
                         * A failed partial navigation may have emitted a
                         * document response. Reset status before retry so
                         * final evidence belongs to the successful attempt.
                         */
                        documentStatusCode =
                            200;


                        const retryDelayMs =
                            NAVIGATION_RETRY_BASE_DELAY_MS
                            * retryNumber;


                        await page.waitForTimeout(
                            retryDelayMs,
                        );
                    }
                }
            }


            if (
                settleTimeMs
                > 0
            ) {

                await page.waitForTimeout(
                    settleTimeMs,
                );
            }


            let html =
                await page.content();

            let title =
                await page.title();

            let finalUrl =
                page.url();


            const initialPageState =
                await this.pageStateClassifier
                    .classify(
                        html,
                        finalUrl,
                        documentStatusCode,
                    );


            let finalPageState:
                PageStateClassification =
                initialPageState;


            const continuationAttempts:
                SoftContinuationDiagnostic[] =
                [];


            if (
                recoverSoftInterstitial
                && initialPageState.state
                    === 'SOFT_INTERSTITIAL'
            ) {

                console.log(
                    `[Page State] State: SOFT_INTERSTITIAL `
                    + `Confidence: ${initialPageState.confidence.toFixed(2)} `
                    + `Safe actions: ${initialPageState.safeActions.length}`,
                );


                for (
                    let attempt =
                        1;

                    attempt
                        <= maxSoftContinuationActions;

                    attempt +=
                        1
                ) {

                    const action =
                        finalPageState.safeActions.length
                            === 1
                            ? finalPageState.safeActions[0]
                            : undefined;


                    if (
                        finalPageState.state
                            !== 'SOFT_INTERSTITIAL'
                        || action
                            === undefined
                        || action.confidence
                            < 0.85
                    ) {

                        break;
                    }


                    const beforeHtml =
                        html;

                    const beforeState =
                        finalPageState;


                    try {

                        await page
                            .locator(
                                action.elementPath,
                            )
                            .first()
                            .click({
                                timeout:
                                    Math.min(
                                        timeoutMs,
                                        5_000,
                                    ),
                            });


                        if (
                            settleTimeMs
                            > 0
                        ) {

                            await page.waitForTimeout(
                                settleTimeMs,
                            );
                        }

                    } catch {

                        break;
                    }


                    html =
                        await page.content();

                    title =
                        await page.title();

                    finalUrl =
                        page.url();


                    finalPageState =
                        await this.pageStateClassifier
                            .classify(
                                html,
                                finalUrl,
                                documentStatusCode,
                            );


                    const pageChanged =
                        this.hasMeaningfullyChanged(
                            beforeHtml,
                            html,
                            beforeState,
                            finalPageState,
                        );


                    continuationAttempts.push({
                        attempt,

                        actionConfidence:
                            action.confidence,

                        pageChanged,

                        previousState:
                            beforeState.state,

                        newState:
                            finalPageState.state,
                    });


                    console.log(
                        `[Soft Continuation] Attempt: ${attempt} `
                        + `Action confidence: ${action.confidence.toFixed(2)} `
                        + `Page changed: ${pageChanged ? 'YES' : 'NO'} `
                        + `New state: ${finalPageState.state}`,
                    );


                    if (
                        !pageChanged
                    ) {

                        break;
                    }
                }
            }


            networkCollector.stop();

            await networkCollector
                .drain();


            if (
                requireNormalContent
                && finalPageState.state
                    !== 'NORMAL_CONTENT'
            ) {

                throw new BrowserRenderError(
                    'PAGE_STATE_BLOCKED',
                    url,
                    `Rendered page is not usable content: ${finalPageState.state}.`,
                    {
                        pageState:
                            finalPageState.state,

                        documentStatusCode:
                            documentStatusCode,
                    },
                );
            }


            const screenshot =
                options.screenshot
                    === undefined
                    ? undefined
                    : await page.screenshot({
                        type:
                            'png',

                        fullPage:
                            options.screenshot.fullPage
                            ?? false,

                        animations:
                            options.screenshot.animations
                            ?? 'disabled',

                        caret:
                            options.screenshot.caret
                            ?? 'hide',
                    });


            return {
                finalUrl,

                html,

                title:
                    title.length > 0
                        ? title
                        : undefined,

                networkResponses:
                    networkCollector
                        .getResponses(),

                networkCapture:
                    networkCollector
                        .getSummary(),

                pageState: {
                    initial:
                        initialPageState,

                    final:
                        finalPageState,

                    continuationAttempts,
                },

                ...(
                    screenshot
                        === undefined
                        ? {}
                        : {
                            screenshot,
                        }
                ),
            };

        } catch (
            error
        ) {

            if (
                error
                instanceof BrowserRenderError
            ) {

                throw error;
            }


            if (
                error
                instanceof playwrightErrors.TimeoutError
            ) {

                throw new BrowserRenderError(
                    'TIMEOUT',
                    url,
                    `Browser rendering timed out for ${url} after ${timeoutMs} ms.`,
                    {
                        cause:
                            error,
                    },
                );
            }


            if (
                !navigationCompleted
            ) {

                throw new BrowserRenderError(
                    'NAVIGATION_FAILED',
                    url,
                    `Browser navigation failed for ${url}.`,
                    {
                        cause:
                            error,
                    },
                );
            }


            throw new BrowserRenderError(
                'RENDER_FAILED',
                url,
                `Browser rendering failed after navigation completed for ${url}.`,
                {
                    cause:
                        error,
                },
            );

        } finally {

            if (
                networkCollector
                !== undefined
            ) {

                networkCollector.stop();


                await networkCollector
                    .drain();
            }


            if (
                page
                !== undefined
                && onDocumentResponse
                    !== undefined
            ) {

                page.off(
                    'response',
                    onDocumentResponse,
                );
            }


            /**
             * Critical session rule:
             *
             * Only close a browser this renderer created itself.
             * BrowserSessionManager remains the sole owner of managed sessions.
             */
            if (
                ownsBrowser
                && browser
                    !== undefined
            ) {

                await browser.close()
                    .catch(
                        () => {
                            /**
                             * Never mask the primary render error
                             * with cleanup failure.
                             */
                        },
                    );
            }
        }
    }


    private validateOptions(
        url:
            string,

        timeoutMs:
            number,

        settleTimeMs:
            number,

        network:
            NetworkCaptureOptions
            | undefined,

        maxSoftContinuationActions:
            number,

        screenshot:
            RenderOptions['screenshot'],

        browserSession:
            RenderOptions['browserSession'],

        sessionNavigation:
            'NAVIGATE'
            | 'CURRENT_PAGE',
    ): void {

        if (
            !Number.isFinite(
                timeoutMs,
            )
            || timeoutMs
                <= 0
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                'timeoutMs must be a finite number greater than zero.',
            );
        }


        if (
            !Number.isFinite(
                settleTimeMs,
            )
            || settleTimeMs
                < 0
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                'settleTimeMs must be a finite number greater than or equal to zero.',
            );
        }


        if (
            !Number.isSafeInteger(
                maxSoftContinuationActions,
            )
            || maxSoftContinuationActions
                < 0
            || maxSoftContinuationActions
                > MAX_SOFT_CONTINUATION_ACTIONS
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                `maxSoftContinuationActions must be an integer from 0 to ${MAX_SOFT_CONTINUATION_ACTIONS}.`,
            );
        }


        if (
            screenshot
            !== undefined
            && (
                !Number.isSafeInteger(
                    screenshot.viewportWidth,
                )
                || screenshot.viewportWidth
                    <= 0
                || !Number.isSafeInteger(
                    screenshot.viewportHeight,
                )
                || screenshot.viewportHeight
                    <= 0
            )
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                'Screenshot viewport dimensions must be positive safe integers.',
            );
        }


        if (
            browserSession
            !== undefined
        ) {

            if (
                this.sessionManager
                === undefined
            ) {

                throw new BrowserRenderError(
                    'INVALID_OPTIONS',
                    url,
                    'browserSession requires PlaywrightRenderer to be configured with a BrowserSessionManager.',
                );
            }


            if (
                typeof browserSession.sessionId
                    !== 'string'
                || browserSession.sessionId
                    .trim()
                    .length
                    === 0
            ) {

                throw new BrowserRenderError(
                    'INVALID_OPTIONS',
                    url,
                    'browserSession.sessionId is required.',
                );
            }


            if (
                sessionNavigation
                    !== 'NAVIGATE'
                && sessionNavigation
                    !== 'CURRENT_PAGE'
            ) {

                throw new BrowserRenderError(
                    'INVALID_OPTIONS',
                    url,
                    'browserSession.navigation must be NAVIGATE or CURRENT_PAGE.',
                );
            }
        }


        if (
            network
            === undefined
        ) {

            return;
        }


        this.validateNonNegativeInteger(
            url,
            'network.maxResponses',
            network.maxResponses,
        );


        this.validateNonNegativeInteger(
            url,
            'network.maxBodyBytes',
            network.maxBodyBytes,
        );


        this.validateNonNegativeInteger(
            url,
            'network.maxTotalBodyBytes',
            network.maxTotalBodyBytes,
        );


        if (
            network.bodyReadTimeoutMs
            !== undefined
            && (
                !Number.isFinite(
                    network.bodyReadTimeoutMs,
                )
                || network.bodyReadTimeoutMs
                    <= 0
            )
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                'network.bodyReadTimeoutMs must be greater than zero.',
            );
        }
    }


    private hasMeaningfullyChanged(
        beforeHtml:
            string,

        afterHtml:
            string,

        before:
            PageStateClassification,

        after:
            PageStateClassification,
    ): boolean {

        if (
            beforeHtml
            === afterHtml
        ) {

            return false;
        }


        const textIncrease =
            after.metrics.meaningfulTextLength
            - before.metrics.meaningfulTextLength;


        const diversityIncrease =
            after.metrics.structuralDiversity
            - before.metrics.structuralDiversity;


        return (
            textIncrease
                >= 20
            || diversityIncrease
                >= 2
            || after.metrics.repeatedCollectionCount
                > before.metrics.repeatedCollectionCount
        );
    }


    private validateNonNegativeInteger(
        url:
            string,

        name:
            string,

        value:
            number
            | undefined,
    ): void {

        if (
            value
            === undefined
        ) {

            return;
        }


        if (
            !Number.isInteger(
                value,
            )
            || value
                < 0
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                `${name} must be a non-negative integer.`,
            );
        }
    }
}
