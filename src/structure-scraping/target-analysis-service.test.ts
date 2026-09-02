import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';

import {
    TargetAnalysisService,
} from './target-analysis-service.js';

import type {
    FieldSemanticInterpreter,
} from '../semantic-field/contracts/field-semantic-interpreter.js';

function createRenderedPage(
    overrides:
        Partial<RenderedPage> = {},
): RenderedPage {

    return {

        finalUrl:
            'https://example.test/',

        html:
            `
                <!doctype html>
                <html>
                    <head>
                        <title>
                            Example Website
                        </title>

                        <meta
                            name="description"
                            content="Useful information about this example website."
                        >
                    </head>

                    <body>
                        <main>
                            <h1>
                                Welcome to Example
                            </h1>
                        </main>
                    </body>
                </html>
            `,

        title:
            'Example Website',

        networkResponses:
            [],

        networkCapture:
            {} as RenderedPage[
                'networkCapture'
            ],

        ...overrides,
    };
}


describe(
    'TargetAnalysisService',
    () => {

        it(
            'discovers and curates useful values from a rendered page',
            async () => {

                const renderer:
                    BrowserRenderer = {

                        async render() {

                            return createRenderedPage();
                        },
                    };


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            settleTimeMs:
                                0,
                        },
                    );


                const result =
                    await service.analyze({

                        nodeId:
                            'node-home',

                        label:
                            'Home',

                        url:
                            'https://example.test/',
                    });


                expect(
                    result.suggestions.length,
                ).toBeGreaterThan(
                    0,
                );


                expect(
                    result.suggestions.some(
                        suggestion =>
                            suggestion.sampleValue
                                .includes(
                                    'Example Website',
                                ),
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.discoveredCount,
                ).toBeGreaterThanOrEqual(
                    result.suggestionCount,
                );
            },
        );


        it(
            'preserves the selected structure identity and rendered final URL',
            async () => {

                const renderer:
                    BrowserRenderer = {

                        async render() {

                            return createRenderedPage({
                                finalUrl:
                                    'https://www.example.test/home',
                            });
                        },
                    };


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            settleTimeMs:
                                0,
                        },
                    );


                const result =
                    await service.analyze({

                        nodeId:
                            'node-123',

                        label:
                            'Home',

                        url:
                            'https://example.test/',
                    });


                expect(
                    result.target,
                ).toEqual({

                    nodeId:
                        'node-123',

                    label:
                        'Home',

                    url:
                        'https://example.test/',
                });


                expect(
                    result.finalUrl,
                ).toBe(
                    'https://www.example.test/home',
                );
            },
        );


        it(
    'enriches deterministic suggestions with semantic AI metadata',
    async () => {

        const renderer:
            BrowserRenderer = {

                async render() {

                    return createRenderedPage();
                },
            };


        const semanticInterpreter:
            FieldSemanticInterpreter = {

                async interpret(
                    input,
                ) {

                    return input.fields.map(
                        field => ({
                            candidateId:
                                field.candidateId,

                            aiRecommendation:
                                `Readable ${field.fieldName}`,

                            description:
                                `Description for ${field.fieldName}.`,

                            confidence:
                                0.95,
                        }),
                    );
                },
            };


        const service =
            new TargetAnalysisService(
                renderer,
                {
                    settleTimeMs:
                        0,

                    semanticInterpreter,
                },
            );


        const result =
            await service.analyze({

                nodeId:
                    'node-home',

                label:
                    'Home',

                url:
                    'https://example.test/',
            });


        expect(
            result.semanticStatus,
        ).toBe(
            'SUCCESS',
        );


        expect(
            result.suggestions.length,
        ).toBeGreaterThan(
            0,
        );


        for (
            const suggestion
            of result.suggestions
        ) {

            expect(
                suggestion.aiRecommendation,
            ).toBe(
                `Readable ${suggestion.fieldName}`,
            );


            expect(
                suggestion.description,
            ).toBe(
                `Description for ${suggestion.fieldName}.`,
            );


            expect(
                suggestion.aiConfidence,
            ).toBe(
                0.95,
            );
        }
    },
);


        it(
    'preserves deterministic suggestions when semantic interpretation fails',
    async () => {

        const renderer:
            BrowserRenderer = {

                async render() {

                    return createRenderedPage();
                },
            };


        const semanticInterpreter:
            FieldSemanticInterpreter = {

                async interpret() {

                    throw new Error(
                        'model unavailable',
                    );
                },
            };


        const service =
            new TargetAnalysisService(
                renderer,
                {
                    settleTimeMs:
                        0,

                    semanticInterpreter,
                },
            );


        const result =
            await service.analyze({

                nodeId:
                    'node-home',

                label:
                    'Home',

                url:
                    'https://example.test/',
            });


        expect(
            result.semanticStatus,
        ).toBe(
            'FAILED',
        );


        expect(
            result.suggestions.length,
        ).toBeGreaterThan(
            0,
        );


        expect(
            result.suggestions.every(
                suggestion =>
                    suggestion.aiRecommendation
                    === undefined,
            ),
        ).toBe(
            true,
        );
    },
);

        it(
            'does not invent suggestions when the rendered page has no useful data',
            async () => {

                const renderer:
                    BrowserRenderer = {

                        async render() {

                            return createRenderedPage({
                                html:
                                    '<html><body></body></html>',

                                title:
                                    undefined,
                            });
                        },
                    };


                const service =
                    new TargetAnalysisService(
                        renderer,
                        {
                            settleTimeMs:
                                0,
                        },
                    );


                const result =
                    await service.analyze({

                        nodeId:
                            'empty',

                        label:
                            'Empty',

                        url:
                            'https://example.test/',
                    });


                expect(
                    result.suggestions,
                ).toEqual(
                    [],
                );
            },
        );
    },
);