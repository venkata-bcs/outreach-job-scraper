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

import {
    CollectionQualityRanker,
} from './collection-quality-ranker.js';


function createField(
    fieldKey:
        string,

    value:
        string,

    options:
    {
        label?:
            string;

        source?:
            RecordFieldCandidate['source'];

        interaction?:
            RecordFieldCandidate['interaction'];
    } = {},
): RecordFieldCandidate {

    return {
        fieldKey,

...(options.interaction
    ? {
        interaction:
            options.interaction,
    }
    : {}),

        ...(options.label
            ? {
                label:
                    options.label,
            }
            : {}),

        value,

        relativePath:
            `slot:${fieldKey}`,

        source:
            options.source
            ?? 'KEY_VALUE',

        confidence:
            0.9,
    };
}


function createRecord(
    recordId:
        string,

    fields:
        readonly RecordFieldCandidate[],
): RecordCandidate {

    return {
        recordId,

        rootPath:
            `record:${recordId}`,

        fields,

        confidence:
            0.9,
    };
}


function createStructuredCollection(
    id:
        string,

    labels:
        readonly string[],
): CollectionCandidate {

    const records =
        Array.from(
            {
                length:
                    5,
            },

            (
                _,
                recordIndex,
            ) =>
                createRecord(
                    `${id}-${recordIndex}`,
                    labels.map(
                        (
                            label,
                            fieldIndex,
                        ) =>
                            createField(
                                `kv-label:${label.toLowerCase()}`,
                                `${label}-value-${recordIndex}`,
                                {
                                    label,

                                    source:
                                        'KEY_VALUE',
                                },
                            ),
                    ),
                ),
        );


    return {
        collectionId:
            id,

        parentPath:
            `parent:${id}`,

        records,

        schema:
            labels.map(
                label => ({
                    fieldKey:
                        `kv-label:${label.toLowerCase()}`,

                    label,

                    relativePath:
                        `slot:${label}`,

                    occurrenceCount:
                        records.length,

                    coverage:
                        1,
                }),
            ),

        confidence:
            0.9,
    };
}


function createSingleSlotCollection(
    id:
        string,
): CollectionCandidate {

    const records =
        Array.from(
            {
                length:
                    6,
            },

            (
                _,
                index,
            ) =>
                createRecord(
                    `${id}-${index}`,
                    [
                        createField(
                            'text:slot',
                            `Value ${index}`,
                            {
                                source:
                                    'TEXT_RELATION',
                            },
                        ),
                    ],
                ),
        );


    return {
        collectionId:
            id,

        parentPath:
            `parent:${id}`,

        records,

        schema: [
            {
                fieldKey:
                    'text:slot',

                relativePath:
                    'slot',

                occurrenceCount:
                    records.length,

                coverage:
                    1,
            },
        ],

        confidence:
            1,
    };
}


describe(
    'CollectionQualityRanker',
    () => {

        it(
            'ranks a multi-field structured collection above a one-slot repeated structure',
            () => {

                const strong =
                    createStructuredCollection(
                        'strong',
                        [
                            'Signal One',
                            'Signal Two',
                            'Signal Three',
                            'Signal Four',
                            'Signal Five',
                            'Signal Six',
                        ],
                    );


                const weak =
                    createSingleSlotCollection(
                        'weak',
                    );


                const ranker =
                    new CollectionQualityRanker();


                const ranked =
                    ranker.rank([
                        weak,
                        strong,
                    ]);


                expect(
                    ranked[0]
                        ?.collection
                        .collectionId,
                ).toBe(
                    'strong',
                );


                expect(
                    ranked[0]
                        ?.qualityScore,
                ).toBeGreaterThan(
                    ranked[1]
                        ?.qualityScore
                    ?? 0,
                );
            },
        );


        it(
            'gives empty collections a low quality score',
            () => {

                const empty:
                    CollectionCandidate = {

                    collectionId:
                        'empty',

                    parentPath:
                        'parent',

                    records: [
                        createRecord(
                            'a',
                            [],
                        ),
                        createRecord(
                            'b',
                            [],
                        ),
                        createRecord(
                            'c',
                            [],
                        ),
                    ],

                    schema:
                        [],

                    confidence:
                        1,
                };


                const ranker =
                    new CollectionQualityRanker();


                const result =
                    ranker.assess(
                        empty,
                    );


                expect(
                    result.metrics
                        .nonEmptyRecordRatio,
                ).toBe(
                    0,
                );


                expect(
                    result.metrics
                        .schemaBreadthScore,
                ).toBe(
                    0,
                );


                expect(
                    result.qualityScore,
                ).toBeLessThan(
                    0.4,
                );
            },
        );


        it(
            'does not depend on business vocabulary in labels',
            () => {

                const first =
                    createStructuredCollection(
                        'first',
                        [
                            'Alpha',
                            'Beta',
                            'Gamma',
                            'Delta',
                        ],
                    );


                const second =
                    createStructuredCollection(
                        'second',
                        [
                            'North',
                            'South',
                            'East',
                            'West',
                        ],
                    );


                const ranker =
                    new CollectionQualityRanker();


                const firstScore =
                    ranker.assess(
                        first,
                    ).qualityScore;


                const secondScore =
                    ranker.assess(
                        second,
                    ).qualityScore;


                expect(
                    firstScore,
                ).toBe(
                    secondScore,
                );
            },
        );


        it(
            'uses value variation as a small supporting signal',
            () => {

                const collection =
                    createStructuredCollection(
                        'variation',
                        [
                            'Alpha',
                            'Beta',
                            'Gamma',
                        ],
                    );


                const ranker =
                    new CollectionQualityRanker();


                const result =
                    ranker.assess(
                        collection,
                    );


                expect(
                    result.metrics
                        .valueVariationScore,
                ).toBe(
                    1,
                );


                expect(
                    result.metrics
                        .structuredEvidenceRatio,
                ).toBe(
                    1,
                );
            },
        );


        it(
    'ranks content evidence above equivalent control evidence',
    () => {

        const content =
            createStructuredCollection(
                'content',
                [
                    'Alpha',
                    'Beta',
                    'Gamma',
                ],
            );


        const controlRecords =
            content.records.map(
                (
                    record,
                    recordIndex,
                ) => ({
                    ...record,

                    recordId:
                        `control-${recordIndex}`,

                    fields:
                        record.fields.map(
                            field => ({
                                ...field,

                                interaction:
                                    'CONTROL' as const,
                            }),
                        ),
                }),
            );


        const control:
            CollectionCandidate = {

            ...content,

            collectionId:
                'control',

            parentPath:
                'parent:control',

            records:
                controlRecords,
        };


        const ranker =
            new CollectionQualityRanker();


        const contentResult =
            ranker.assess(
                content,
            );


        const controlResult =
            ranker.assess(
                control,
            );


        expect(
            contentResult.metrics
                .contentEvidenceRatio,
        ).toBe(
            1,
        );


        expect(
            controlResult.metrics
                .contentEvidenceRatio,
        ).toBe(
            0,
        );


        expect(
            contentResult.qualityScore,
        ).toBeGreaterThan(
            controlResult.qualityScore,
        );
    },
);

        it(
    'does not penalize link evidence like control evidence',
    () => {

        const base =
            createStructuredCollection(
                'base',
                [
                    'Alpha',
                    'Beta',
                    'Gamma',
                ],
            );


        const linked:
            CollectionCandidate = {

            ...base,

            collectionId:
                'linked',

            records:
                base.records.map(
                    (
                        record,
                        recordIndex,
                    ) => ({
                        ...record,

                        recordId:
                            `linked-${recordIndex}`,

                        fields:
                            record.fields.map(
                                field => ({
                                    ...field,

                                    interaction:
                                        'LINK' as const,
                                }),
                            ),
                    }),
                ),
        };


        const ranker =
            new CollectionQualityRanker();


        const result =
            ranker.assess(
                linked,
            );


        expect(
            result.metrics
                .contentEvidenceRatio,
        ).toBe(
            1,
        );
    },
);

        

        it(
            'preserves input order when quality scores are equal',
            () => {

                const first =
                    createStructuredCollection(
                        'first',
                        [
                            'A',
                            'B',
                            'C',
                        ],
                    );


                const second =
                    createStructuredCollection(
                        'second',
                        [
                            'D',
                            'E',
                            'F',
                        ],
                    );


                const ranker =
                    new CollectionQualityRanker();


                const ranked =
                    ranker.rank([
                        first,
                        second,
                    ]);


                expect(
                    ranked.map(
                        item =>
                            item.collection
                                .collectionId,
                    ),
                ).toEqual([
                    'first',
                    'second',
                ]);
            },
        );
    },
);