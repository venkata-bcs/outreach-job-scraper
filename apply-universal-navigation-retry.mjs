import fs from 'node:fs';
import path from 'node:path';

const root =
    process.cwd();


function filePath(
    relative,
) {

    return path.join(
        root,
        relative,
    );
}


function read(
    relative,
) {

    const full =
        filePath(
            relative,
        );


    if (
        !fs.existsSync(
            full,
        )
    ) {

        throw new Error(
            `Missing ${relative}. Run this from C:\\Users\\Vikas\\scraper.`,
        );
    }


    return fs.readFileSync(
        full,
        'utf8',
    )
        .replace(
            /\r\n/g,
            '\n',
        )
        .replace(
            /\r/g,
            '\n',
        );
}


function write(
    relative,
    content,
) {

    fs.writeFileSync(
        filePath(
            relative,
        ),
        content,
        'utf8',
    );
}


function replaceOnce(
    source,
    before,
    after,
    label,
) {

    const count =
        source.split(
            before,
        ).length - 1;


    if (
        count !== 1
    ) {

        throw new Error(
            `${label}: expected exactly one anchor, found ${count}. No unsafe patch applied.`,
        );
    }


    return source.replace(
        before,
        after,
    );
}


/* ========================================================================== */
/* 1. CREATE UNIVERSAL NAVIGATION ERROR POLICY                                */
/* ========================================================================== */

const policyFile =
    'src/browser/navigation-retry-policy.ts';


if (
    !fs.existsSync(
        filePath(
            policyFile,
        ),
    )
) {

    write(
        policyFile,
`/**
 * Universal browser-navigation retry policy.
 *
 * IMPORTANT:
 * - no domains
 * - no URL patterns
 * - no website names
 * - no selectors
 * - no access bypassing
 *
 * Only known transient browser transport failures are retryable.
 */

const RETRYABLE_NAVIGATION_ERROR_CODES =
    new Set<string>([
        'ERR_HTTP2_PROTOCOL_ERROR',
        'ERR_QUIC_PROTOCOL_ERROR',
        'ERR_CONNECTION_RESET',
        'ERR_CONNECTION_CLOSED',
        'ERR_CONNECTION_ABORTED',
        'ERR_EMPTY_RESPONSE',
        'ERR_NETWORK_CHANGED',
        'ERR_SOCKET_NOT_CONNECTED',
        'ERR_TIMED_OUT',
    ]);


export function getBrowserNavigationErrorCode(
    error:
        unknown,
): string | undefined {

    const message =
        error instanceof Error
            ? error.message
            : String(
                error
                ?? '',
            );


    const match =
        message.match(
            /net::(ERR_[A-Z0-9_]+)/u,
        );


    return match?.[1];
}


export function isRetryableBrowserNavigationError(
    error:
        unknown,
): boolean {

    const code =
        getBrowserNavigationErrorCode(
            error,
        );


    if (
        code === undefined
    ) {

        return false;
    }


    return RETRYABLE_NAVIGATION_ERROR_CODES.has(
        code,
    );
}
`,
    );
}


/* ========================================================================== */
/* 2. PATCH PLAYWRIGHT RENDERER                                               */
/* ========================================================================== */

const rendererFile =
    'src/browser/playwright-renderer.ts';

let renderer =
    read(
        rendererFile,
    );


/**
 * Add policy import.
 */
if (
    !renderer.includes(
        "from './navigation-retry-policy.js';",
    )
) {

    renderer =
        replaceOnce(
            renderer,
`import {
    NetworkEvidenceCollector,
} from './network-evidence-collector.js';
`,
`import {
    NetworkEvidenceCollector,
} from './network-evidence-collector.js';

import {
    getBrowserNavigationErrorCode,
    isRetryableBrowserNavigationError,
} from './navigation-retry-policy.js';
`,
            'navigation retry policy import',
        );
}


/**
 * Add bounded retry constants.
 *
 * 2 retries means:
 *
 * attempt 1 = normal navigation
 * attempt 2 = retry #1
 * attempt 3 = retry #2
 */
if (
    !renderer.includes(
        'MAX_NAVIGATION_RETRIES',
    )
) {

    renderer =
        replaceOnce(
            renderer,
`const MAX_SOFT_CONTINUATION_ACTIONS =
    2;
`,
`const MAX_SOFT_CONTINUATION_ACTIONS =
    2;


/**
 * Browser navigation recovery is intentionally small and bounded.
 *
 * Total possible attempts:
 *     1 initial + 2 retries = 3
 */
const MAX_NAVIGATION_RETRIES =
    2;


const NAVIGATION_RETRY_BASE_DELAY_MS =
    250;
`,
            'navigation retry constants',
        );
}


/**
 * Replace the single page.goto() with bounded transient recovery.
 */
if (
    !renderer.includes(
        '[Navigation Retry]',
    )
) {

    const oldNavigation =
`            if (
                sessionNavigation
                === 'NAVIGATE'
            ) {

                await page.goto(
                    url,
                    {
                        timeout:
                            timeoutMs,

                        waitUntil,
                    },
                );


                navigationCompleted =
                    true;
            }
`;


    const newNavigation =
`            if (
                sessionNavigation
                === 'NAVIGATE'
            ) {

                /**
                 * A page can be perfectly valid while the browser transport
                 * temporarily fails during navigation.
                 *
                 * Example failure classes:
                 *
                 *     HTTP/2 stream/protocol interruption
                 *     connection reset/closed
                 *     empty response
                 *     temporary network transition
                 *
                 * Retry ONLY those structurally classified transient errors.
                 *
                 * We do NOT retry:
                 *
                 *     access-denied pages
                 *     CAPTCHA/login challenges
                 *     certificate failures
                 *     invalid URLs
                 *     DNS/name errors
                 *     arbitrary browser errors
                 *     Playwright timeout errors
                 */
                for (
                    let navigationAttempt =
                        0;

                    navigationAttempt
                        <= MAX_NAVIGATION_RETRIES;

                    navigationAttempt +=
                        1
                ) {

                    try {

                        await page.goto(
                            url,
                            {
                                timeout:
                                    timeoutMs,

                                waitUntil,
                            },
                        );


                        navigationCompleted =
                            true;


                        break;

                    } catch (
                        navigationError
                    ) {

                        const retryable =
                            !(
                                navigationError
                                instanceof playwrightErrors.TimeoutError
                            )
                            && isRetryableBrowserNavigationError(
                                navigationError,
                            );


                        const retriesRemaining =
                            navigationAttempt
                            < MAX_NAVIGATION_RETRIES;


                        if (
                            !retryable
                            || !retriesRemaining
                        ) {

                            throw navigationError;
                        }


                        const errorCode =
                            getBrowserNavigationErrorCode(
                                navigationError,
                            )
                            ?? 'UNKNOWN_TRANSIENT_ERROR';


                        const retryNumber =
                            navigationAttempt
                            + 1;


                        console.warn(
                            '[Navigation Retry] '
                            + \`Transient browser transport failure \${errorCode}. \`
                            + \`Retry \${retryNumber}/\${MAX_NAVIGATION_RETRIES}.\`,
                        );


                        /**
                         * Do not allow partial evidence from the failed
                         * navigation attempt to contaminate the successful
                         * navigation attempt.
                         */
                        networkCollector.stop();


                        await networkCollector
                            .drain();


                        networkCollector =
                            new NetworkEvidenceCollector(
                                options.network,
                            );


                        networkCollector.attach(
                            page,
                        );


                        /**
                         * A failed partial navigation may have emitted a
                         * document response. Reset status before retry so
                         * final evidence belongs to the successful attempt.
                         */
                        documentStatusCode =
                            200;


                        const retryDelayMs =
                            NAVIGATION_RETRY_BASE_DELAY_MS
                            * retryNumber;


                        await page.waitForTimeout(
                            retryDelayMs,
                        );
                    }
                }
            }
`;


    renderer =
        replaceOnce(
            renderer,
            oldNavigation,
            newNavigation,
            'single page.goto navigation block',
        );
}


write(
    rendererFile,
    renderer,
);


/* ========================================================================== */
/* 3. CREATE POLICY TESTS                                                     */
/* ========================================================================== */

const policyTestFile =
    'src/browser/navigation-retry-policy.test.ts';


if (
    !fs.existsSync(
        filePath(
            policyTestFile,
        ),
    )
) {

    write(
        policyTestFile,
`import {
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
`,
    );
}


/* ========================================================================== */
/* 4. FINAL SANITY CHECKS                                                     */
/* ========================================================================== */

const finalRenderer =
    read(
        rendererFile,
    );


if (
    !finalRenderer.includes(
        'isRetryableBrowserNavigationError',
    )
) {

    throw new Error(
        'Sanity check failed: retry policy is not wired into PlaywrightRenderer.',
    );
}


if (
    !finalRenderer.includes(
        'MAX_NAVIGATION_RETRIES',
    )
) {

    throw new Error(
        'Sanity check failed: bounded retry constant missing.',
    );
}


if (
    !finalRenderer.includes(
        '[Navigation Retry]',
    )
) {

    throw new Error(
        'Sanity check failed: navigation recovery block missing.',
    );
}


if (
    !fs.existsSync(
        filePath(
            policyTestFile,
        ),
    )
) {

    throw new Error(
        'Sanity check failed: navigation retry tests missing.',
    );
}


console.log('');
console.log(
    '[Universal Navigation Retry] Applied successfully.',
);
console.log('');

console.log(
    'Behavior:',
);

console.log(
    '- normal navigation still uses page.goto() once',
);

console.log(
    '- transient browser transport failures may retry up to 2 times',
);

console.log(
    '- ERR_HTTP2_PROTOCOL_ERROR is retryable',
);

console.log(
    '- network evidence is reset between failed attempts',
);

console.log(
    '- Playwright timeout behavior remains unchanged',
);

console.log(
    '- access/CAPTCHA/login handling remains unchanged',
);

console.log(
    '- no website/domain-specific logic added',
);

console.log(
    '- no OpenRouter/AI usage',
);

console.log('');