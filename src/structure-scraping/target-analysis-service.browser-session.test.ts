import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    BrowserRenderer,
    RenderOptions,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';

import type {
    BrowserSessionManager,
} from '../browser-session/browser-session-manager.js';

import {
    TargetAnalysisService,
} from './target-analysis-service.js';


function rendered(
    url:
        string,
): RenderedPage {

    return {
        finalUrl:
            url,

        html:
            `
            <html>
                <body>
                    <main>
                        <article>
                            <h1>Example page</h1>
                            <p>Useful visible content.</p>
                        </article>
                    </main>
                </body>
            </html>
            `,

        networkResponses:
            [],

        networkCapture: {
    observedResponses:
        0,

    eligibleResponses:
        0,

    retainedResponses:
        0,

    capturedBodies:
        0,

    capturedBodyBytes:
        0,

    responseLimitReached:
        false,
},

        pageState: {
            initial: {
                state:
                    'NORMAL_CONTENT',

                confidence:
                    0.9,

                safeActions:
                    [],

                metrics: {
                    meaningfulTextLength:
                        30,

                    majorRegionCount:
                        1,

                    structuralDiversity:
                        4,

                    repeatedCollectionCount:
                        0,

                    actionableControlCount:
                        0,
                },
            },

            final: {
                state:
                    'NORMAL_CONTENT',

                confidence:
                    0.9,

                safeActions:
                    [],

                metrics: {
                    meaningfulTextLength:
                        30,

                    majorRegionCount:
                        1,

                    structuralDiversity:
                        4,

                    repeatedCollectionCount:
                        0,

                    actionableControlCount:
                        0,
                },
            },

            continuationAttempts:
                [],
        },
    };
}


describe(
    'TargetAnalysisService browser-session reuse',
    () => {

        it(
            'uses CURRENT_PAGE when retained browser is already on the target URL',
            async () => {

                let captured:
                    RenderOptions
                    | undefined;


                const renderer:
                    BrowserRenderer = {

                    async render(
                        url,
                        options,
                    ) {

                        captured =
                            options;


                        return rendered(
                            url,
                        );
                    },
                };


                const manager = {
                    async acquire() {

                        return {
                            page: {
                                url: () =>
                                    'https://example.test/current',
                            },
                        };
                    },
                } as unknown as BrowserSessionManager;


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            browserSessionManager:
                                manager,
                        },
                    );


                await service.analyze({
                    nodeId:
                        'node-1',

                    label:
                        'Current',

                    url:
                        'https://example.test/current',

                    browserSessionId:
                        'session-1',
                });


                expect(
                    captured?.browserSession,
                ).toEqual({
                    sessionId:
                        'session-1',

                    navigation:
                        'CURRENT_PAGE',
                });
            },
        );


        it(
            'navigates inside the same BrowserContext when a different target URL is selected',
            async () => {

                let captured:
                    RenderOptions
                    | undefined;


                const renderer:
                    BrowserRenderer = {

                    async render(
                        url,
                        options,
                    ) {

                        captured =
                            options;


                        return rendered(
                            url,
                        );
                    },
                };


                const manager = {
                    async acquire() {

                        return {
                            page: {
                                url: () =>
                                    'https://example.test/current',
                            },
                        };
                    },
                } as unknown as BrowserSessionManager;


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            browserSessionManager:
                                manager,
                        },
                    );


                await service.analyze({
                    nodeId:
                        'node-2',

                    label:
                        'Different',

                    url:
                        'https://example.test/next',

                    browserSessionId:
                        'session-1',
                });


                expect(
                    captured?.browserSession,
                ).toEqual({
                    sessionId:
                        'session-1',

                    navigation:
                        'NAVIGATE',
                });
            },
        );


        it(
            'preserves historical temporary-browser behavior without a session id',
            async () => {

                let captured:
                    RenderOptions
                    | undefined;


                const renderer:
                    BrowserRenderer = {

                    async render(
                        url,
                        options,
                    ) {

                        captured =
                            options;


                        return rendered(
                            url,
                        );
                    },
                };


                const service =
                    new TargetAnalysisService(
                        renderer,
                    );


                await service.analyze({
                    nodeId:
                        'node-3',

                    label:
                        'Historical',

                    url:
                        'https://example.test/',
                });


                expect(
                    captured?.browserSession,
                ).toBeUndefined();
            },
        );
    },
);
