import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    StructuralActivationContinuationDetector,
} from './structural-activation-continuation-detector.js';


const focusPath =
    (
        'html:nth-of-type(1)'
        + ' > body:nth-of-type(1)'
        + ' > main:nth-of-type(1)'
        + ' > section:nth-of-type(1)'
    );

const nestedFocusPath =
    (
        'html:nth-of-type(1)'
        + ' > body:nth-of-type(1)'
        + ' > main:nth-of-type(1)'
        + ' > div:nth-of-type(1)'
        + ' > section:nth-of-type(1)'
    );

describe(
    'StructuralActivationContinuationDetector',
    () => {

        it(
            'finds a safe button following the focus collection',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <section>
                                    <article>Alpha</article>
                                    <article>Beta</article>
                                </section>

                                <div>
                                    <button type="button">
                                        Arbitrary text
                                    </button>
                                </div>

                            </main>
                        `,

                        focusCollectionPaths: [
    focusPath,
],
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.candidates[0]
                        ?.action.kind,
                ).toBe(
                    'ACTIVATE',
                );


                expect(
                    result.candidates[0]
                        ?.evidence[0]
                        ?.type,
                ).toBe(
                    'COLLECTION_PROXIMITY',
                );
            },
        );


        it(
            'does not nominate controls inside the collection itself',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <section>
                                    <button type="button">
                                        Internal action
                                    </button>

                                    <article>
                                        Value
                                    </article>
                                </section>

                            </main>
                        `,

                        focusCollectionPaths: [
                            focusPath,
                        ],
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    0,
                );
            },
        );


        it(
            'does not nominate controls before the collection',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <button type="button">
                                    Before
                                </button>

                                <section>
                                    <article>
                                        Value
                                    </article>
                                </section>

                            </main>
                        `,

                        focusCollectionPaths: [
                            focusPath,
                        ],
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    0,
                );
            },
        );


        it(
            'rejects disabled and submission controls',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <section>
                                    <article>
                                        Value
                                    </article>
                                </section>

                                <div>

                                    <button disabled>
                                        A
                                    </button>

                                    <button
                                        aria-disabled="true"
                                        type="button"
                                    >
                                        B
                                    </button>

                                    <form>

                                        <button>
                                            C
                                        </button>

                                        <button type="submit">
                                            D
                                        </button>

                                        <button type="reset">
                                            E
                                        </button>

                                    </form>

                                </div>

                            </main>
                        `,

                        focusCollectionPaths: [
                            focusPath,
                        ],
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    0,
                );
            },
        );


        it(
            'can discover a control after an ancestor of the collection',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <div>
                                    <section>
                                        <article>
                                            Value
                                        </article>
                                    </section>
                                </div>

                                <div>
                                    <button type="button">
                                        Neutral
                                    </button>
                                </div>

                            </main>
                        `,

                        focusCollectionPaths: [
                            nestedFocusPath,
                        ],
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.candidates[0]
                        ?.evidence.some(
                            evidence =>
                                evidence.signal
                                === (
                                    'FOLLOWING_SIBLING_OF_COLLECTION_ANCESTOR'
                                ),
                        ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'supports standard aria button semantics',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>

                                <section>
                                    <article>
                                        Value
                                    </article>
                                </section>

                                <div>

                                    <div
                                        role="button"
                                        tabindex="0"
                                    >
                                        Arbitrary
                                    </div>

                                </div>

                            </main>
                        `,

                        focusCollectionPaths: [
                            focusPath,
                        ],
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );
            },
        );

        
        it(
    'does not nominate controls contained in another focus collection',
    async () => {

        const detector =
            new StructuralActivationContinuationDetector();


        const result =
            await detector.discover({
                html: `
                    <main>

                        <section>
                            <article>
                                First collection
                            </article>
                        </section>

                        <section>
                            <article>
                                Second collection
                            </article>

                            <button type="button">
                                Internal control
                            </button>
                        </section>

                        <div>
                            <button type="button">
                                External control
                            </button>
                        </div>

                    </main>
                `,

                focusCollectionPaths: [
                    (
                        'html:nth-of-type(1)'
                        + ' > body:nth-of-type(1)'
                        + ' > main:nth-of-type(1)'
                        + ' > section:nth-of-type(1)'
                    ),

                    (
                        'html:nth-of-type(1)'
                        + ' > body:nth-of-type(1)'
                        + ' > main:nth-of-type(1)'
                        + ' > section:nth-of-type(2)'
                    ),
                ],
            });


        expect(
            result.candidates,
        ).toHaveLength(
            1,
        );


        expect(
            result.candidates[0]
                ?.action.kind,
        ).toBe(
            'ACTIVATE',
        );


        if (
            result.candidates[0]
                ?.action.kind
            !== 'ACTIVATE'
        ) {

            throw new Error(
                'Expected activation candidate.',
            );
        }


        expect(
            result.candidates[0]
                .action
                .elementPath,
        ).toContain(
            'div:nth-of-type(1) > button:nth-of-type(1)',
        );
    },
);

        it(
            'returns no candidates without collection focus',
            async () => {

                const detector =
                    new StructuralActivationContinuationDetector();


                const result =
                    await detector.discover({
                        html: `
                            <main>
                                <button type="button">
                                    Anything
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
    },
);