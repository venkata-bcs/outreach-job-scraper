import type {
    Browser,
    BrowserContext,
    Page,
    BrowserContextOptions,
} from 'playwright';


export type BrowserSessionState =
    | 'ACTIVE'
    | 'CLOSED'
    | 'EXPIRED';


export type BrowserSessionInfo = {
    /** Explicit human handoff: do not expire while the human owns the page. */
    held?: boolean;
    sessionId:
        string;

    state:
        BrowserSessionState;

    createdAt:
        number;

    expiresAt:
        number;

    headless:
        boolean;
};


export type BrowserSessionResources = {
    info:
        BrowserSessionInfo;

    browser:
        Browser;

    context:
        BrowserContext;

    page:
        Page;
};


export type BrowserSessionManagerOptions = {
    /** Optional network policy for callers that require a secured proxy. */
    contextOptions?: BrowserContextOptions;
    launchArgs?: string[];
    /**
     * Hard lifetime for one interactive browser session.
     *
     * This is deliberately a safety/resource bound.
     * Status polling does not extend it.
     *
     * Default: 15 minutes.
     */
    ttlMs?:
        number;

    /**
     * Maximum number of simultaneously retained sessions.
     *
     * Default: 3.
     */
    maxSessions?:
        number;

    /**
     * Production/default behavior is interactive/headful.
     * Tests may set this to true.
     *
     * Default: false.
     */
    headless?:
        boolean;
};
