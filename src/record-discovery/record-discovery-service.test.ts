import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    RecordDiscoveryService,
} from './record-discovery-service.js';

import {
    createKeyValueFieldKey,
} from './structural/field-identity.js';


describe(
    'RecordDiscoveryService',
    () => {

        it(
            'converts a neutral key/value group into a record',
            async () => {

                const service =
                    new RecordDiscoveryService();


                const result =
                    await service.discover({
                        html: `
                            <main>

                                <section>

                                    <div>
                                        <span>Attribute One</span>
                                        <strong>Value A</strong>
                                    </div>

                                    <div>
                                        <span>Attribute Two</span>
                                        <strong>Value B</strong>
                                    </div>

                                    <div>
                                        <span>Attribute Three</span>
                                        <strong>Value C</strong>
                                    </div>

                                    <div>
                                        <span>Attribute Four</span>
                                        <strong>Value D</strong>
                                    </div>

                                </section>

                            </main>
                        `,
                    });


                const record =
                    result.records.find(
                        candidate =>
                            candidate.fields.length
                            === 4,
                    );


                expect(
                    record,
                ).toBeDefined();


                expect(
                    record?.fields.map(
                        field => [
                            field.label,
                            field.value,
                        ],
                    ),
                ).toEqual([
                    [
                        'Attribute One',
                        'Value A',
                    ],
                    [
                        'Attribute Two',
                        'Value B',
                    ],
                    [
                        'Attribute Three',
                        'Value C',
                    ],
                    [
                        'Attribute Four',
                        'Value D',
                    ],
                ]);


                expect(
                    record?.fields.every(
                        field =>
                            field.source
                            === 'KEY_VALUE',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'creates a collection from repeated neutral structures',
            async () => {

                const service =
                    new RecordDiscoveryService();


                const result =
                    await service.discover({
                        html: `
                            <main>

                                <section>

                                    <article>
                                        <h2>Alpha</h2>
                                        <span>10</span>
                                        <a href="/a">Open A</a>
                                    </article>

                                    <article>
                                        <h2>Beta</h2>
                                        <span>20</span>
                                        <a href="/b">Open B</a>
                                    </article>

                                    <article>
                                        <h2>Gamma</h2>
                                        <span>30</span>
                                        <a href="/c">Open C</a>
                                    </article>

                                </section>

                            </main>
                        `,
                    });


                const collection =
                    result.collections.find(
                        candidate =>
                            candidate.records.length
                            === 3,
                    );


                expect(
                    collection,
                ).toBeDefined();


                expect(
                    collection?.records.every(
                        record =>
                            record.fields.length
                            >= 3,
                    ),
                ).toBe(
                    true,
                );


                expect(
                    collection?.schema.length,
                ).toBeGreaterThanOrEqual(
                    3,
                );
            },
        );


        it(
            'uses key/value evidence inside repeated records when available',
            async () => {

                const service =
                    new RecordDiscoveryService();


                const result =
                    await service.discover({
                        html: `
                            <main>

                                <section>

                                    <article>

                                        <div>
                                            <span>Alpha One</span>
                                            <strong>A1</strong>
                                        </div>

                                        <div>
                                            <span>Alpha Two</span>
                                            <strong>A2</strong>
                                        </div>

                                        <div>
                                            <span>Alpha Three</span>
                                            <strong>A3</strong>
                                        </div>

                                    </article>

                                    <article>

                                        <div>
                                            <span>Alpha One</span>
                                            <strong>B1</strong>
                                        </div>

                                        <div>
                                            <span>Alpha Two</span>
                                            <strong>B2</strong>
                                        </div>

                                        <div>
                                            <span>Alpha Three</span>
                                            <strong>B3</strong>
                                        </div>

                                    </article>

                                    <article>

                                        <div>
                                            <span>Alpha One</span>
                                            <strong>C1</strong>
                                        </div>

                                        <div>
                                            <span>Alpha Two</span>
                                            <strong>C2</strong>
                                        </div>

                                        <div>
                                            <span>Alpha Three</span>
                                            <strong>C3</strong>
                                        </div>

                                    </article>

                                </section>

                            </main>
                        `,
                    });


                const collection =
                    result.collections.find(
                        candidate =>
                            candidate.records.length
                            === 3
                            && candidate.records.every(
                                record =>
                                    record.fields.some(
                                        field =>
                                            field.source
                                            === 'KEY_VALUE',
                                    ),
                            ),
                    );


                expect(
                    collection,
                ).toBeDefined();


                expect(
                    collection?.schema.some(
                        field =>
                            field.coverage
                            === 1,
                    ),
                ).toBe(
                    true,
                );
            },
        );

        
        it(
    'aligns collection fields by observed labels instead of row position',
    async () => {

        const service =
            new RecordDiscoveryService();


        const result =
            await service.discover({
                html: `
                    <main>

                        <section>

                            <article>

                                <div>
                                    <span>Signal Alpha</span>
                                    <strong>A1</strong>
                                </div>

                                <div>
                                    <span>Signal Beta</span>
                                    <strong>B1</strong>
                                </div>

                                <div>
                                    <span>Signal Gamma</span>
                                    <strong>C1</strong>
                                </div>

                            </article>


                            <article>

                                <div>
                                    <span>Signal Beta</span>
                                    <strong>B2</strong>
                                </div>

                                <div>
                                    <span>Signal Alpha</span>
                                    <strong>A2</strong>
                                </div>

                                <div>
                                    <span>Signal Delta</span>
                                    <strong>D2</strong>
                                </div>

                            </article>


                            <article>

                                <div>
                                    <span>Signal Gamma</span>
                                    <strong>C3</strong>
                                </div>

                                <div>
                                    <span>Signal Delta</span>
                                    <strong>D3</strong>
                                </div>

                                <div>
                                    <span>Signal Alpha</span>
                                    <strong>A3</strong>
                                </div>

                            </article>

                        </section>

                    </main>
                `,
            });


        const collection =
            result.collections.find(
                candidate =>
                    candidate.records.length
                    === 3
                    && candidate.records.every(
                        record =>
                            record.fields.length
                            === 3
                            && record.fields.every(
                                field =>
                                    field.source
                                    === 'KEY_VALUE',
                            ),
                    ),
            );


        expect(
            collection,
        ).toBeDefined();


        if (
            collection === undefined
        ) {

            throw new Error(
                'Expected repeated key/value collection was not discovered.',
            );
        }


        const schemaByLabel =
            new Map(
                collection.schema
                    .filter(
                        field =>
                            field.label
                            !== undefined,
                    )
                    .map(
                        field => [
                            field.label!,
                            field,
                        ],
                    ),
            );


        expect(
            collection.schema,
        ).toHaveLength(
            4,
        );


        expect(
            schemaByLabel.get(
                'Signal Alpha',
            )?.occurrenceCount,
        ).toBe(
            3,
        );


        expect(
            schemaByLabel.get(
                'Signal Alpha',
            )?.coverage,
        ).toBe(
            1,
        );


        expect(
            schemaByLabel.get(
                'Signal Beta',
            )?.occurrenceCount,
        ).toBe(
            2,
        );


        expect(
            schemaByLabel.get(
                'Signal Gamma',
            )?.occurrenceCount,
        ).toBe(
            2,
        );


        expect(
            schemaByLabel.get(
                'Signal Delta',
            )?.occurrenceCount,
        ).toBe(
            2,
        );


        expect(
            collection.records[0]
                .fields[0]
                ?.fieldKey,
        ).toBe(
            createKeyValueFieldKey(
                'Signal Alpha',
            ),
        );


        expect(
            collection.records[1]
                .fields[1]
                ?.fieldKey,
        ).toBe(
            createKeyValueFieldKey(
                'Signal Alpha',
            ),
        );


        expect(
            collection.records[2]
                .fields[2]
                ?.fieldKey,
        ).toBe(
            createKeyValueFieldKey(
                'Signal Alpha',
            ),
        );
    },
);


        it(
            'does not use URL terminology to change discovery',
            async () => {

                const service =
                    new RecordDiscoveryService();


                const html = `
                    <main>

                        <section>

                            <div>
                                <span>First Label</span>
                                <strong>One</strong>
                            </div>

                            <div>
                                <span>Second Label</span>
                                <strong>Two</strong>
                            </div>

                            <div>
                                <span>Third Label</span>
                                <strong>Three</strong>
                            </div>

                        </section>

                    </main>
                `;


                const first =
                    await service.discover({
                        html,

                        url:
                            'https://example.test/a',
                    });


                const second =
                    await service.discover({
                        html,

                        url:
                            'https://completely-different.test/x/y/z',
                    });


                expect(
                    first.records.map(
                        record =>
                            record.fields.map(
                                field => [
                                    field.label,
                                    field.value,
                                ],
                            ),
                    ),
                ).toEqual(
                    second.records.map(
                        record =>
                            record.fields.map(
                                field => [
                                    field.label,
                                    field.value,
                                ],
                            ),
                    ),
                );
            },
        );
    },
);