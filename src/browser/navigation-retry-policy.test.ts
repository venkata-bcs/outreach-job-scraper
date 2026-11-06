import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    getBrowserNavigationErrorCode,
    isRetryableBrowserNavigationError,
} from './navigation-retry-policy.js';


describe(
    'navigation retry policy',
    () => {

        it(
            'recognizes an HTTP/2 protocol interruption as retryable',
            () => {

                const error =
                    new Error(
                        'page.goto: net::ERR_HTTP2_PROTOCOL_ERROR at https://example.invalid/',
                    );


                expect(
                    getBrowserNavigationErrorCode(
                        error,
                    ),
                ).toBe(
                    'ERR_HTTP2_PROTOCOL_ERROR',
                );


                expect(
                    isRetryableBrowserNavigationError(
                        error,
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'recognizes a connection reset as retryable',
            () => {

                expect(
                    isRetryableBrowserNavigationError(
                        new Error(
                            'page.goto: net::ERR_CONNECTION_RESET',
                        ),
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'recognizes an empty response as retryable',
            () => {

                expect(
                    isRetryableBrowserNavigationError(
                        new Error(
                            'page.goto: net::ERR_EMPTY_RESPONSE',
                        ),
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'does not retry DNS/name resolution failures',
            () => {

                expect(
                    isRetryableBrowserNavigationError(
                        new Error(
                            'page.goto: net::ERR_NAME_NOT_RESOLVED',
                        ),
                    ),
                ).toBe(
                    false,
                );
            },
        );


        it(
            'does not retry certificate failures',
            () => {

                expect(
                    isRetryableBrowserNavigationError(
                        new Error(
                            'page.goto: net::ERR_CERT_AUTHORITY_INVALID',
                        ),
                    ),
                ).toBe(
                    false,
                );
            },
        );


        it(
            'does not retry arbitrary browser failures',
            () => {

                expect(
                    isRetryableBrowserNavigationError(
                        new Error(
                            'Unexpected browser failure',
                        ),
                    ),
                ).toBe(
                    false,
                );
            },
        );
    },
);
