import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    parseStructureScrapeRequest,
} from './structure-scrape-route.js';


describe(
    'parseStructureScrapeRequest',
    () => {

        it(
            'accepts generic selected targets and requested fields',
            () => {

                const result =
                    parseStructureScrapeRequest({
                        targets: [
                            {
                                nodeId:
                                    'node-1',

                                label:
                                    'Some Page',

                                url:
                                    'https://example.test/page',
                            },
                        ],

                        requestedFields: [
                            {
                                name:
                                    'heading',

                                type:
                                    'string',

                                description:
                                    'Primary visible heading',

                                aliases: [
                                    'title',
                                ],

                                paths: [
                                    '$.heading',
                                ],

                                required:
                                    true,
                            },
                        ],
                    });


                expect(
                    result,
                ).toEqual({
                    targets: [
                        {
                            nodeId:
                                'node-1',

                            label:
                                'Some Page',

                            url:
                                'https://example.test/page',
                        },
                    ],

                    requestedFields: [
                        {
                            name:
                                'heading',

                            type:
                                'string',

                            description:
                                'Primary visible heading',

                            aliases: [
                                'title',
                            ],

                            paths: [
                                '$.heading',
                            ],

                            required:
                                true,
                        },
                    ],
                });
            },
        );


        it(
            'rejects an empty target list',
            () => {

                expect(
                    () =>
                        parseStructureScrapeRequest({
                            targets:
                                [],

                            requestedFields: [
                                {
                                    name:
                                        'title',

                                    type:
                                        'string',
                                },
                            ],
                        }),
                ).toThrow(
                    'targets must contain at least one selected target.',
                );
            },
        );


        it(
            'rejects target URLs that are not HTTP(S)',
            () => {

                expect(
                    () =>
                        parseStructureScrapeRequest({
                            targets: [
                                {
                                    nodeId:
                                        'node-1',

                                    label:
                                        'Page',

                                    url:
                                        'file:///tmp/page.html',
                                },
                            ],

                            requestedFields: [
                                {
                                    name:
                                        'title',

                                    type:
                                        'string',
                                },
                            ],
                        }),
                ).toThrow(
                    'Target URLs must use HTTP(S).',
                );
            },
        );


        it(
            'rejects an unsupported requested field type',
            () => {

                expect(
                    () =>
                        parseStructureScrapeRequest({
                            targets: [
                                {
                                    nodeId:
                                        'node-1',

                                    label:
                                        'Page',

                                    url:
                                        'https://example.test/',
                                },
                            ],

                            requestedFields: [
                                {
                                    name:
                                        'title',

                                    type:
                                        'object',
                                },
                            ],
                        }),
                ).toThrow(
                    'requestedFields[0].type must be string, number, boolean, or array.',
                );
            },
        );


        it(
            'rejects duplicate structure node identities',
            () => {

                expect(
                    () =>
                        parseStructureScrapeRequest({
                            targets: [
                                {
                                    nodeId:
                                        'node-1',

                                    label:
                                        'First',

                                    url:
                                        'https://example.test/one',
                                },
                                {
                                    nodeId:
                                        'node-1',

                                    label:
                                        'Second',

                                    url:
                                        'https://example.test/two',
                                },
                            ],

                            requestedFields: [
                                {
                                    name:
                                        'title',

                                    type:
                                        'string',
                                },
                            ],
                        }),
                ).toThrow(
                    'Duplicate target nodeId: node-1',
                );
            },
        );
    },
);