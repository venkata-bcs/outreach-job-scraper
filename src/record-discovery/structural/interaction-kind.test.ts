import {
    load,
} from 'cheerio';

import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    classifyElementInteraction,
} from './interaction-kind.js';


describe(
    'interaction classification',
    () => {

        it(
            'classifies ordinary visible text as content',
            () => {

                const $ =
                    load(`
                        <article>
                            <div>
                                <span>Alpha</span>
                            </div>
                        </article>
                    `);


                const root =
                    $('article').get(0);

                const target =
                    $('span').get(0);


                if (
                    root === undefined
                    || target === undefined
                ) {

                    throw new Error(
                        'Expected test elements.',
                    );
                }


                expect(
                    classifyElementInteraction(
                        root,
                        target,
                    ),
                ).toBe(
                    'CONTENT',
                );
            },
        );


        it(
            'classifies text inside a link separately',
            () => {

                const $ =
                    load(`
                        <article>
                            <a href="/anything">
                                <span>Alpha</span>
                            </a>
                        </article>
                    `);


                const root =
                    $('article').get(0);

                const target =
                    $('span').get(0);


                if (
                    root === undefined
                    || target === undefined
                ) {

                    throw new Error(
                        'Expected test elements.',
                    );
                }


                expect(
                    classifyElementInteraction(
                        root,
                        target,
                    ),
                ).toBe(
                    'LINK',
                );
            },
        );


        it(
            'classifies evidence inside a native control as control evidence',
            () => {

                const $ =
                    load(`
                        <section>
                            <button>
                                <span>Alpha</span>
                            </button>
                        </section>
                    `);


                const root =
                    $('section').get(0);

                const target =
                    $('span').get(0);


                if (
                    root === undefined
                    || target === undefined
                ) {

                    throw new Error(
                        'Expected test elements.',
                    );
                }


                expect(
                    classifyElementInteraction(
                        root,
                        target,
                    ),
                ).toBe(
                    'CONTROL',
                );
            },
        );


        it(
            'gives control semantics priority over link semantics',
            () => {

                const $ =
                    load(`
                        <section>
                            <a href="/anything">
                                <button>
                                    <span>Alpha</span>
                                </button>
                            </a>
                        </section>
                    `);


                const root =
                    $('section').get(0);

                const target =
                    $('span').get(0);


                if (
                    root === undefined
                    || target === undefined
                ) {

                    throw new Error(
                        'Expected test elements.',
                    );
                }


                expect(
                    classifyElementInteraction(
                        root,
                        target,
                    ),
                ).toBe(
                    'CONTROL',
                );
            },
        );
    },
);