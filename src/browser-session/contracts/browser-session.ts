import type {
    Browser,
    BrowserContext,
    Page,
} from 'playwright';


export type BrowserSessionState =
    | 'ACTIVE'
    | 'CLOSED'
    | 'EXPIRED';


export type BrowserSessionInfo = {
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
