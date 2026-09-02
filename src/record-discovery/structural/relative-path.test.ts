import {
    load,
} from 'cheerio';

import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    createElementPath,
    createRelativeElementPath,
} from './relative-path.js';


describe(
    'relative structural paths',
    () => {

        it(
            'creates paths without depending on ids or classes',
            () => {

                const $ =
                    load(`
                        <main id="random">
                            <section class="anything">

                                <div class="first">
                                    <span>A</span>
                                </div>

                                <div class="second">
                                    <span>B</span>
                                </div>

                            </section>
                        </main>
                    `);


                const section =
                    $('section')
                        .get(
                            0,
                        );

                const secondSpan =
                    $('section > div')
                        .eq(
                            1,
                        )
                        .find(
                            'span',
                        )
                        .get(
                            0,
                        );


                if (
                    section === undefined
                    || secondSpan === undefined
                ) {

                    throw new Error(
                        'Expected test elements were not found.',
                    );
                }


                const relativePath =
                    createRelativeElementPath(
                        section,
                        secondSpan,
                    );


                expect(
                    relativePath,
                ).toBe(
                    'div:nth-of-type(2) > span:nth-of-type(1)',
                );


                expect(
                    relativePath,
                ).not.toContain(
                    'first',
                );


                expect(
                    relativePath,
                ).not.toContain(
                    'second',
                );


                expect(
                    relativePath,
                ).not.toContain(
                    'random',
                );
            },
        );


        it(
            'returns scope for the root itself',
            () => {

                const $ =
                    load(`
                        <main>
                            <section>
                                Text
                            </section>
                        </main>
                    `);


                const section =
                    $('section')
                        .get(
                            0,
                        );


                if (
                    section === undefined
                ) {

                    throw new Error(
                        'Expected section was not found.',
                    );
                }


                expect(
                    createRelativeElementPath(
                        section,
                        section,
                    ),
                ).toBe(
                    ':scope',
                );


                expect(
                    createElementPath(
                        section,
                    ).length,
                ).toBeGreaterThan(
                    0,
                );
            },
        );
    },
);