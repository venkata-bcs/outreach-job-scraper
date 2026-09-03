import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    parseStructureAnalyzeRequest,
} from './structure-analyze-route.js';


describe(
    'parseStructureAnalyzeRequest',
    () => {

        it(
            'accepts a valid selected structure target',
            () => {

                expect(
                    parseStructureAnalyzeRequest({
                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Home',

                            url:
                                'https://example.test/',
                        },
                    }),
                ).toEqual({
                    nodeId:
                        'node-1',

                    label:
                        'Home',

                    url:
                        'https://example.test/',
                });
            },
        );


        it(
            'passes through the explicit developer diagnostics flag',
            () => {

                expect(
                    parseStructureAnalyzeRequest({
                        debug:
                            true,

                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Home',

                            url:
                                'https://example.test/',
                        },
                    }),
                ).toEqual({
                    nodeId:
                        'node-1',

                    label:
                        'Home',

                    url:
                        'https://example.test/',

                    debug:
                        true,
                });
            },
        );


        it(
            'rejects a missing target',
            () => {

                expect(
                    () =>
                        parseStructureAnalyzeRequest(
                            {},
                        ),
                ).toThrow(
                    'target is required.',
                );
            },
        );


        it(
            'rejects a missing node identity',
            () => {

                expect(
                    () =>
                        parseStructureAnalyzeRequest({
                            target: {
                                label:
                                    'Home',

                                url:
                                    'https://example.test/',
                            },
                        }),
                ).toThrow(
                    'target.nodeId is required.',
                );
            },
        );


        it(
            'rejects malformed target URLs',
            () => {

                expect(
                    () =>
                        parseStructureAnalyzeRequest({
                            target: {
                                nodeId:
                                    'node-1',

                                label:
                                    'Home',

                                url:
                                    'not a url',
                            },
                        }),
                ).toThrow(
                    'Invalid target URL: not a url',
                );
            },
        );


        it(
            'rejects target URLs outside HTTP(S)',
            () => {

                expect(
                    () =>
                        parseStructureAnalyzeRequest({
                            target: {
                                nodeId:
                                    'node-1',

                                label:
                                    'Home',

                                url:
                                    'file:///tmp/test.html',
                            },
                        }),
                ).toThrow(
                    'target.url must use HTTP(S).',
                );
            },
        );
    },
);