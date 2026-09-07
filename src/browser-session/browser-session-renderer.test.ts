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
    BrowserSessionRenderer,
} from './browser-session-renderer.js';

import {
    PlaywrightRenderer,
} from '../browser/playwright-renderer.js';


describe(
    'BrowserSessionRenderer',
    () => {

        let server:
            Server;

        let baseUrl:
            string;

        let rootRequests =
            0;

        let childSawSessionCookie =
            false;


        beforeAll(
            async () => {

                server =
                    createServer(
                        (
                            request,
                            response,
                        ) => {

                            if (
                                request.url
                                === '/root'
                            ) {

                                rootRequests +=
                                    1;


                                response.writeHead(
                                    200,
                                    {
                                        'content-type':
                                            'text/html; charset=utf-8',
                                    },
                                );


                                response.end(
                                    '<main>Original root</main>',
                                );


                                return;
                            }


                            const cookie =
                                request.headers.cookie
                                ?? '';


                            childSawSessionCookie =
                                cookie.includes(
                                    'session-proof=yes',
                                );


                            response.writeHead(
                                200,
                                {
                                    'content-type':
                                        'text/html; charset=utf-8',
                                },
                            );


                            response.end(
                                `<main>${'Child content. '.repeat(50)}</main>`,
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
                        'BrowserSessionRenderer test server did not expose a TCP address.',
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
            'keeps the verified current page for the first render and reuses the same context for later navigation',
            async () => {

                rootRequests =
                    0;

                childSawSessionCookie =
                    false;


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
                        `${baseUrl}/root`,
                    );


                    expect(
                        rootRequests,
                    ).toBe(
                        1,
                    );


                    await resources.context.addCookies([
                        {
                            name:
                                'session-proof',

                            value:
                                'yes',

                            url:
                                baseUrl,
                        },
                    ]);


                    await resources.page.setContent(
                        `<main>${'User-confirmed root content. '.repeat(50)}</main>`,
                    );


                    const renderer =
                        new BrowserSessionRenderer(
                            new PlaywrightRenderer({
                                sessionManager:
                                    manager,
                            }),
                            {
                                sessionId:
                                    session.sessionId,

                                firstNavigation:
                                    'CURRENT_PAGE',
                            },
                        );


                    const root =
                        await renderer.render(
                            `${baseUrl}/root`,
                            {
                                requireNormalContent:
                                    true,
                            },
                        );


                    expect(
                        root.html,
                    ).toContain(
                        'User-confirmed root content.',
                    );


                    expect(
                        rootRequests,
                    ).toBe(
                        1,
                    );


                    await renderer.render(
                        `${baseUrl}/child`,
                        {
                            requireNormalContent:
                                true,
                        },
                    );


                    expect(
                        childSawSessionCookie,
                    ).toBe(
                        true,
                    );

                } finally {

                    await manager.closeAll();
                }
            },
            20_000,
        );
    },
);
