import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    CollectionCandidate,
} from '../record-discovery/contracts/record-discovery.js';

import {
    buildTargetRecordRows,
} from './target-record-row.js';


describe(
    'buildTargetRecordRows',
    () => {

        it(
            'keeps every detected record and maps actual values by technical field identity',
            () => {

                const collection:
                    CollectionCandidate = {

                    collectionId:
                        'collection-1',

                    parentPath:
                        'main',

                    confidence:
                        0.95,

                    schema: [
                        {
                            fieldKey:
                                'field-title',

                            relativePath:
                                'h2',

                            occurrenceCount:
                                2,

                            coverage:
                                1,
                        },
                        {
                            fieldKey:
                                'field-location',

                            relativePath:
                                '.location',

                            occurrenceCount:
                                1,

                            coverage:
                                0.5,
                        },
                    ],

                    records: [
                        {
                            recordId:
                                'record-1',

                            rootPath:
                                '.record:nth(1)',

                            confidence:
                                0.9,

                            fields: [
                                {
                                    fieldKey:
                                        'field-title',

                                    value:
                                        'First value',

                                    relativePath:
                                        'h2',

                                    source:
                                        'REPEATED_SLOT',

                                    interaction:
                                        'CONTENT',

                                    confidence:
                                        0.9,
                                },
                                {
                                    fieldKey:
                                        'field-location',

                                    value:
                                        'First location',

                                    relativePath:
                                        '.location',

                                    source:
                                        'REPEATED_SLOT',

                                    interaction:
                                        'CONTENT',

                                    confidence:
                                        0.9,
                                },
                            ],
                        },
                        {
                            recordId:
                                'record-2',

                            rootPath:
                                '.record:nth(2)',

                            confidence:
                                0.9,

                            fields: [
                                {
                                    fieldKey:
                                        'field-title',

                                    value:
                                        'Second value',

                                    relativePath:
                                        'h2',

                                    source:
                                        'REPEATED_SLOT',

                                    interaction:
                                        'CONTENT',

                                    confidence:
                                        0.9,
                                },
                            ],
                        },
                    ],
                };


                expect(
                    buildTargetRecordRows(
                        collection,
                    ),
                ).toEqual([
                    {
                        recordId:
                            'record-1',

                        values: {
                            'field-title':
                                'First value',

                            'field-location':
                                'First location',
                        },
                    },
                    {
                        recordId:
                            'record-2',

                        values: {
                            'field-title':
                                'Second value',
                        },
                    },
                ]);
            },
        );


        it(
            'joins multiple actual values for one field without dropping the record',
            () => {

                const collection:
                    CollectionCandidate = {

                    collectionId:
                        'collection-2',

                    parentPath:
                        'main',

                    confidence:
                        0.9,

                    schema: [
                        {
                            fieldKey:
                                'field-tags',

                            relativePath:
                                '.tag',

                            occurrenceCount:
                                2,

                            coverage:
                                1,
                        },
                    ],

                    records: [
                        {
                            recordId:
                                'record-1',

                            rootPath:
                                '.record',

                            confidence:
                                0.9,

                            fields: [
                                {
                                    fieldKey:
                                        'field-tags',

                                    value:
                                        'Alpha',

                                    relativePath:
                                        '.tag:nth(1)',

                                    source:
                                        'REPEATED_SLOT',

                                    confidence:
                                        0.9,
                                },
                                {
                                    fieldKey:
                                        'field-tags',

                                    value:
                                        'Beta',

                                    relativePath:
                                        '.tag:nth(2)',

                                    source:
                                        'REPEATED_SLOT',

                                    confidence:
                                        0.9,
                                },
                            ],
                        },
                    ],
                };


                expect(
                    buildTargetRecordRows(
                        collection,
                    )[0]
                        ?.values[
                            'field-tags'
                        ],
                ).toBe(
                    'Alpha | Beta',
                );
            },
        );
    },
);
