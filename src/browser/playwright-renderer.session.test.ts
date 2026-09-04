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
} from '../browser-session/browser-session-manager.js';

import {
    PlaywrightRenderer,
} from './playwright-renderer.js';


describe(
    'PlaywrightRenderer managed browser sessions',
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


                            if (
                                url === '/first'
                            ) {

                                response.writeHead(
                                    200,
                                    {
                                        'content-type':
                                            'text/html; charset=utf-8',
                                    },
                                );


                                response.end(
                                    `
                                    <html>
                                        <head>
                                            <title>First page</title>
                                        </head>
                                        <body>
                                            <main>
                                                ${'First normal content. '.repeat(40)}
                                            </main>
                                        </body>
                                    </html>
                                    `,
                                );


                                return;
                            }


                            if (
                                url === '/second'
                            ) {

                                response.writeHead(
                                    200,
                                    {
                                        'content-type':
                                            'text/html; charset=utf-8',
                                    },
                                );


                                response.end(
                                    `
                                    <html>
                                        <head>
                                            <title>Second page</title>
                                        </head>
                                        <body>
                                            <main>
                                                ${'Second normal content. '.repeat(40)}
                                            </main>
                                        </body>
                                    </html>
                                    `,
                                );


                                return;
                            }


                            response.writeHead(
                                404,
                            );


                            response.end(
                                'Not Found',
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
                    address
                    === null
                    || typeof address
                        === 'string'
                ) {

                    throw new Error(
                        'Session renderer test server did not expose a TCP address.',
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
            'navigates with a managed session and leaves the same page alive',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
                    });


                try {

                    const session =
                        await manager.create();


                    const before =
                        await manager.acquire(
                            session.sessionId,
                        );


                    const renderer =
                        new PlaywrightRenderer({
                            sessionManager:
                                manager,
                        });


                    const result =
                        await renderer.render(
                            `${baseUrl}/first`,
                            {
                                settleTimeMs:
                                    0,

                                browserSession: {
                                    sessionId:
                                        session.sessionId,

                                    navigation:
                                        'NAVIGATE',
                                },
                            },
                        );


                    const after =
                        await manager.acquire(
                            session.sessionId,
                        );


                    expect(
                        result.html,
                    ).toContain(
                        'First normal content.',
                    );


                    expect(
                        after.page,
                    ).toBe(
                        before.page,
                    );


                    expect(
                        after.context,
                    ).toBe(
                        before.context,
                    );


                    expect(
                        after.page.isClosed(),
                    ).toBe(
                        false,
                    );

                } finally {

                    await manager.closeAll();
                }
            },
            20_000,
        );


        it(
            'reads the current retained page without navigating or refreshing it',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
                    });


                try {

                    const session =
                        await manager.create();


                    const resources =
                        await manager.acquire(
                            session.sessionId,
                        );


                    await resources.page.goto(
                        `${baseUrl}/first`,
                    );


                    await resources.page.evaluate(
                        () => {

                            document.body
                                .setAttribute(
                                    'data-manual-proof',
                                    'preserved',
                                );


                            const marker =
                                document.createElement(
                                    'div',
                                );


                            marker.id =
                                'manual-verification-proof';


                            marker.textContent =
                                'Manual state preserved';


                            document.body.append(
                                marker,
                            );
                        },
                    );


                    const renderer =
                        new PlaywrightRenderer({
                            sessionManager:
                                manager,
                        });


                    const result =
                        await renderer.render(
                            `${baseUrl}/second`,
                            {
                                settleTimeMs:
                                    0,

                                browserSession: {
                                    sessionId:
                                        session.sessionId,

                                    navigation:
                                        'CURRENT_PAGE',
                                },
                            },
                        );


                    expect(
                        result.finalUrl,
                    ).toBe(
                        `${baseUrl}/first`,
                    );


                    expect(
                        result.html,
                    ).toContain(
                        'manual-verification-proof',
                    );


                    expect(
                        result.html,
                    ).toContain(
                        'data-manual-proof="preserved"',
                    );


                    expect(
                        result.html,
                    ).not.toContain(
                        'Second normal content.',
                    );


                    const after =
                        await manager.acquire(
                            session.sessionId,
                        );


                    expect(
                        after.page,
                    ).toBe(
                        resources.page,
                    );


                    expect(
                        after.page.isClosed(),
                    ).toBe(
                        false,
                    );

                } finally {

                    await manager.closeAll();
                }
            },
            20_000,
        );


        it(
            'fails cleanly when a managed session id is unavailable',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
                    });


                const renderer =
                    new PlaywrightRenderer({
                        sessionManager:
                            manager,
                    });


                await expect(
                    renderer.render(
                        `${baseUrl}/first`,
                        {
                            browserSession: {
                                sessionId:
                                    'missing-session',
                            },
                        },
                    ),
                )
                    .rejects
                    .toMatchObject({
                        name:
                            'BrowserRenderError',

                        code:
                            'SESSION_UNAVAILABLE',
                    });


                await manager.closeAll();
            },
            20_000,
        );
    },
);
