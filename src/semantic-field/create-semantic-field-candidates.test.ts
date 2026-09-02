import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    UsefulFieldSuggestion,
} from '../structure-scraping/useful-field-curator.js';

import {
    createSemanticFieldCandidates,
} from './create-semantic-field-candidates.js';


describe(
    'createSemanticFieldCandidates',
    () => {

        it(
            'converts useful field suggestions without changing technical field identity',
            () => {

                const suggestions:
                    UsefulFieldSuggestion[] = [
                        {
                            fieldName:
                                'telephone',

                            type:
                                'string',

                            sampleValue:
                                '+91-120-6777777',

                            path:
                                'telephone',

                            source:
                                'JSON_LD',

                            vocabulary:
                                'SCHEMA_ORG',

                            extractorId:
                                'json-ld',

                            occurrenceCount:
                                1,

                            score:
                                0.98,

                            recommended:
                                true,
                        },
                    ];


                const result =
                    createSemanticFieldCandidates(
                        suggestions,
                    );


                expect(
                    result,
                ).toEqual([
                    {
                        candidateId:
                            'field-0',

                        fieldName:
                            'telephone',

                        sampleValue:
                            '+91-120-6777777',

                        type:
                            'string',

                        path:
                            'telephone',

                        source:
                            'JSON_LD',

                        vocabulary:
                            'SCHEMA_ORG',

                        extractorId:
                            'json-ld',
                    },
                ]);
            },
        );


        it(
            'creates deterministic correlation ids for multiple fields',
            () => {

                const suggestions =
                    [
                        {
                            fieldName:
                                'first',

                            type:
                                'string',

                            sampleValue:
                                'A',

                            path:
                                'first',

                            source:
                                'DOM',

                            vocabulary:
                                'HTML',

                            extractorId:
                                'dom',

                            occurrenceCount:
                                1,

                            score:
                                0.9,

                            recommended:
                                true,
                        },

                        {
                            fieldName:
                                'second',

                            type:
                                'number',

                            sampleValue:
                                '42',

                            path:
                                'second',

                            source:
                                'DOM',

                            vocabulary:
                                'HTML',

                            extractorId:
                                'dom',

                            occurrenceCount:
                                1,

                            score:
                                0.9,

                            recommended:
                                true,
                        },
                    ] as unknown as UsefulFieldSuggestion[];


                const result =
                    createSemanticFieldCandidates(
                        suggestions,
                    );


                expect(
                    result.map(
                        field =>
                            field.candidateId,
                    ),
                ).toEqual([
                    'field-0',
                    'field-1',
                ]);
            },
        );
    },
);