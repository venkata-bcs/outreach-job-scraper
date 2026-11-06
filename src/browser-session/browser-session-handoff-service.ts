import type {
    AccessEvaluation,
} from '../core/contracts/access-evaluation.js';

import type {
    PageState,
} from '../page-state/contracts/page-state.js';

import {
    PlaywrightRenderer,
} from '../browser/playwright-renderer.js';

import {
    BrowserSessionManager,
} from './browser-session-manager.js';

import type {
    BrowserSessionHandoffResult,
    BrowserSessionStatus,
} from './contracts/browser-session-handoff.js';


const DEFAULT_SETTLE_TIME_MS =
    250;


/**
 * Universal human-action handoff.
 *
 * This service never:
 * - solves CAPTCHA,
 * - clicks verification controls,
 * - submits login forms,
 * - edits challenge tokens,
 * - bypasses access controls.
 *
 * It only:
 * 1. opens a user-visible browser session,
 * 2. navigates normally,
 * 3. classifies the resulting page,
 * 4. keeps that SAME session alive when manual action is required,
 * 5. re-inspects the exact current page after the user says they are done.
 */
export class BrowserSessionHandoffService {

    private readonly renderer:
        PlaywrightRenderer;


    constructor(
        private readonly sessionManager:
            BrowserSessionManager,

        renderer?:
            PlaywrightRenderer,
    ) {

        this.renderer =
            renderer
            ?? new PlaywrightRenderer({
                sessionManager,
            });
    }


    async start(
        url:
            string,
    ): Promise<BrowserSessionHandoffResult> {

        const session =
            await this.sessionManager
                .create();


        try {

            const rendered =
                await this.renderer.render(
                    url,
                    {
                        settleTimeMs:
                            DEFAULT_SETTLE_TIME_MS,

                        recoverSoftInterstitial:
                            true,

                        requireNormalContent:
                            false,

                        browserSession: {
                            sessionId:
                                session.sessionId,

                            navigation:
                                'NAVIGATE',
                        },
                    },
                );


            const result =
                this.buildResult(
                    session.sessionId,
                    session.createdAt,
                    session.expiresAt,
                    rendered.finalUrl,
                    rendered.pageState?.final.state
                        ?? 'OTHER_BLOCKED_STATE',
                );


            await this.applyWindowPresentation(
                result,
            );


            return result;

        } catch (
            error
        ) {

            await this.sessionManager
                .close(
                    session.sessionId,
                );


            throw error;
        }
    }


    async resume(
        sessionId:
            string,
    ): Promise<BrowserSessionHandoffResult> {

        /**
         * acquire() validates:
         * - session still exists,
         * - TTL has not expired,
         * - browser is still connected,
         * - page is still open.
         */
        const resources =
            await this.sessionManager
                .acquire(
                    sessionId,
                );


        const rendered =
            await this.renderer.render(
                resources.page.url(),
                {
                    settleTimeMs:
                        DEFAULT_SETTLE_TIME_MS,

                    recoverSoftInterstitial:
                        true,

                    requireNormalContent:
                        false,

                    browserSession: {
                        sessionId,

                        /**
                         * Critical:
                         * do NOT refresh or navigate after the
                         * user manually completes verification.
                         */
                        navigation:
                            'CURRENT_PAGE',
                    },
                },
            );


        const result =
            this.buildResult(
                sessionId,
                resources.info.createdAt,
                resources.info.expiresAt,
                rendered.finalUrl,
                rendered.pageState?.final.state
                    ?? 'OTHER_BLOCKED_STATE',
            );


        await this.applyWindowPresentation(
            result,
        );


        return result;
    }


    async status(
        sessionId:
            string,
    ): Promise<BrowserSessionStatus> {

        const resources =
            await this.sessionManager
                .acquire(
                    sessionId,
                );


        return {
            sessionId,

            state:
                'ACTIVE',

            createdAt:
                resources.info.createdAt,

            expiresAt:
                resources.info.expiresAt,

            currentUrl:
                resources.page.url(),
        };
    }


    async close(
        sessionId:
            string,
    ): Promise<boolean> {

        return this.sessionManager
            .close(
                sessionId,
            );
    }


    async closeAll():
        Promise<void> {

        await this.sessionManager
            .closeAll();
    }


    private async applyWindowPresentation(
        result:
            BrowserSessionHandoffResult,
    ): Promise<void> {

        if (
            result.evaluation.decision
            === 'USER_ACTION_REQUIRED'
        ) {

            await this.sessionManager
                .restoreWindow(
                    result.sessionId,
                )
                .catch(
                    () => false,
                );


            return;
        }


        await this.sessionManager
            .minimizeWindow(
                result.sessionId,
            )
            .catch(
                () => false,
            );
    }


    private buildResult(
        sessionId:
            string,

        createdAt:
            number,

        expiresAt:
            number,

        finalUrl:
            string,

        pageState:
            PageState,
    ): BrowserSessionHandoffResult {

        return {
            sessionId,

            createdAt,

            expiresAt,

            finalUrl,

            pageState,

            evaluation:
                this.toAccessEvaluation(
                    pageState,
                ),
        };
    }


    private toAccessEvaluation(
        pageState:
            PageState,
    ): AccessEvaluation {

        switch (
            pageState
        ) {

            case 'NORMAL_CONTENT':

                return {
                    decision:
                        'ALLOW',

                    message:
                        'Usable page content is ready.',
                };


            case 'CAPTCHA':

                return {
                    decision:
                        'USER_ACTION_REQUIRED',

                    reason:
                        'CAPTCHA',

                    action:
                        'CAPTCHA',

                    message:
                        'Complete the verification manually in the opened browser, then resume this session.',
                };


            case 'LOGIN_REQUIRED':

                return {
                    decision:
                        'USER_ACTION_REQUIRED',

                    reason:
                        'LOGIN_REQUIRED',

                    action:
                        'LOGIN',

                    message:
                        'Complete the required login manually in the opened browser, then resume this session.',
                };


            case 'SECURITY_CHALLENGE':

                return {
                    decision:
                        'USER_ACTION_REQUIRED',

                    reason:
                        'SECURITY_CHALLENGE',

                    action:
                        'MANUAL_INTERVENTION',

                    message:
                        'Complete the security verification manually in the opened browser, then resume this session.',
                };


            case 'ACCESS_DENIED':

                return {
                    decision:
                        'DENY',

                    reason:
                        'OTHER',

                    message:
                        'The page denied access and cannot be continued automatically.',
                };


            case 'OTHER_BLOCKED_STATE':

                return {
                    decision:
                        'DENY',

                    reason:
                        'OTHER',

                    message:
                        'The page is in a blocked state that is not eligible for automatic continuation.',
                };


            case 'SOFT_INTERSTITIAL':

                /**
                 * PlaywrightRenderer already attempted the bounded,
                 * pre-approved soft continuation. If it is still here,
                 * do not turn it into an unrestricted manual/bypass path.
                 */
                return {
                    decision:
                        'DENY',

                    reason:
                        'OTHER',

                    message:
                        'The page did not reach usable content after safe continuation attempts.',
                };
        }
    }
}
