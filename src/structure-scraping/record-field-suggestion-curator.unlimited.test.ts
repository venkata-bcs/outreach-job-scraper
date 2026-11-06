import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    CollectionCandidate,
} from '../record-discovery/contracts/record-discovery.js';

import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';


describe(
    'RecordFieldSuggestionCurator unlimited user choices',
    () => {

        it(
            'does not truncate usable deterministic fields at 20',
            () => {

                const fieldCount =
                    25;


                const schema =
                    Array.from(
                        {
                            length:
                                fieldCount,
                        },
                        (
                            _,
                            index,
                        ) => ({
                            fieldKey:
                                `field-${index}`,

                            label:
                                `Field ${index}`,

                            relativePath:
                                `.field-${index}`,

                            occurrenceCount:
                                2,

                            coverage:
                                1,
                        }),
                    );


                const records =
                    [
                        0,
                        1,
                    ]
                        .map(
                            recordIndex => ({
                                recordId:
                                    `record-${recordIndex}`,

                                rootPath:
                                    `.record-${recordIndex}`,

                                confidence:
                                    0.95,

                                fields:
                                    schema.map(
                                        (
                                            field,
                                            fieldIndex,
                                        ) => ({
                                            fieldKey:
                                                field.fieldKey,

                                            label:
                                                field.label,

                                            value:
                                                `record-${recordIndex}-value-${fieldIndex}`,

                                            relativePath:
                                                field.relativePath,

                                            source:
                                                'REPEATED_SLOT' as const,

                                            interaction:
                                                'CONTENT' as const,

                                            confidence:
                                                0.9,
                                        }),
                                    ),
                            }),
                        );


                const collection:
                    CollectionCandidate = {

                    collectionId:
                        'collection-many-fields',

                    parentPath:
                        'main',

                    confidence:
                        0.95,

                    schema,

                    records,
                };


                const suggestions =
                    new RecordFieldSuggestionCurator()
                        .curate(
                            collection,
                        );


                expect(
                    suggestions.length,
                ).toBe(
                    fieldCount,
                );


                expect(
                    suggestions.length,
                ).toBeGreaterThan(
                    20,
                );
            },
        );
    },
);
