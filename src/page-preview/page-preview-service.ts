import type {
    BrowserRenderer,
} from '../../src/core/contracts/browser/browser-renderer.js';

import {
    BrowserRenderError,
} from '../../src/core/contracts/browser/browser-render-error.js';

import {
    PlaywrightRenderer,
} from '../../src/browser/playwright-renderer.js';

import type {
    BrowserSessionManager,
} from '../../src/browser-session/browser-session-manager.js';


const PREVIEW_WIDTH = 390;
const PREVIEW_HEIGHT = 844;
const PREVIEW_SETTLE_MS = 2_000;
const PREVIEW_NAVIGATION_TIMEOUT_MS = 30_000;
const MAX_CACHE_ENTRIES = 50;


export type PagePreviewErrorCode =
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
};


export class PagePreviewError extends Error {
    constructor(
        readonly code: PagePreviewErrorCode,
        message: string,
        options?: { cause?: unknown },
    ) {
        super(message, { cause: options?.cause });
        this.name = 'PagePreviewError';
    }
}


/**
 * Caches previews produced by the shared BrowserRenderer pipeline.
 * Navigation, page-state classification, recovery, stabilization and
 * screenshot timing remain exclusively owned by PlaywrightRenderer.
 */
export class PagePreviewService {
    private readonly cache = new Map<string, Buffer>();

    constructor(
        private readonly renderer: BrowserRenderer = new PlaywrightRenderer(),

        private readonly browserSessionManager?:
            BrowserSessionManager,
    ) {}


    async capture(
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
            + '\n'
            + url;

        const cached =
            this.cache.get(
                cacheKey,
            );

        if (cached !== undefined) {
            this.cache.delete(
                cacheKey,
            );

            this.cache.set(
                cacheKey,
                cached,
            );

            return Buffer.from(
                cached,
            );
        }

        let rendered;
        try {

            if (
                options.browserSessionId !== undefined
                && this.browserSessionManager !== undefined
            ) {

                await this.browserSessionManager
                    .minimizeWindow(
                        options.browserSessionId,
                    );
            }


            rendered = await this.renderer.render(url, {
                timeoutMs: PREVIEW_NAVIGATION_TIMEOUT_MS,
                waitUntil: 'domcontentloaded',
                settleTimeMs: PREVIEW_SETTLE_MS,
                recoverSoftInterstitial: true,
                maxSoftContinuationActions: 2,
                requireNormalContent: true,
                screenshot: {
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
            });
        } catch (error) {
            if (
                error instanceof BrowserRenderError
                && error.code === 'PAGE_STATE_BLOCKED'
            ) {
                throw new PagePreviewError(
                    'UNUSABLE_PAGE_STATE',
                    'Page preview is unavailable because usable content could not be reached safely.',
                    { cause: error },
                );
            }
            throw error;

        } finally {

            if (
                options.browserSessionId !== undefined
                && this.browserSessionManager !== undefined
            ) {

                await this.browserSessionManager
                    .minimizeWindow(
                        options.browserSessionId,
                    )
                    .catch(
                        () => false,
                    );
            }
        }

        if (
            rendered.pageState?.final.state !== 'NORMAL_CONTENT'
            || rendered.screenshot === undefined
        ) {
            throw new PagePreviewError(
                'SCREENSHOT_UNAVAILABLE',
                'The renderer did not produce a usable page screenshot.',
            );
        }

        const screenshot = Buffer.from(rendered.screenshot);
        this.storeCache(
            cacheKey,
            screenshot,
        );

        return Buffer.from(
            screenshot,
        );
    }


    async close(): Promise<void> {
        this.cache.clear();
    }


    private normalizeUrl(value: string): string {
        const trimmed = value.trim();
        if (trimmed.length === 0) {
            throw new PagePreviewError('INVALID_PREVIEW_URL', 'Preview URL is required.');
        }
        if (trimmed.length > 4_096) {
            throw new PagePreviewError('INVALID_PREVIEW_URL', 'Preview URL is too long.');
        }

        let parsed: URL;
        try {
            parsed = new URL(trimmed);
        } catch (error) {
            throw new PagePreviewError(
                'INVALID_PREVIEW_URL',
                'Preview URL must be a valid absolute URL.',
                { cause: error },
            );
        }

        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            throw new PagePreviewError(
                'INVALID_PREVIEW_URL',
                'Preview URL must use HTTP or HTTPS.',
            );
        }

        parsed.hash = '';
        return parsed.toString();
    }


    private storeCache(url: string, image: Buffer): void {
        this.cache.set(url, Buffer.from(image));
        while (this.cache.size > MAX_CACHE_ENTRIES) {
            const oldest = this.cache.keys().next().value;
            if (oldest === undefined) break;
            this.cache.delete(oldest);
        }
    }
}
