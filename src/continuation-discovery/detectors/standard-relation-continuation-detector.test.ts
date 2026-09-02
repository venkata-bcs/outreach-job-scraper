import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    StandardRelationContinuationDetector,
} from './standard-relation-continuation-detector.js';


describe(
    'StandardRelationContinuationDetector',
    () => {

        it(
            'detects standardized rel next navigation',
            async () => {

                const detector =
                    new StandardRelationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>
                                <nav>
                                    <a
                                        rel="next"
                                        href="/node-2"
                                    >
                                        Alpha
                                    </a>
                                </nav>
                            </main>
                        `,

                        currentUrl:
                            'https://example.test/root',
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );


                const candidate =
                    result.candidates[0];


                expect(
                    candidate
                        ?.action
                        .kind,
                ).toBe(
                    'NAVIGATE',
                );


                if (
                    candidate?.action.kind
                    !== 'NAVIGATE'
                ) {

                    throw new Error(
                        'Expected navigation candidate.',
                    );
                }


                expect(
                    candidate.action.href,
                ).toBe(
                    '/node-2',
                );


                expect(
                    candidate.action.resolvedHref,
                ).toBe(
                    'https://example.test/node-2',
                );


                expect(
                    candidate.evidence,
                ).toEqual([
                    {
                        type:
                            'STANDARD_RELATION',

                        signal:
                            'REL_NEXT',

                        confidence:
                            1,
                    },
                ]);
            },
        );


        it(
            'detects next inside a relation token list',
            async () => {

                const detector =
                    new StandardRelationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <a
                                rel="alternate NEXT"
                                href="/state-b"
                            >
                                Neutral
                            </a>
                        `,
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );
            },
        );


        it(
            'does not infer continuation from visible text',
            async () => {

                const detector =
                    new StandardRelationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <button>
                                    Next
                                </button>

                                <a href="/something">
                                    Next
                                </a>

                            </main>
                        `,
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    0,
                );
            },
        );


        it(
            'does not depend on classes or ids',
            async () => {

                const detector =
                    new StandardRelationContinuationDetector();


                const first =
                    await detector.discover({
                        html: `
                            <section id="alpha">
                                <a
                                    class="one"
                                    rel="next"
                                    href="/target"
                                >
                                    Value
                                </a>
                            </section>
                        `,
                    });


                const second =
                    await detector.discover({
                        html: `
                            <section id="completely-different">
                                <a
                                    class="totally-unrelated"
                                    rel="next"
                                    href="/target"
                                >
                                    Another Value
                                </a>
                            </section>
                        `,
                    });


                expect(
                    first.candidates.map(
                        candidate => ({
                            action:
                                candidate.action,

                            evidence:
                                candidate.evidence,
                        }),
                    ),
                ).toEqual(
                    second.candidates.map(
                        candidate => ({
                            action:
                                candidate.action,

                            evidence:
                                candidate.evidence,
                        }),
                    ),
                );
            },
        );


        it(
            'uses current url only to resolve the destination',
            async () => {

                const detector =
                    new StandardRelationContinuationDetector();


                const html =
                    `
                        <main>
                            <a
                                rel="next"
                                href="state-2"
                            >
                                Neutral
                            </a>
                        </main>
                    `;


                const first =
                    await detector.discover({
                        html,

                        currentUrl:
                            'https://first.example/root/',
                    });


                const second =
                    await detector.discover({
                        html,

                        currentUrl:
                            'https://second.example/root/',
                    });


                expect(
                    first.candidates[0]
                        ?.candidateId,
                ).toBe(
                    second.candidates[0]
                        ?.candidateId,
                );


                const firstAction =
                    first.candidates[0]
                        ?.action;

                const secondAction =
                    second.candidates[0]
                        ?.action;


                if (
                    firstAction?.kind
                    !== 'NAVIGATE'
                    || secondAction?.kind
                    !== 'NAVIGATE'
                ) {

                    throw new Error(
                        'Expected navigation candidates.',
                    );
                }


                expect(
                    firstAction.href,
                ).toBe(
                    secondAction.href,
                );


                expect(
                    firstAction.resolvedHref,
                ).not.toBe(
                    secondAction.resolvedHref,
                );
            },
        );
    },
);