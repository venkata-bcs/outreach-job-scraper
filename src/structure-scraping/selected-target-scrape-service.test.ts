import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    RequestedField,
} from '../core/contracts/scrape-job.js';

import {
    SelectedTargetScrapeService,
    type ScrapeEnqueuePort,
} from './selected-target-scrape-service.js';


const requestedFields:
    RequestedField[] = [

        {
            name:
                'title',

            type:
                'string',

            required:
                true,
        },
    ];


function createPort(
    enqueue:
        ScrapeEnqueuePort[
            'enqueue'
        ],
): ScrapeEnqueuePort {

    return {
        enqueue,
    };
}


describe(
    'SelectedTargetScrapeService',
    () => {

        it(
            'maps a selected target into one scraper enqueue request',
            async () => {

                const enqueue =
                    vi.fn<
                        ScrapeEnqueuePort[
                            'enqueue'
                        ]
                    >()
                        .mockResolvedValue({

                            jobId:
                                'job-1',

                            requestId:
                                'request-1',

                            url:
                                'https://example.test/page',

                            duplicate:
                                false,

                            alreadyHandled:
                                false,
                        });


                const service =
                    new SelectedTargetScrapeService(
                        createPort(
                            enqueue,
                        ),
                    );


                const result =
                    await service.submit({

                        targets: [
                            {
                                nodeId:
                                    'node-1',

                                label:
                                    'Page One',

                                url:
                                    'https://example.test/page',
                            },
                        ],

                        requestedFields,
                    });


                expect(
                    enqueue,
                ).toHaveBeenCalledOnce();


                expect(
                    enqueue,
                ).toHaveBeenCalledWith({

                    url:
                        'https://example.test/page',

                    requestedFields,

                    metadata: {

                        structureTarget: {

                            nodeId:
                                'node-1',

                            label:
                                'Page One',
                        },
                    },
                });


                expect(
                    result.failed,
                ).toEqual(
                    [],
                );


                expect(
                    result.submitted,
                ).toEqual([
                    {
                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Page One',

                            url:
                                'https://example.test/page',
                        },

                        jobId:
                            'job-1',

                        requestId:
                            'request-1',

                        url:
                            'https://example.test/page',

                        duplicate:
                            false,

                        alreadyHandled:
                            false,
                    },
                ]);
            },
        );


        it(
            'submits multiple selected targets in order',
            async () => {

                const enqueue =
                    vi.fn<
                        ScrapeEnqueuePort[
                            'enqueue'
                        ]
                    >()
                        .mockResolvedValueOnce({

                            jobId:
                                'job-1',

                            requestId:
                                'request-1',

                            url:
                                'https://example.test/one',

                            duplicate:
                                false,

                            alreadyHandled:
                                false,
                        })
                        .mockResolvedValueOnce({

                            jobId:
                                'job-2',

                            requestId:
                                'request-2',

                            url:
                                'https://example.test/two',

                            duplicate:
                                false,

                            alreadyHandled:
                                false,
                        });


                const service =
                    new SelectedTargetScrapeService(
                        createPort(
                            enqueue,
                        ),
                    );


                const result =
                    await service.submit({

                        targets: [
                            {
                                nodeId:
                                    'node-1',

                                label:
                                    'One',

                                url:
                                    'https://example.test/one',
                            },
                            {
                                nodeId:
                                    'node-2',

                                label:
                                    'Two',

                                url:
                                    'https://example.test/two',
                            },
                        ],

                        requestedFields,
                    });


                expect(
                    enqueue,
                ).toHaveBeenCalledTimes(
                    2,
                );


                expect(
                    result.submitted.map(
                        item =>
                            item.target.nodeId,
                    ),
                ).toEqual([
                    'node-1',
                    'node-2',
                ]);


                expect(
                    result.failed,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'records one target failure and continues submitting the remaining targets',
            async () => {

                const enqueue =
                    vi.fn<
                        ScrapeEnqueuePort[
                            'enqueue'
                        ]
                    >()
                        .mockRejectedValueOnce(
                            new Error(
                                'Invalid target URL.',
                            ),
                        )
                        .mockResolvedValueOnce({

                            jobId:
                                'job-2',

                            requestId:
                                'request-2',

                            url:
                                'https://example.test/good',

                            duplicate:
                                false,

                            alreadyHandled:
                                false,
                        });


                const service =
                    new SelectedTargetScrapeService(
                        createPort(
                            enqueue,
                        ),
                    );


                const result =
                    await service.submit({

                        targets: [
                            {
                                nodeId:
                                    'bad-node',

                                label:
                                    'Bad',

                                url:
                                    'invalid-url',
                            },
                            {
                                nodeId:
                                    'good-node',

                                label:
                                    'Good',

                                url:
                                    'https://example.test/good',
                            },
                        ],

                        requestedFields,
                    });


                expect(
                    enqueue,
                ).toHaveBeenCalledTimes(
                    2,
                );


                expect(
                    result.failed,
                ).toEqual([
                    {
                        target: {
                            nodeId:
                                'bad-node',

                            label:
                                'Bad',

                            url:
                                'invalid-url',
                        },

                        error:
                            'Invalid target URL.',
                    },
                ]);


                expect(
                    result.submitted,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.submitted[0]
                        ?.target
                        .nodeId,
                ).toBe(
                    'good-node',
                );
            },
        );


        it(
            'preserves duplicate information returned by RequestManager',
            async () => {

                const enqueue =
                    vi.fn<
                        ScrapeEnqueuePort[
                            'enqueue'
                        ]
                    >()
                        .mockResolvedValue({

                            jobId:
                                'existing-job',

                            requestId:
                                'existing-request',

                            url:
                                'https://example.test/page',

                            duplicate:
                                true,

                            alreadyHandled:
                                true,
                        });


                const service =
                    new SelectedTargetScrapeService(
                        createPort(
                            enqueue,
                        ),
                    );


                const result =
                    await service.submit({

                        targets: [
                            {
                                nodeId:
                                    'node-1',

                                label:
                                    'Page',

                                url:
                                    'https://example.test/page',
                            },
                        ],

                        requestedFields,
                    });


                expect(
                    result.submitted[0]
                        ?.duplicate,
                ).toBe(
                    true,
                );


                expect(
                    result.submitted[0]
                        ?.alreadyHandled,
                ).toBe(
                    true,
                );
            },
        );
    },
);