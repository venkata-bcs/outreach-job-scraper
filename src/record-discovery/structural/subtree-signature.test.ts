import {
    load,
} from 'cheerio';

import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    calculateSubtreeSimilarity,
    createSubtreeSignature,
} from './subtree-signature.js';


describe(
    'subtree signature',
    () => {

        it(
            'treats structurally equal elements as equal regardless of text',
            () => {

                const $ =
                    load(`
                        <main>
                            <div>
                                <span>Alpha</span>
                                <strong>10</strong>
                            </div>

                            <div>
                                <span>Beta</span>
                                <strong>999</strong>
                            </div>
                        </main>
                    `);


                const elements =
                    $('main > div')
                        .toArray();


                const left =
                    createSubtreeSignature(
                        $,
                        elements[0],
                    );


                const right =
                    createSubtreeSignature(
                        $,
                        elements[1],
                    );


                expect(
                    calculateSubtreeSimilarity(
                        left,
                        right,
                    ),
                ).toBe(
                    1,
                );
            },
        );


        it(
            'ignores classes and ids when comparing structure',
            () => {

                const $ =
                    load(`
                        <main>
                            <section
                                id="first"
                                class="abc xyz"
                            >
                                <span>A</span>
                                <div>
                                    <em>B</em>
                                </div>
                            </section>

                            <section
                                id="completely-different"
                                class="other random"
                            >
                                <span>C</span>
                                <div>
                                    <em>D</em>
                                </div>
                            </section>
                        </main>
                    `);


                const elements =
                    $('main > section')
                        .toArray();


                const left =
                    createSubtreeSignature(
                        $,
                        elements[0],
                    );


                const right =
                    createSubtreeSignature(
                        $,
                        elements[1],
                    );


                expect(
                    calculateSubtreeSimilarity(
                        left,
                        right,
                    ),
                ).toBe(
                    1,
                );
            },
        );


        it(
            'still considers small optional structural differences similar',
            () => {

                const $ =
                    load(`
                        <main>
                            <article>
                                <header>
                                    <span>A</span>
                                </header>

                                <div>
                                    <span>B</span>
                                    <strong>C</strong>
                                </div>
                            </article>

                            <article>
                                <header>
                                    <span>D</span>
                                </header>

                                <div>
                                    <span>E</span>
                                    <strong>F</strong>
                                    <small>Optional</small>
                                </div>
                            </article>
                        </main>
                    `);


                const elements =
                    $('main > article')
                        .toArray();


                const left =
                    createSubtreeSignature(
                        $,
                        elements[0],
                    );


                const right =
                    createSubtreeSignature(
                        $,
                        elements[1],
                    );


                expect(
                    calculateSubtreeSimilarity(
                        left,
                        right,
                    ),
                ).toBeGreaterThan(
                    0.8,
                );
            },
        );


        it(
            'does not consider different root element types equivalent',
            () => {

                const $ =
                    load(`
                        <main>
                            <article>
                                <span>A</span>
                            </article>

                            <section>
                                <span>B</span>
                            </section>
                        </main>
                    `);


                const article =
    $('article')
        .get(
            0,
        );

const section =
    $('section')
        .get(
            0,
        );


if (
    article === undefined
    || section === undefined
) {

    throw new Error(
        'Expected test elements were not found.',
    );
}


                const left =
                    createSubtreeSignature(
                        $,
                        article,
                    );


                const right =
                    createSubtreeSignature(
                        $,
                        section,
                    );


                expect(
                    calculateSubtreeSimilarity(
                        left,
                        right,
                    ),
                ).toBe(
                    0,
                );
            },
        );
    },
);