import {
    load,
} from 'cheerio';

import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    KeyValueGroupDetector,
} from './key-value-group-detector.js';


describe(
    'KeyValueGroupDetector',
    () => {

        it(
            'detects repeated two-region key/value rows',
            () => {

                const $ =
                    load(`
                        <main>

                            <section>

                                <div>
                                    <span>Alpha Mode</span>
                                    <strong>Automatic</strong>
                                </div>

                                <div>
                                    <span>Beta Level</span>
                                    <strong>Three</strong>
                                </div>

                                <div>
                                    <span>Gamma Capacity</span>
                                    <strong>550 units/hour</strong>
                                </div>

                                <div>
                                    <span>Delta Voltage</span>
                                    <strong>220 V</strong>
                                </div>

                            </section>

                        </main>
                    `);


                const detector =
                    new KeyValueGroupDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                const group =
                    groups.find(
                        candidate =>
                            candidate.pairs
                                .length === 4,
                    );


                expect(
                    group,
                ).toBeDefined();


                expect(
                    group?.pairs.map(
                        pair => [
                            pair.label,
                            pair.value,
                        ],
                    ),
                ).toEqual([
                    [
                        'Alpha Mode',
                        'Automatic',
                    ],
                    [
                        'Beta Level',
                        'Three',
                    ],
                    [
                        'Gamma Capacity',
                        '550 units/hour',
                    ],
                    [
                        'Delta Voltage',
                        '220 V',
                    ],
                ]);


                expect(
                    group?.confidence,
                ).toBeGreaterThan(
                    0.7,
                );
            },
        );


        it(
            'works through neutral nested wrappers',
            () => {

                const $ =
                    load(`
                        <main>

                            <section>

                                <div>
                                    <div>
                                        <span>First Attribute</span>
                                    </div>

                                    <div>
                                        <strong>Value A</strong>
                                    </div>
                                </div>

                                <div>
                                    <div>
                                        <span>Second Attribute</span>
                                    </div>

                                    <div>
                                        <strong>Value B</strong>
                                    </div>
                                </div>

                                <div>
                                    <div>
                                        <span>Third Attribute</span>
                                    </div>

                                    <div>
                                        <strong>Value C</strong>
                                    </div>
                                </div>

                            </section>

                        </main>
                    `);


                const detector =
                    new KeyValueGroupDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                expect(
                    groups.some(
                        group =>
                            group.pairs
                                .length === 3,
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'does not depend on classes or ids',
            () => {

                const $ =
                    load(`
                        <main>

                            <div
                                id="anything"
                                class="random-container"
                            >

                                <section class="x">
                                    <span class="a">
                                        First
                                    </span>

                                    <span class="b">
                                        One
                                    </span>
                                </section>

                                <section class="y">
                                    <span class="c">
                                        Second
                                    </span>

                                    <span class="d">
                                        Two
                                    </span>
                                </section>

                                <section class="z">
                                    <span class="e">
                                        Third
                                    </span>

                                    <span class="f">
                                        Three
                                    </span>
                                </section>

                            </div>

                        </main>
                    `);


                const detector =
                    new KeyValueGroupDetector();


                const groups =
                    detector.detect(
                        $,
                    );


                expect(
                    groups.some(
                        group =>
                            group.pairs
                                .length === 3,
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'does not treat complex multi-region blocks as key/value rows',
            () => {

                const $ =
                    load(`
                        <main>

                            <section>

                                <article>
                                    <h2>A</h2>
                                    <p>Description A</p>
                                    <a href="/a">Open</a>
                                </article>

                                <article>
                                    <h2>B</h2>
                                    <p>Description B</p>
                                    <a href="/b">Open</a>
                                </article>

                                <article>
                                    <h2>C</h2>
                                    <p>Description C</p>
                                    <a href="/c">Open</a>
                                </article>

                            </section>

                        </main>
                    `);


                const detector =
                    new KeyValueGroupDetector();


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


        it(
            'does not create a group from too few pairs',
            () => {

                const $ =
                    load(`
                        <main>

                            <section>

                                <div>
                                    <span>First</span>
                                    <strong>A</strong>
                                </div>

                                <div>
                                    <span>Second</span>
                                    <strong>B</strong>
                                </div>

                            </section>

                        </main>
                    `);


                const detector =
                    new KeyValueGroupDetector();


                expect(
                    detector.detect(
                        $,
                    ),
                ).toHaveLength(
                    0,
                );
            },
        );
    },
);