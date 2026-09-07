import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    parseStructureAnalyzeRequest,
} from './structure-analyze-route.js';


describe(
    'structure analyze route browser session',
    () => {

        it(
            'preserves an optional browser session id',
            () => {

                const result =
                    parseStructureAnalyzeRequest({
                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Example',

                            url:
                                'https://example.test/',
                        },

                        sessionId:
                            'session-123',
                    });


                expect(
                    result.browserSessionId,
                ).toBe(
                    'session-123',
                );
            },
        );


        it(
            'keeps historical requests sessionless',
            () => {

                const result =
                    parseStructureAnalyzeRequest({
                        target: {
                            nodeId:
                                'node-1',

                            label:
                                'Example',

                            url:
                                'https://example.test/',
                        },
                    });


                expect(
                    result.browserSessionId,
                ).toBeUndefined();
            },
        );
    },
);
