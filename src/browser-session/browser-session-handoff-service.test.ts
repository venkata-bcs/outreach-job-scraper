import {
    createServer,
    type Server,
} from 'node:http';

import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';

import {
    BrowserSessionManager,
} from './browser-session-manager.js';

import {
    BrowserSessionHandoffService,
} from './browser-session-handoff-service.js';


describe(
    'BrowserSessionHandoffService',
    () => {

        let server:
            Server;

        let baseUrl:
            string;


        beforeAll(
            async () => {

                server =
                    createServer(
                        (
                            request,
                            response,
                        ) => {

                            const url =
                                request.url
                                ?? '/';


                            response.writeHead(
                                200,
                                {
                                    'content-type':
                                        'text/html; charset=utf-8',
                                },
                            );


                            if (
                                url === '/captcha'
                            ) {

                                response.end(
                                    `
                                    <html>
                                        <body>
                                            <main>
                                                <div class="g-recaptcha"></div>
                                                <button type="button">
                                                    Continue
                                                </button>
                                            </main>
                                        </body>
                                    </html>
                                    `,
                                );


                                return;
                            }


                            response.end(
                                `
                                <html>
                                    <head>
                                        <title>Usable</title>
                                    </head>
                                    <body>
                                        <main>
                                            ${'Meaningful usable content. '.repeat(45)}
                                        </main>
                                    </body>
                                </html>
                                `,
                            );
                        },
                    );


                await new Promise<void>(
                    (
                        resolve,
                        reject,
                    ) => {

                        server.once(
                            'error',
                            reject,
                        );


                        server.listen(
                            0,
                            '127.0.0.1',
                            () => {

                                server.off(
                                    'error',
                                    reject,
                                );


                                resolve();
                            },
                        );
                    },
                );


                const address =
                    server.address();


                if (
                    address === null
                    || typeof address
                        === 'string'
                ) {

                    throw new Error(
                        'Handoff test server did not expose a TCP address.',
                    );
                }


                baseUrl =
                    `http://127.0.0.1:${address.port}`;
            },
        );


        afterAll(
            async () => {

                server.closeAllConnections();


                await new Promise<void>(
                    (
                        resolve,
                        reject,
                    ) => {

                        server.close(
                            error => {

                                if (
                                    error
                                ) {

                                    reject(
                                        error,
                                    );


                                    return;
                                }


                                resolve();
                            },
                        );
                    },
                );
            },
        );


        it(
            'keeps a CAPTCHA session alive for manual user action without solving it',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
                    });


                const service =
                    new BrowserSessionHandoffService(
                        manager,
                    );


                try {

                    const result =
                        await service.start(
                            `${baseUrl}/captcha`,
                        );


                    expect(
                        result.pageState,
                    ).toBe(
                        'CAPTCHA',
                    );


                    expect(
                        result.evaluation,
                    ).toMatchObject({
                        decision:
                            'USER_ACTION_REQUIRED',

                        reason:
                            'CAPTCHA',

                        action:
                            'CAPTCHA',
                    });


                    const resources =
                        await manager.acquire(
                            result.sessionId,
                        );


                    expect(
                        resources.page.isClosed(),
                    ).toBe(
                        false,
                    );


                    expect(
                        await resources.page.content(),
                    ).toContain(
                        'g-recaptcha',
                    );

                } finally {

                    await service.closeAll();
                }
            },
            20_000,
        );


        it(
            'resumes the exact current page after manual state changes without refreshing',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
                    });


                const service =
                    new BrowserSessionHandoffService(
                        manager,
                    );


                try {

                    const initial =
                        await service.start(
                            `${baseUrl}/captcha`,
                        );


                    const resources =
                        await manager.acquire(
                            initial.sessionId,
                        );


                    /**
                     * Simulate the result of a human completing the challenge.
                     * We deliberately mutate the same page rather than teaching
                     * the product how to solve any challenge.
                     */
                    await resources.page.setContent(
                        `
                        <html>
                            <head>
                                <title>Verified</title>
                            </head>
                            <body>
                                <main>
                                    ${'Verified normal content. '.repeat(45)}
                                </main>
                            </body>
                        </html>
                        `,
                    );


                    const resumed =
                        await service.resume(
                            initial.sessionId,
                        );


                    expect(
                        resumed.evaluation.decision,
                    ).toBe(
                        'ALLOW',
                    );


                    expect(
                        resumed.pageState,
                    ).toBe(
                        'NORMAL_CONTENT',
                    );


                    const after =
                        await manager.acquire(
                            initial.sessionId,
                        );


                    expect(
                        after.page,
                    ).toBe(
                        resources.page,
                    );


                    expect(
                        await after.page.content(),
                    ).toContain(
                        'Verified normal content.',
                    );

                } finally {

                    await service.closeAll();
                }
            },
            20_000,
        );


        it(
            'returns ALLOW when the interactive browser reaches normal content immediately',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
            });


                const service =
                    new BrowserSessionHandoffService(
                        manager,
                    );


                try {

                    const result =
                        await service.start(
                            `${baseUrl}/normal`,
                        );


                    expect(
                        result.pageState,
                    ).toBe(
                        'NORMAL_CONTENT',
                    );


                    expect(
                        result.evaluation.decision,
                    ).toBe(
                        'ALLOW',
                    );

                } finally {

                    await service.closeAll();
                }
            },
            20_000,
        );
    },
);
