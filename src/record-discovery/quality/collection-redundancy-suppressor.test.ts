import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    CollectionCandidate,
    RecordCandidate,
    RecordFieldCandidate,
} from '../contracts/record-discovery.js';

import type {
    RankedCollectionCandidate,
} from './collection-quality-ranker.js';

import {
    CollectionRedundancySuppressor,
} from './collection-redundancy-suppressor.js';


function createField(
    fieldKey:
        string,

    value:
        string,

    label?:
        string,
): RecordFieldCandidate {

    return {
        fieldKey,

        ...(label
            ? {
                label,
            }
            : {}),

        value,

        relativePath:
            `slot:${fieldKey}`,

        source:
            label
                ? 'KEY_VALUE'
                : 'TEXT_RELATION',

        confidence:
            0.9,
    };
}


function createRecord(
    id:
        string,

    rootPath:
        string,

    fields:
        readonly RecordFieldCandidate[],
): RecordCandidate {

    return {
        recordId:
            id,

        rootPath,

        fields,

        confidence:
            0.9,
    };
}


function createCollection(
    id:
        string,

    parentPath:
        string,

    records:
        readonly RecordCandidate[],
): CollectionCandidate {

    const schemaKeys =
        new Map<
            string,
            {
                label?:
                    string;

                count:
                    number;
            }
        >();


    for (
        const record
        of records
    ) {

        const seen =
            new Set<string>();


        for (
            const field
            of record.fields
        ) {

            if (
                seen.has(
                    field.fieldKey,
                )
            ) {

                continue;
            }


            seen.add(
                field.fieldKey,
            );


            const existing =
                schemaKeys.get(
                    field.fieldKey,
                );


            if (
                existing
            ) {

                existing.count +=
                    1;

                continue;
            }


            schemaKeys.set(
                field.fieldKey,
                {
                    ...(field.label
                        ? {
                            label:
                                field.label,
                        }
                        : {}),

                    count:
                        1,
                },
            );
        }
    }


    return {
        collectionId:
            id,

        parentPath,

        records,

        schema:
            [
                ...schemaKeys.entries(),
            ].map(
                (
                    [
                        fieldKey,
                        entry,
                    ],
                ) => ({
                    fieldKey,

                    ...(entry.label
                        ? {
                            label:
                                entry.label,
                        }
                        : {}),

                    relativePath:
                        `slot:${fieldKey}`,

                    occurrenceCount:
                        entry.count,

                    coverage:
                        records.length === 0
                            ? 0
                            : entry.count
                                / records.length,
                }),
            ),

        confidence:
            0.9,
    };
}


function ranked(
    collection:
        CollectionCandidate,

    qualityScore:
        number,
): RankedCollectionCandidate {

    return {
        collection,

        qualityScore,

        metrics: {
            structuralConfidence:
                0.9,

            recordCountScore:
                1,

            nonEmptyRecordRatio:
                1,

            fieldBreadthScore:
                1,

            schemaBreadthScore:
                1,

            averageSchemaCoverage:
                1,

structuredEvidenceRatio:
    1,

contentEvidenceRatio:
    1,

valueVariationScore:
    1,
        },
    };
}


describe(
    'CollectionRedundancySuppressor',
    () => {

        it(
            'suppresses an exact duplicate',
            () => {

                const first =
                    createCollection(
                        'first',
                        'main > section',
                        [
                            createRecord(
                                'a',
                                'main > section > article:nth-of-type(1)',
                                [
                                    createField(
                                        'alpha',
                                        'One',
                                        'Alpha',
                                    ),
                                ],
                            ),

                            createRecord(
                                'b',
                                'main > section > article:nth-of-type(2)',
                                [
                                    createField(
                                        'alpha',
                                        'Two',
                                        'Alpha',
                                    ),
                                ],
                            ),
                        ],
                    );


                const duplicate =
                    createCollection(
                        'duplicate',
                        'main > section',
                        first.records,
                    );


                const suppressor =
                    new CollectionRedundancySuppressor();


                const result =
                    suppressor.suppress([
                        ranked(
                            first,
                            0.9,
                        ),

                        ranked(
                            duplicate,
                            0.8,
                        ),
                    ]);


                expect(
                    result.retained,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.suppressed[0]
                        ?.reason,
                ).toBe(
                    'EXACT_DUPLICATE',
                );
            },
        );


        it(
            'suppresses equivalent repeated records through nested wrappers',
            () => {

                const outer =
                    createCollection(
                        'outer',
                        'main',
                        [
                            createRecord(
                                'a',
                                'main > article:nth-of-type(1)',
                                [
                                    createField(
                                        'alpha',
                                        'One',
                                        'Alpha',
                                    ),
                                ],
                            ),

                            createRecord(
                                'b',
                                'main > article:nth-of-type(2)',
                                [
                                    createField(
                                        'alpha',
                                        'Two',
                                        'Alpha',
                                    ),
                                ],
                            ),

                            createRecord(
                                'c',
                                'main > article:nth-of-type(3)',
                                [
                                    createField(
                                        'alpha',
                                        'Three',
                                        'Alpha',
                                    ),
                                ],
                            ),
                        ],
                    );


                const inner =
                    createCollection(
                        'inner',
                        'main',
                        [
                            createRecord(
                                'ia',
                                'main > article:nth-of-type(1) > div:nth-of-type(1)',
                                [
                                    createField(
                                        'alpha',
                                        'One',
                                        'Alpha',
                                    ),
                                ],
                            ),

                            createRecord(
                                'ib',
                                'main > article:nth-of-type(2) > div:nth-of-type(1)',
                                [
                                    createField(
                                        'alpha',
                                        'Two',
                                        'Alpha',
                                    ),
                                ],
                            ),

                            createRecord(
                                'ic',
                                'main > article:nth-of-type(3) > div:nth-of-type(1)',
                                [
                                    createField(
                                        'alpha',
                                        'Three',
                                        'Alpha',
                                    ),
                                ],
                            ),
                        ],
                    );


                const suppressor =
                    new CollectionRedundancySuppressor();


                const result =
                    suppressor.suppress([
                        ranked(
                            outer,
                            0.9,
                        ),

                        ranked(
                            inner,
                            0.8,
                        ),
                    ]);


                expect(
                    result.suppressed[0]
                        ?.reason,
                ).toBe(
                    'WRAPPER_DUPLICATE',
                );
            },
        );


        it(
            'suppresses nested evidence already represented by a retained record',
            () => {

                const parent =
                    createCollection(
                        'parent',
                        'main > section',
                        [
                            createRecord(
                                'record-a',
                                'main > section > article:nth-of-type(1)',
                                [
                                    createField(
                                        'alpha',
                                        'Value A',
                                        'Signal Alpha',
                                    ),

                                    createField(
                                        'beta',
                                        'Value B',
                                        'Signal Beta',
                                    ),
                                ],
                            ),

                            createRecord(
                                'record-b',
                                'main > section > article:nth-of-type(2)',
                                [
                                    createField(
                                        'alpha',
                                        'Value C',
                                        'Signal Alpha',
                                    ),

                                    createField(
                                        'beta',
                                        'Value D',
                                        'Signal Beta',
                                    ),
                                ],
                            ),
                        ],
                    );


                const nested =
                    createCollection(
                        'nested',
                        'main > section > article:nth-of-type(1) > div:nth-of-type(1)',
                        [
                            createRecord(
                                'nested-a',
                                'main > section > article:nth-of-type(1) > div:nth-of-type(1) > span:nth-of-type(1)',
                                [
                                    createField(
                                        'text-a',
                                        'Signal Alpha',
                                    ),
                                ],
                            ),

                            createRecord(
                                'nested-b',
                                'main > section > article:nth-of-type(1) > div:nth-of-type(1) > span:nth-of-type(2)',
                                [
                                    createField(
                                        'text-b',
                                        'Value A',
                                    ),
                                ],
                            ),
                        ],
                    );


                const suppressor =
                    new CollectionRedundancySuppressor();


                const result =
                    suppressor.suppress([
                        ranked(
                            parent,
                            0.9,
                        ),

                        ranked(
                            nested,
                            0.6,
                        ),
                    ]);


                expect(
                    result.suppressed[0]
                        ?.reason,
                ).toBe(
                    'NESTED_REDUNDANT',
                );


                expect(
                    result.suppressed[0]
                        ?.retainedCollectionId,
                ).toBe(
                    'parent',
                );
            },
        );


        it(
            'keeps a nested collection when it contains novel evidence',
            () => {

                const parent =
                    createCollection(
                        'parent',
                        'main',
                        [
                            createRecord(
                                'record',
                                'main > article',
                                [
                                    createField(
                                        'alpha',
                                        'Known Value',
                                        'Known Label',
                                    ),
                                ],
                            ),
                        ],
                    );


                const nested =
                    createCollection(
                        'nested',
                        'main > article > section',
                        [
                            createRecord(
                                'nested-a',
                                'main > article > section > div:nth-of-type(1)',
                                [
                                    createField(
                                        'novel',
                                        'Completely New Evidence',
                                    ),
                                ],
                            ),

                            createRecord(
                                'nested-b',
                                'main > article > section > div:nth-of-type(2)',
                                [
                                    createField(
                                        'novel',
                                        'Another New Value',
                                    ),
                                ],
                            ),
                        ],
                    );


                const suppressor =
                    new CollectionRedundancySuppressor();


                const result =
                    suppressor.suppress([
                        ranked(
                            parent,
                            0.9,
                        ),

                        ranked(
                            nested,
                            0.7,
                        ),
                    ]);


                expect(
                    result.retained.map(
                        item =>
                            item.collection
                                .collectionId,
                    ),
                ).toEqual([
                    'parent',
                    'nested',
                ]);


                expect(
                    result.suppressed,
                ).toHaveLength(
                    0,
                );
            },
        );

        it(
    'does not suppress one-to-one nested wrappers when their evidence differs',
    () => {

        const outer =
            createCollection(
                'outer',
                'main',
                [
                    createRecord(
                        'outer-a',
                        'main > article:nth-of-type(1)',
                        [
                            createField(
                                'alpha',
                                'Outer A',
                                'Signal Alpha',
                            ),
                        ],
                    ),

                    createRecord(
                        'outer-b',
                        'main > article:nth-of-type(2)',
                        [
                            createField(
                                'alpha',
                                'Outer B',
                                'Signal Alpha',
                            ),
                        ],
                    ),

                    createRecord(
                        'outer-c',
                        'main > article:nth-of-type(3)',
                        [
                            createField(
                                'alpha',
                                'Outer C',
                                'Signal Alpha',
                            ),
                        ],
                    ),
                ],
            );


        const inner =
            createCollection(
                'inner',
                'main',
                [
                    createRecord(
                        'inner-a',
                        'main > article:nth-of-type(1) > div:nth-of-type(1)',
                        [
                            createField(
                                'novel',
                                'Inner A',
                                'Signal Novel',
                            ),
                        ],
                    ),

                    createRecord(
                        'inner-b',
                        'main > article:nth-of-type(2) > div:nth-of-type(1)',
                        [
                            createField(
                                'novel',
                                'Inner B',
                                'Signal Novel',
                            ),
                        ],
                    ),

                    createRecord(
                        'inner-c',
                        'main > article:nth-of-type(3) > div:nth-of-type(1)',
                        [
                            createField(
                                'novel',
                                'Inner C',
                                'Signal Novel',
                            ),
                        ],
                    ),
                ],
            );


        const suppressor =
            new CollectionRedundancySuppressor();


        const result =
            suppressor.suppress([
                ranked(
                    outer,
                    0.9,
                ),

                ranked(
                    inner,
                    0.8,
                ),
            ]);


        expect(
            result.retained.map(
                item =>
                    item.collection
                        .collectionId,
            ),
        ).toEqual([
            'outer',
            'inner',
        ]);


        expect(
            result.suppressed,
        ).toHaveLength(
            0,
        );
    },
);

        it(
            'keeps separate collections even when their schemas overlap',
            () => {

                const first =
                    createCollection(
                        'first',
                        'main > section:nth-of-type(1)',
                        [
                            createRecord(
                                'a',
                                'main > section:nth-of-type(1) > article',
                                [
                                    createField(
                                        'alpha',
                                        'One',
                                        'Alpha',
                                    ),
                                ],
                            ),
                        ],
                    );


                const second =
                    createCollection(
                        'second',
                        'main > section:nth-of-type(2)',
                        [
                            createRecord(
                                'b',
                                'main > section:nth-of-type(2) > article',
                                [
                                    createField(
                                        'alpha',
                                        'Two',
                                        'Alpha',
                                    ),
                                ],
                            ),
                        ],
                    );


                const suppressor =
                    new CollectionRedundancySuppressor();


                const result =
                    suppressor.suppress([
                        ranked(
                            first,
                            0.9,
                        ),

                        ranked(
                            second,
                            0.8,
                        ),
                    ]);


                expect(
                    result.retained,
                ).toHaveLength(
                    2,
                );


                expect(
                    result.suppressed,
                ).toHaveLength(
                    0,
                );
            },
        );
    },
);