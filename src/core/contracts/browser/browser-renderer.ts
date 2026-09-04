import type {
    RenderedPage,
} from './rendered-page.js';


export type BrowserWaitUntil =
    | 'load'
    | 'domcontentloaded'
    | 'networkidle'
    | 'commit';


export type NetworkCaptureOptions = {
    /** Network collection is enabled by default. */
    enabled?: boolean;

    /** Maximum xhr/fetch response records retained for one render. */
    maxResponses?: number;

    /** Maximum retained body size for one response. */
    maxBodyBytes?: number;

    /** Maximum combined retained body size across the render. */
    maxTotalBodyBytes?: number;

    /** Maximum time spent waiting for an individual response body. */
    bodyReadTimeoutMs?: number;
};


export type BrowserScreenshotOptions = {
    viewportWidth: number;
    viewportHeight: number;
    fullPage?: boolean;
    animations?: 'disabled' | 'allow';
    caret?: 'hide' | 'initial';
};


export type BrowserSessionNavigationMode =
    | 'NAVIGATE'
    | 'CURRENT_PAGE';


export type BrowserSessionRenderOptions = {
    /**
     * Session owned by BrowserSessionManager.
     *
     * The renderer never closes this browser/context/page.
     */
    sessionId:
        string;

    /**
     * NAVIGATE:
     * navigate the retained page to render(url).
     *
     * CURRENT_PAGE:
     * do not navigate or refresh. Inspect the page exactly as it exists
     * after a user has completed an allowed manual action.
     *
     * Default: NAVIGATE.
     */
    navigation?:
        BrowserSessionNavigationMode;
};


export type RenderOptions = {
    timeoutMs?: number;

    waitUntil?:
        BrowserWaitUntil;

    settleTimeMs?: number;

    /**
     * Used only when PlaywrightRenderer owns a new browser.
     * A managed browser session already decided its headless/headful mode
     * when BrowserSessionManager created it.
     */
    headless?: boolean;

    recoverSoftInterstitial?: boolean;

    maxSoftContinuationActions?: number;

    requireNormalContent?: boolean;

    /** Capture this same recovered page after final classification. */
    screenshot?: BrowserScreenshotOptions;

    /** Browser-network evidence policy. */
    network?:
        NetworkCaptureOptions;

    /**
     * Optional persistent browser session.
     *
     * When omitted, render() keeps its historical behavior:
     * create browser -> render -> close browser.
     */
    browserSession?:
        BrowserSessionRenderOptions;
};


export interface BrowserRenderer {

    render(
        url: string,
        options?: RenderOptions,
    ): Promise<RenderedPage>;
}
