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
            'requires recovered normal content from the shared renderer',
            async () => {

                let observedOptions:
                    Parameters<BrowserRenderer['render']>[1];

                const renderer:
                    BrowserRenderer = {

                        async render(
                            _url,
                            options,
                        ) {

                            observedOptions =
                                options;

                            return createRenderedPage();
                        },
                    };


                await new TargetAnalysisService(
                    renderer,
                    { settleTimeMs: 0 },
                ).analyze({
                    nodeId: 'normal-content',
                    label: 'Normal content',
                    url: 'https://example.test/',
                });


                expect(observedOptions)
                    .toMatchObject({
                        requireNormalContent:
                            true,
                    });
            },
        );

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
            'marks semantic enrichment partial when only some candidates receive AI suggestions',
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

                            const first =
                                input.fields[0];


                            if (
                                first === undefined
                            ) {

                                return [];
                            }


                            return [
                                {
                                    candidateId:
                                        first.candidateId,

                                    aiRecommendation:
                                        'Readable First Field',

                                    description:
                                        'Human-friendly meaning for the first field.',

                                    confidence:
                                        0.9,
                                },
                            ];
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
                    'PARTIAL',
                );


                expect(
                    result.suggestions.some(
                        suggestion =>
                            suggestion.aiRecommendation
                            === 'Readable First Field',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.suggestions.some(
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


                expect(
                    result.recordAnalysis,
                ).toMatchObject({
                    collectionDetected:
                        false,

                    recordCount:
                        0,

                    schemaFieldCount:
                        0,
                });
            },
        );


        it(
            'reports the real selected collection size instead of representative sample count',
            async () => {

                const renderer:
                    BrowserRenderer = {

                        async render() {

                            return createRenderedPage({
                                html: `
                                    <!doctype html>
                                    <html>
                                        <body>
                                            <main>
                                                <section>
                                                    <article><h2>Alpha</h2><span>10</span><a href="/a">Open A</a></article>
                                                    <article><h2>Beta</h2><span>20</span><a href="/b">Open B</a></article>
                                                    <article><h2>Gamma</h2><span>30</span><a href="/c">Open C</a></article>
                                                    <article><h2>Delta</h2><span>40</span><a href="/d">Open D</a></article>
                                                    <article><h2>Epsilon</h2><span>50</span><a href="/e">Open E</a></article>
                                                </section>
                                            </main>
                                        </body>
                                    </html>
                                `,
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
                            'records',

                        label:
                            'Records',

                        url:
                            'https://example.test/',

                        debug:
                            true,
                    });


                expect(
                    result.recordAnalysis.collectionDetected,
                ).toBe(
                    true,
                );


                expect(
                    result.recordAnalysis.recordCount,
                ).toBe(
                    5,
                );


                expect(
                    result.recordAnalysis.representativeSampleCount,
                ).toBeLessThanOrEqual(
                    3,
                );


                expect(
                    result.developerDiagnostics?.records,
                ).toHaveLength(
                    5,
                );


                expect(
                    result.developerDiagnostics?.selectedCollection
                        ?.schemaFieldCount,
                ).toBe(
                    result.recordAnalysis.schemaFieldCount,
                );
            },
        );


        it(
            'omits developer record evidence unless debug mode is explicitly enabled',
            async () => {

                const renderer:
                    BrowserRenderer = {

                        async render() {

                            return createRenderedPage({
                                html: `
                                    <main>
                                        <section>
                                            <article><h2>Alpha</h2><span>10</span><a href="/a">A</a></article>
                                            <article><h2>Beta</h2><span>20</span><a href="/b">B</a></article>
                                            <article><h2>Gamma</h2><span>30</span><a href="/c">C</a></article>
                                        </section>
                                    </main>
                                `,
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
                            'records',

                        label:
                            'Records',

                        url:
                            'https://example.test/',
                    });


                expect(
                    result.recordAnalysis.recordCount,
                ).toBeGreaterThanOrEqual(
                    2,
                );


                expect(
                    result.developerDiagnostics,
                ).toBeUndefined();
            },
        );


        it(
            'returns safe empty developer diagnostics when no strong collection exists',
            async () => {

                const renderer:
                    BrowserRenderer = {

                        async render() {

                            return createRenderedPage({
                                html:
                                    '<html><body><main><h1>Standalone page</h1></main></body></html>',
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
                            'standalone',

                        label:
                            'Standalone',

                        url:
                            'https://example.test/',

                        debug:
                            true,
                    });


                expect(
                    result.recordAnalysis.collectionDetected,
                ).toBe(
                    false,
                );


                expect(
                    result.recordAnalysis.recordCount,
                ).toBe(
                    0,
                );


                expect(
                    result.developerDiagnostics,
                ).toMatchObject({
                    selectedCollection:
                        null,

                    records:
                        [],

                    fields:
                        [],
                });
            },
        );
    },
);
