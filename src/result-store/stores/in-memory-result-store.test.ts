import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    ScrapeResult,
} from '../contracts/scrape-result.js';

import {
    InMemoryResultStore,
} from './in-memory-result-store.js';


function createResult(
    jobId:
        string,
): ScrapeResult {

    return {
        jobId,

        requestedUrl:
            'https://example.com/start',

        finalUrl:
            'https://example.com/final',

        quality:
            'FULL',

        fields: {
            title: {
                field:
                    'title',

                type:
                    'string',

                originalValue:
                    'Example Domain',

                value:
                    'Example Domain',

                confidence:
                    1,

                evidence: {
                    extractorId:
                        'meta',

                    source:
                        'META',

                    vocabulary:
                        'HTML_META',

                    location:
                        'title',
                },
            },
        },

        validation: {
            status:
                'VALID',

            invalidFields:
                [],

            missingFields:
                [],

            issues:
                [],

            warnings:
                [],
        },

        metadata: {
            structureTarget: {
                nodeId:
                    'home',

                label:
                    'Home',
            },
        },

        jobCreatedAt:
            '2026-08-29T06:00:00.000Z',

        completedAt:
            '2026-08-29T06:00:01.000Z',
    };
}


describe(
    'InMemoryResultStore',
    () => {

        it(
            'stores and retrieves a scrape result by logical job id',
            async () => {

                const store =
                    new InMemoryResultStore();


                const result =
                    createResult(
                        'job-1',
                    );


                await store.save(
                    result,
                );


                await expect(
                    store.getByJobId(
                        'job-1',
                    ),
                ).resolves.toEqual(
                    result,
                );
            },
        );


        it(
            'returns null when the job has no stored result',
            async () => {

                const store =
                    new InMemoryResultStore();


                await expect(
                    store.getByJobId(
                        'missing-job',
                    ),
                ).resolves.toBeNull();
            },
        );


        it(
            'upserts the result for the same logical job id',
            async () => {

                const store =
                    new InMemoryResultStore();


                const first =
                    createResult(
                        'job-1',
                    );


                const second =
                    createResult(
                        'job-1',
                    );


                second.quality =
                    'PARTIAL';


                second.validation.status =
                    'PARTIAL';


                second.validation.missingFields = [
                    'description',
                ];


                second.completedAt =
                    '2026-08-29T06:00:02.000Z';


                await store.save(
                    first,
                );


                await store.save(
                    second,
                );


                const stored =
                    await store.getByJobId(
                        'job-1',
                    );


                expect(
                    stored,
                ).toEqual(
                    second,
                );
            },
        );


        it(
            'uses defensive snapshots on save and read',
            async () => {

                const store =
                    new InMemoryResultStore();


                const original =
                    createResult(
                        'job-1',
                    );


                await store.save(
                    original,
                );


                original.fields.title.value =
                    'mutated-after-save';


                const firstRead =
                    await store.getByJobId(
                        'job-1',
                    );


                expect(
                    firstRead?.fields.title.value,
                ).toBe(
                    'Example Domain',
                );


                if (
                    firstRead !== null
                ) {

                    firstRead.fields.title.value =
                        'mutated-after-read';
                }


                const secondRead =
                    await store.getByJobId(
                        'job-1',
                    );


                expect(
                    secondRead?.fields.title.value,
                ).toBe(
                    'Example Domain',
                );
            },
        );


        it(
            'rejects a result with an empty logical job id',
            async () => {

                const store =
                    new InMemoryResultStore();


                const result =
                    createResult(
                        '   ',
                    );


                await expect(
                    store.save(
                        result,
                    ),
                ).rejects.toThrow(
                    'Scrape result requires a job id.',
                );
            },
        );
    },
);