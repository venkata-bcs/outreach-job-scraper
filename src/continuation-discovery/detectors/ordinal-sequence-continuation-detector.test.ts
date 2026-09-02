import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    OrdinalSequenceContinuationDetector,
} from './ordinal-sequence-continuation-detector.js';


describe(
    'OrdinalSequenceContinuationDetector',
    () => {

        it(
            'discovers the next ordinal destination from aria-current page',
            async () => {

                const detector =
                    new OrdinalSequenceContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>
                                <nav>
                                    <ul>

                                        <li>
                                            <a href="/state-1">
                                                1
                                            </a>
                                        </li>

                                        <li>
                                            <a
                                                href="/state-2"
                                                aria-current="page"
                                            >
                                                2
                                            </a>
                                        </li>

                                        <li>
                                            <a href="/state-3">
                                                3
                                            </a>
                                        </li>

                                        <li>
                                            <a href="/state-4">
                                                4
                                            </a>
                                        </li>

                                    </ul>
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
                        ?.confidence,
                ).toBe(
                    0.95,
                );


                if (
                    candidate?.action.kind
                    !== 'NAVIGATE'
                ) {

                    throw new Error(
                        'Expected navigation action.',
                    );
                }


                expect(
                    candidate.action.href,
                ).toBe(
                    '/state-3',
                );


                expect(
                    candidate.action.resolvedHref,
                ).toBe(
                    'https://example.test/state-3',
                );


                expect(
                    candidate.evidence.some(
                        evidence =>
                            evidence.signal
                            === 'ARIA_CURRENT_PAGE',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'discovers current state from one non-actionable ordinal sibling',
            async () => {

                const detector =
                    new OrdinalSequenceContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <section>
                                <div>

                                    <span>
                                        <a href="/a">
                                            1
                                        </a>
                                    </span>

                                    <span>
                                        2
                                    </span>

                                    <span>
                                        <a href="/c">
                                            3
                                        </a>
                                    </span>

                                    <span>
                                        <a href="/d">
                                            4
                                        </a>
                                    </span>

                                </div>
                            </section>
                        `,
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
                        ?.confidence,
                ).toBe(
                    0.84,
                );


                if (
                    candidate?.action.kind
                    !== 'NAVIGATE'
                ) {

                    throw new Error(
                        'Expected navigation action.',
                    );
                }


                expect(
                    candidate.action.href,
                ).toBe(
                    '/c',
                );
            },
        );


        it(
            'supports ordinal button controls without interpreting button text as vocabulary',
            async () => {

                const detector =
                    new OrdinalSequenceContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <div>

                                    <button>
                                        1
                                    </button>

                                    <button
                                        aria-current="page"
                                    >
                                        2
                                    </button>

                                    <button>
                                        3
                                    </button>

                                    <button>
                                        4
                                    </button>

                                </div>

                            </main>
                        `,
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.candidates[0]
                        ?.action,
                ).toMatchObject({
                    kind:
                        'ACTIVATE',
                });
            },
        );


        it(
            'does not infer continuation from next text or url parameter names',
            async () => {

                const detector =
                    new OrdinalSequenceContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <a href="?page=2">
                                    Next
                                </a>

                                <button>
                                    Next
                                </button>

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
            'rejects non-contiguous ordinal groups',
            async () => {

                const detector =
                    new OrdinalSequenceContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <nav>

                                <span>
                                    <a href="/a">
                                        1
                                    </a>
                                </span>

                                <span>
                                    2
                                </span>

                                <span>
                                    <a href="/d">
                                        4
                                    </a>
                                </span>

                                <span>
                                    <a href="/e">
                                        5
                                    </a>
                                </span>

                            </nav>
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
                    new OrdinalSequenceContinuationDetector();


                const first =
                    await detector.discover({
                        html: `
                            <main id="alpha">

                                <div class="first">

                                    <span class="x">
                                        <a href="/one">
                                            1
                                        </a>
                                    </span>

                                    <span
                                        class="y"
                                        aria-current="page"
                                    >
                                        2
                                    </span>

                                    <span class="z">
                                        <a href="/three">
                                            3
                                        </a>
                                    </span>

                                </div>

                            </main>
                        `,
                    });


                const second =
                    await detector.discover({
                        html: `
                            <main id="completely-different">

                                <div class="unrelated">

                                    <span class="foo">
                                        <a href="/one">
                                            1
                                        </a>
                                    </span>

                                    <span
                                        class="bar"
                                        aria-current="page"
                                    >
                                        2
                                    </span>

                                    <span class="baz">
                                        <a href="/three">
                                            3
                                        </a>
                                    </span>

                                </div>

                            </main>
                        `,
                    });


                expect(
                    first.candidates.map(
                        candidate => ({
                            action:
                                candidate.action,

                            evidence:
                                candidate.evidence,

                            confidence:
                                candidate.confidence,
                        }),
                    ),
                ).toEqual(
                    second.candidates.map(
                        candidate => ({
                            action:
                                candidate.action,

                            evidence:
                                candidate.evidence,

                            confidence:
                                candidate.confidence,
                        }),
                    ),
                );
            },
        );
    },
);