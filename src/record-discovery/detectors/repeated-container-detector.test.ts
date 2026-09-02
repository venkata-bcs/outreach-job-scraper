import {
    load,
} from 'cheerio';

import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    RepeatedContainerDetector,
} from './repeated-container-detector.js';


describe(
    'RepeatedContainerDetector',
    () => {

        it(
            'detects repeated sibling record structures without domain knowledge',
            () => {

                const $ =
                    load(`
                        <main>
                            <section>

                                <article>
                                    <h2>Alpha</h2>

                                    <div>
                                        <span>Label A</span>
                                        <strong>Value 1</strong>
                                    </div>

                                    <a href="/a">
                                        Open A
                                    </a>
                                </article>

                                <article>
                                    <h2>Beta</h2>

                                    <div>
                                        <span>Label B</span>
                                        <strong>Value 2</strong>
                                    </div>

                                    <a href="/b">
                                        Open B
                                    </a>
                                </article>

                                <article>
                                    <h2>Gamma</h2>

                                    <div>
                                        <span>Label C</span>
                                        <strong>Value 3</strong>
                                    </div>

                                    <a href="/c">
                                        Open C
                                    </a>
                                </article>

                            </section>
                        </main>
                    `);


                const detector =
                    new RepeatedContainerDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                const group =
                    groups.find(
                        candidate =>
                            candidate.members
                                .length === 3,
                    );


                expect(
                    group,
                ).toBeDefined();


                expect(
                    group?.averageSimilarity,
                ).toBeGreaterThanOrEqual(
                    0.82,
                );


                expect(
                    group?.confidence,
                ).toBeGreaterThan(
                    0.7,
                );
            },
        );


        it(
            'does not depend on classes or ids',
            () => {

                const $ =
                    load(`
                        <main>
                            <div>

                                <section
                                    id="random-one"
                                    class="one strange"
                                >
                                    <span>First</span>
                                    <strong>A</strong>
                                </section>

                                <section
                                    id="something-else"
                                    class="totally different"
                                >
                                    <span>Second</span>
                                    <strong>B</strong>
                                </section>

                                <section
                                    id="third-value"
                                    class="nothing alike"
                                >
                                    <span>Third</span>
                                    <strong>C</strong>
                                </section>

                            </div>
                        </main>
                    `);


                const detector =
                    new RepeatedContainerDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                expect(
                    groups.some(
                        group =>
                            group.members
                                .length === 3,
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'allows small optional structural differences',
            () => {

                const $ =
                    load(`
                        <main>
                            <div>

                                <article>
                                    <h2>A</h2>
                                    <div>
                                        <span>X</span>
                                        <strong>1</strong>
                                    </div>
                                </article>

                                <article>
                                    <h2>B</h2>
                                    <div>
                                        <span>Y</span>
                                        <strong>2</strong>
                                        <small>Optional</small>
                                    </div>
                                </article>

                                <article>
                                    <h2>C</h2>
                                    <div>
                                        <span>Z</span>
                                        <strong>3</strong>
                                    </div>
                                </article>

                            </div>
                        </main>
                    `);


                const detector =
                    new RepeatedContainerDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                expect(
                    groups.some(
                        group =>
                            group.members
                                .length === 3,
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'does not report repeated identical empty-like content as records',
            () => {

                const $ =
                    load(`
                        <main>
                            <div>
                                <span>Same</span>
                                <span>Same</span>
                                <span>Same</span>
                            </div>
                        </main>
                    `);


                const detector =
                    new RepeatedContainerDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                expect(
                    groups,
                ).toHaveLength(
                    0,
                );
            },
        );
    },
);