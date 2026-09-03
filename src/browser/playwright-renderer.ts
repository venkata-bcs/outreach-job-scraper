import {
    chromium,
    errors as playwrightErrors,
    type Browser,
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
    PageStateClassifier,
} from '../page-state/page-state-classifier.js';

import type {
    PageStateClassification,
    SoftContinuationDiagnostic,
} from '../page-state/contracts/page-state.js';


const DEFAULT_TIMEOUT_MS =
    30_000;


const DEFAULT_SETTLE_TIME_MS =
    250;


const DEFAULT_WAIT_UNTIL =
    'domcontentloaded' as const;

const MAX_SOFT_CONTINUATION_ACTIONS =
    2;


export class PlaywrightRenderer
implements BrowserRenderer {

    private readonly pageStateClassifier =
        new PageStateClassifier();

    async render(
        url: string,
        options: RenderOptions = {},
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


        this.validateOptions(
            url,
            timeoutMs,
            settleTimeMs,
            options.network,
            maxSoftContinuationActions,
            options.screenshot,
        );


        let browser:
            Browser
            | undefined;


        let networkCollector:
            NetworkEvidenceCollector
            | undefined;


        try {

            browser =
                await chromium.launch(
                    {
                        headless,
                    },
                );

        } catch (
            error
        ) {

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


        let navigationCompleted =
            false;


        try {

            const context =
                await browser
                    .newContext(
                        options.screenshot === undefined
                            ? {}
                            : {
                                viewport: {
                                    width: options.screenshot.viewportWidth,
                                    height: options.screenshot.viewportHeight,
                                },
                                deviceScaleFactor: 1,
                            },
                    );


            const page =
                await context
                    .newPage();

            let documentStatusCode =
                200;

            page.on(
                'response',
                response => {
                    if (
                        response.request().resourceType() === 'document'
                        && response.frame() === page.mainFrame()
                    ) {
                        documentStatusCode = response.status();
                    }
                },
            );


            /**
             * Attach BEFORE navigation.
             *
             * Otherwise early API responses
             * can be permanently missed.
             */
            networkCollector =
                new NetworkEvidenceCollector(
                    options.network,
                );


            networkCollector.attach(
                page,
            );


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


            if (
                settleTimeMs > 0
            ) {

                await page.waitForTimeout(
                    settleTimeMs,
                );
            }


            /**
             * This snapshot defines the
             * evidence collection cutoff.
             *
             * We collect network activity up
             * to the same point at which the
             * DOM snapshot is taken.
             */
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
                    let attempt = 1;
                    attempt <= maxSoftContinuationActions;
                    attempt += 1
                ) {

                    const action =
                        finalPageState.safeActions.length === 1
                            ? finalPageState.safeActions[0]
                            : undefined;

                    if (
                        finalPageState.state !== 'SOFT_INTERSTITIAL'
                        || action === undefined
                        || action.confidence < 0.85
                    ) {
                        break;
                    }

                    const beforeHtml = html;
                    const beforeState = finalPageState;

                    try {
                        await page
                            .locator(action.elementPath)
                            .first()
                            .click({
                                timeout: Math.min(timeoutMs, 5_000),
                            });

                        if (settleTimeMs > 0) {
                            await page.waitForTimeout(settleTimeMs);
                        }
                    } catch {
                        break;
                    }

                    html = await page.content();
                    title = await page.title();
                    finalUrl = page.url();
                    finalPageState =
                        await this.pageStateClassifier
                            .classify(html, finalUrl, documentStatusCode);

                    const pageChanged =
                        this.hasMeaningfullyChanged(
                            beforeHtml,
                            html,
                            beforeState,
                            finalPageState,
                        );

                    continuationAttempts.push({
                        attempt,
                        actionConfidence: action.confidence,
                        pageChanged,
                        previousState: beforeState.state,
                        newState: finalPageState.state,
                    });

                    console.log(
                        `[Soft Continuation] Attempt: ${attempt} `
                        + `Action confidence: ${action.confidence.toFixed(2)} `
                        + `Page changed: ${pageChanged ? 'YES' : 'NO'} `
                        + `New state: ${finalPageState.state}`,
                    );

                    if (!pageChanged) {
                        break;
                    }
                }
            }


            /**
             * Prevent new responses from
             * entering the evidence set after
             * the DOM snapshot.
             */
            networkCollector.stop();


            /**
             * Critical:
             * wait for response bodies already
             * being processed.
             */
            await networkCollector
                .drain();

            if (
                requireNormalContent
                && finalPageState.state !== 'NORMAL_CONTENT'
            ) {
                throw new BrowserRenderError(
                    'PAGE_STATE_BLOCKED',
                    url,
                    `Rendered page is not usable content: ${finalPageState.state}.`,
                );
            }

            const screenshot =
                options.screenshot === undefined
                    ? undefined
                    : await page.screenshot({
                        type: 'png',
                        fullPage: options.screenshot.fullPage ?? false,
                        animations: options.screenshot.animations ?? 'disabled',
                        caret: options.screenshot.caret ?? 'hide',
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

                ...(screenshot === undefined
                    ? {}
                    : { screenshot }),
            };

        } catch (
            error
        ) {

            if (
                error
                instanceof
                BrowserRenderError
            ) {

                throw error;
            }


            if (
                error
                instanceof
                playwrightErrors.TimeoutError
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
                browser
                !== undefined
            ) {

                await browser
                    .close()
                    .catch(
                        () => {

                            /**
                             * Never mask the primary
                             * render error with cleanup
                             * failure.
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
    ): void {

        if (
            !Number.isFinite(
                timeoutMs,
            )
            || timeoutMs <= 0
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
            || settleTimeMs < 0
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                'settleTimeMs must be a finite number greater than or equal to zero.',
            );
        }


        if (
            !Number.isSafeInteger(maxSoftContinuationActions)
            || maxSoftContinuationActions < 0
            || maxSoftContinuationActions > MAX_SOFT_CONTINUATION_ACTIONS
        ) {
            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                `maxSoftContinuationActions must be an integer from 0 to ${MAX_SOFT_CONTINUATION_ACTIONS}.`,
            );
        }


        if (
            screenshot !== undefined
            && (
                !Number.isSafeInteger(screenshot.viewportWidth)
                || screenshot.viewportWidth <= 0
                || !Number.isSafeInteger(screenshot.viewportHeight)
                || screenshot.viewportHeight <= 0
            )
        ) {
            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                'Screenshot viewport dimensions must be positive safe integers.',
            );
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

        if (beforeHtml === afterHtml) {
            return false;
        }

        const textIncrease = after.metrics.meaningfulTextLength
            - before.metrics.meaningfulTextLength;
        const diversityIncrease = after.metrics.structuralDiversity
            - before.metrics.structuralDiversity;

        return textIncrease >= 20
            || diversityIncrease >= 2
            || after.metrics.repeatedCollectionCount
                > before.metrics.repeatedCollectionCount;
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
            || value < 0
        ) {

            throw new BrowserRenderError(
                'INVALID_OPTIONS',
                url,
                `${name} must be a non-negative integer.`,
            );
        }
    }
}
