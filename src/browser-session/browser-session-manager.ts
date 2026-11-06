import {
    randomUUID,
} from 'node:crypto';

import {
    chromium,
    type Browser,
    type BrowserContext,
    type Page,
} from 'playwright';

import type {
    BrowserSessionInfo,
    BrowserSessionManagerOptions,
    BrowserSessionResources,
} from './contracts/browser-session.js';

import {
    BrowserSessionError,
} from './browser-session-error.js';


const DEFAULT_SESSION_TTL_MS =
    15 * 60 * 1_000;

const DEFAULT_MAX_SESSIONS =
    3;


type ManagedBrowserSession = {
    info:
        BrowserSessionInfo;

    browser:
        Browser;

    context:
        BrowserContext;

    page:
        Page;
};


/**
 * Owns browser resources that must survive across HTTP requests.
 *
 * Important:
 *
 * - It does NOT solve CAPTCHA/security challenges.
 * - It does NOT decide access policy.
 * - It does NOT navigate pages.
 * - It does NOT classify page state.
 *
 * Its only responsibility is lifecycle ownership for a browser,
 * context and page so a user can complete an allowed manual action
 * and the application can later resume with the SAME session.
 */
export class BrowserSessionManager {
    private readonly contextOptions: BrowserSessionManagerOptions['contextOptions'];
    private readonly launchArgs: string[];

    private readonly sessions =
        new Map<
            string,
            ManagedBrowserSession
        >();


    private readonly ttlMs:
        number;

    private readonly maxSessions:
        number;

    private readonly headless:
        boolean;


    constructor(
        options:
            BrowserSessionManagerOptions = {},
    ) {
        this.contextOptions = options.contextOptions;
        this.launchArgs = options.launchArgs ?? [];

        this.ttlMs =
            options.ttlMs
            ?? DEFAULT_SESSION_TTL_MS;

        this.maxSessions =
            options.maxSessions
            ?? DEFAULT_MAX_SESSIONS;

        this.headless =
            options.headless
            ?? false;


        this.validateOptions();
    }


    async create():
        Promise<BrowserSessionInfo> {

        await this.sweepExpired();


        if (
            this.sessions.size
            >= this.maxSessions
        ) {

            throw new BrowserSessionError(
                'SESSION_LIMIT_REACHED',
                `Browser session limit reached (${this.maxSessions}).`,
            );
        }


        let browser:
            Browser
            | undefined;

        let context:
            BrowserContext
            | undefined;


        try {

            browser =
                await chromium.launch({
                    headless:
                        this.headless,

                    ...(
                        this.headless
                            ? (this.launchArgs.length ? { args: this.launchArgs } : {})
                            : {
                                /**
                                 * Keep the explicitly opened interactive
                                 * Chromium out of the user's way while the
                                 * application checks the page.
                                 */
                                args: [
                                    ...this.launchArgs,
                                    '--window-position=-32000,-32000',
                                    '--window-size=320,240',
                                ],
                            }
                    ),
                });


            context =
                await (this.contextOptions ? browser.newContext(this.contextOptions) : browser.newContext());


            const page =
                await context.newPage();


            const now =
                Date.now();

            const sessionId =
                randomUUID();


            const session:
                ManagedBrowserSession = {

                    info: {
                        sessionId,

                        state:
                            'ACTIVE',

                        createdAt:
                            now,

                        expiresAt:
                            now
                            + this.ttlMs,

                        headless:
                            this.headless,
                    },

                    browser,

                    context,

                    page,
                };


            this.sessions.set(
                sessionId,
                session,
            );


            /**
             * Reinforce the minimized state through Chromium CDP after the
             * real page exists. This is presentation-only and non-fatal.
             */
            await this.minimizeWindow(
                sessionId,
            );


            browser.on(
                'disconnected',
                () => {

                    const current =
                        this.sessions.get(
                            sessionId,
                        );


                    if (
                        current
                        === session
                    ) {

                        current.info = {
                            ...current.info,

                            state:
                                'CLOSED',
                        };


                        this.sessions.delete(
                            sessionId,
                        );
                    }
                },
            );


            return this.cloneInfo(
                session.info,
            );

        } catch (
            error
        ) {

            if (
                context
                !== undefined
            ) {

                await context.close()
                    .catch(
                        () => {
                            // Best-effort cleanup only.
                        },
                    );
            }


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


            throw new BrowserSessionError(
                'SESSION_LAUNCH_FAILED',
                'Unable to create interactive browser session.',
                {
                    cause:
                        error,
                },
            );
        }
    }


    async acquire(
        sessionId:
            string,
    ): Promise<BrowserSessionResources> {

        const session =
            this.sessions.get(
                sessionId,
            );


        if (
            session
            === undefined
        ) {

            throw new BrowserSessionError(
                'SESSION_NOT_FOUND',
                'Browser session was not found.',
            );
        }


        if (
            !session.info.held && Date.now()
            >= session.info.expiresAt
        ) {

            session.info = {
                ...session.info,

                state:
                    'EXPIRED',
            };


            await this.closeInternal(
                sessionId,
                session,
            );


            throw new BrowserSessionError(
                'SESSION_EXPIRED',
                'Browser session has expired.',
            );
        }


        // OAuth/login may finish in another tab and close the original tab.
        // Keep the authorized context if it still has a live page.
        if (session.page.isClosed()) {
            const remaining = session.context.pages().filter(page => !page.isClosed());
            if (remaining.length) session.page = remaining[remaining.length - 1]!;
        }
        if (!session.browser.isConnected() || session.page.isClosed()) {

            session.info = {
                ...session.info,

                state:
                    'CLOSED',
            };


            await this.closeInternal(
                sessionId,
                session,
            );


            throw new BrowserSessionError(
                'SESSION_CLOSED',
                'Browser session is no longer available.',
            );
        }


        return {
            info:
                this.cloneInfo(
                    session.info,
                ),

            browser:
                session.browser,

            context:
                session.context,

            page:
                session.page,
        };
    }


    async minimizeWindow(
        sessionId:
            string,
    ): Promise<boolean> {

        const session =
            await this.requireUsableSession(
                sessionId,
            );


        return this.setWindowPresentation(
            session,
            'MINIMIZED',
        );
    }

    /** Keep a manual handoff alive; release starts a fresh idle lifetime. */
    async retain(sessionId: string, held = true): Promise<BrowserSessionInfo> {
        await this.acquire(sessionId);
        const session = this.sessions.get(sessionId)!;
        session.info = { ...session.info, held, expiresAt: Date.now() + this.ttlMs };
        return this.cloneInfo(session.info);
    }

    /** Adopt a completed login tab without replacing its browser/context. */
    async adoptPage(sessionId: string, page: Page): Promise<void> {
        const resources = await this.acquire(sessionId);
        if (page.isClosed() || page.context() !== resources.context) {
            throw new BrowserSessionError('SESSION_CLOSED', 'Page is not in the retained browser context.');
        }
        this.sessions.get(sessionId)!.page = page;
    }


    async restoreWindow(
        sessionId:
            string,
    ): Promise<boolean> {

        const session =
            await this.requireUsableSession(
                sessionId,
            );


        return this.setWindowPresentation(
            session,
            'NORMAL',
        );
    }


    getInfo(
        sessionId:
            string,
    ): BrowserSessionInfo {

        const session =
            this.sessions.get(
                sessionId,
            );


        if (
            session
            === undefined
        ) {

            throw new BrowserSessionError(
                'SESSION_NOT_FOUND',
                'Browser session was not found.',
            );
        }


        return this.cloneInfo(
            session.info,
        );
    }


    has(
        sessionId:
            string,
    ): boolean {

        return this.sessions.has(
            sessionId,
        );
    }


    get size():
        number {

        return this.sessions.size;
    }


    async close(
        sessionId:
            string,
    ): Promise<boolean> {

        const session =
            this.sessions.get(
                sessionId,
            );


        if (
            session
            === undefined
        ) {

            return false;
        }


        session.info = {
            ...session.info,

            state:
                'CLOSED',
        };


        await this.closeInternal(
            sessionId,
            session,
        );


        return true;
    }


    async closeAll():
        Promise<void> {

        const entries =
            [
                ...this.sessions.entries(),
            ];


        await Promise.all(
            entries.map(
                async (
                    [
                        sessionId,
                        session,
                    ],
                ) => {

                    session.info = {
                        ...session.info,

                        state:
                            'CLOSED',
                    };


                    await this.closeInternal(
                        sessionId,
                        session,
                    );
                },
            ),
        );
    }


    async sweepExpired():
        Promise<number> {

        const now =
            Date.now();

        const expired =
            [
                ...this.sessions.entries(),
            ]
                .filter(
                    (
                        [
                            ,
                            session,
                        ],
                    ) =>
                        !session.info.held && now
                        >= session.info.expiresAt,
                );


        for (
            const [
                sessionId,
                session,
            ]
            of expired
        ) {

            session.info = {
                ...session.info,

                state:
                    'EXPIRED',
            };


            await this.closeInternal(
                sessionId,
                session,
            );
        }


        return expired.length;
    }


    private async requireUsableSession(
        sessionId:
            string,
    ): Promise<ManagedBrowserSession> {

        await this.acquire(
            sessionId,
        );


        const session =
            this.sessions.get(
                sessionId,
            );


        if (
            session === undefined
        ) {

            throw new BrowserSessionError(
                'SESSION_NOT_FOUND',
                'Browser session was not found.',
            );
        }


        return session;
    }


    private async setWindowPresentation(
        session:
            ManagedBrowserSession,

        mode:
            'MINIMIZED'
            | 'NORMAL',
    ): Promise<boolean> {

        if (
            session.info.headless
        ) {

            return false;
        }


        let cdp:
            Awaited<
                ReturnType<
                    BrowserContext['newCDPSession']
                >
            >
            | undefined;


        try {

            cdp =
                await session.context
                    .newCDPSession(
                        session.page,
                    );


            const {
                windowId,
            } =
                await cdp.send(
                    'Browser.getWindowForTarget',
                );


            if (
                mode === 'MINIMIZED'
            ) {

                await cdp.send(
                    'Browser.setWindowBounds',
                    {
                        windowId,

                        bounds: {
                            windowState:
                                'normal',
                        },
                    },
                );


                await cdp.send(
                    'Browser.setWindowBounds',
                    {
                        windowId,

                        bounds: {
                            left:
                                -32_000,

                            top:
                                -32_000,

                            width:
                                320,

                            height:
                                240,
                        },
                    },
                );


                return true;
            }


            await cdp.send(
                'Browser.setWindowBounds',
                {
                    windowId,

                    bounds: {
                        windowState:
                            'normal',
                    },
                },
            );


            await cdp.send(
                'Browser.setWindowBounds',
                {
                    windowId,

                    bounds: {
                        left:
                            80,

                        top:
                            80,

                        width:
                            1_200,

                        height:
                            800,
                    },
                },
            );


            await session.page
                .bringToFront();


            return true;

        } catch {

            /**
             * Window presentation must never break scraping/session reuse.
             */
            return false;

        } finally {

            if (
                cdp !== undefined
            ) {

                await cdp.detach()
                    .catch(
                        () => {
                            // Best-effort only.
                        },
                    );
            }
        }
    }


    private async closeInternal(
        sessionId:
            string,

        session:
            ManagedBrowserSession,
    ): Promise<void> {

        this.sessions.delete(
            sessionId,
        );


        await session.context.close()
            .catch(
                () => {
                    // Never let cleanup hide the primary operation.
                },
            );


        if (
            session.browser.isConnected()
        ) {

            await session.browser.close()
                .catch(
                    () => {
                        // Never let cleanup hide the primary operation.
                    },
                );
        }
    }


    private cloneInfo(
        info:
            BrowserSessionInfo,
    ): BrowserSessionInfo {

        return {
            ...info,
        };
    }


    private validateOptions():
        void {

        if (
            !Number.isSafeInteger(
                this.ttlMs,
            )
            || this.ttlMs <= 0
        ) {

            throw new BrowserSessionError(
                'INVALID_SESSION_OPTIONS',
                'Browser session ttlMs must be a positive safe integer.',
            );
        }


        if (
            !Number.isSafeInteger(
                this.maxSessions,
            )
            || this.maxSessions <= 0
        ) {

            throw new BrowserSessionError(
                'INVALID_SESSION_OPTIONS',
                'Browser session maxSessions must be a positive safe integer.',
            );
        }
    }
}
