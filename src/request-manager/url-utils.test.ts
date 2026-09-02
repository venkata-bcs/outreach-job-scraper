import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    createRequestedFieldsFingerprint,
    createScrapeJobDeduplicationKey,
} from './url-utils.js';

import type {
    RequestedField,
} from '../core/contracts/scrape-job.js';


const URL =
    'https://example.com/page';


const WINDOW_MS =
    30_000;


const NOW_MS =
    1_800_000_000_000;


function field(
    overrides:
        Partial<RequestedField> = {},
): RequestedField {

    return {
        name:
            'title',

        type:
            'string',

        ...overrides,
    };
}


describe(
    'requested-field deduplication',
    () => {

        it(
            'creates the same fingerprint for the same requested schema',
            () => {

                const first =
                    createRequestedFieldsFingerprint(
                        [
                            field(),
                        ],
                    );


                const second =
                    createRequestedFieldsFingerprint(
                        [
                            field(),
                        ],
                    );


                expect(
                    first,
                ).toBe(
                    second,
                );
            },
        );


        it(
            'creates different fingerprints for different field names',
            () => {

                const title =
                    createRequestedFieldsFingerprint(
                        [
                            field({
                                name:
                                    'title',
                            }),
                        ],
                    );


                const price =
                    createRequestedFieldsFingerprint(
                        [
                            field({
                                name:
                                    'price',
                            }),
                        ],
                    );


                expect(
                    title,
                ).not.toBe(
                    price,
                );
            },
        );


        it(
            'creates different fingerprints for different field types',
            () => {

                const stringField =
                    createRequestedFieldsFingerprint(
                        [
                            field({
                                type:
                                    'string',
                            }),
                        ],
                    );


                const numberField =
                    createRequestedFieldsFingerprint(
                        [
                            field({
                                type:
                                    'number',
                            }),
                        ],
                    );


                expect(
                    stringField,
                ).not.toBe(
                    numberField,
                );
            },
        );


        it(
            'creates different fingerprints when required semantics change',
            () => {

                const optional =
                    createRequestedFieldsFingerprint(
                        [
                            field({
                                required:
                                    false,
                            }),
                        ],
                    );


                const required =
                    createRequestedFieldsFingerprint(
                        [
                            field({
                                required:
                                    true,
                            }),
                        ],
                    );


                expect(
                    optional,
                ).not.toBe(
                    required,
                );
            },
        );


        it(
            'deduplicates the same URL and same schema inside one time bucket',
            () => {

                const requestedFields = [
                    field(),
                ];


                const first =
                    createScrapeJobDeduplicationKey(
                        URL,
                        requestedFields,
                        WINDOW_MS,
                        false,
                        NOW_MS,
                    );


                const second =
                    createScrapeJobDeduplicationKey(
                        URL,
                        requestedFields,
                        WINDOW_MS,
                        false,
                        NOW_MS,
                    );


                expect(
                    first,
                ).toBe(
                    second,
                );
            },
        );


        it(
            'does not deduplicate different requested schemas for the same URL',
            () => {

                const titleJob =
                    createScrapeJobDeduplicationKey(
                        URL,
                        [
                            field({
                                name:
                                    'title',
                            }),
                        ],
                        WINDOW_MS,
                        false,
                        NOW_MS,
                    );


                const priceJob =
                    createScrapeJobDeduplicationKey(
                        URL,
                        [
                            field({
                                name:
                                    'price',

                                type:
                                    'number',
                            }),
                        ],
                        WINDOW_MS,
                        false,
                        NOW_MS,
                    );


                expect(
                    titleJob,
                ).not.toBe(
                    priceJob,
                );
            },
        );


        it(
            'forceRefresh always creates a fresh queue identity',
            () => {

                const requestedFields = [
                    field(),
                ];


                const first =
                    createScrapeJobDeduplicationKey(
                        URL,
                        requestedFields,
                        WINDOW_MS,
                        true,
                        NOW_MS,
                    );


                const second =
                    createScrapeJobDeduplicationKey(
                        URL,
                        requestedFields,
                        WINDOW_MS,
                        true,
                        NOW_MS,
                    );


                expect(
                    first,
                ).not.toBe(
                    second,
                );
            },
        );
    },
);