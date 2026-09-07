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
} from '../browser/playwright-renderer.js';

import {
    PagePreviewService,
} from './page-preview-service.js';


describe(
    'PagePreviewService retained browser session',
    () => {

        let server:
            Server;

        let baseUrl:
            string;

        let sawSessionCookie =
            false;


        beforeAll(
            async () => {

                server =
                    createServer(
                        (
                            request,
                            response,
                        ) => {

                            sawSessionCookie =
                                (
                                    request.headers.cookie
                                    ?? ''
                                )
                                    .includes(
                                        'preview-proof=yes',
                                    );


                            response.writeHead(
                                sawSessionCookie
                                    ? 200
                                    : 403,
                                {
                                    'content-type':
                                        'text/html; charset=utf-8',
                                },
                            );


                            response.end(
                                sawSessionCookie
                                    ? `<main>${'Visible preview content. '.repeat(50)}</main>`
                                    : '<title>Access Denied</title>Access Denied',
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
                        'Preview session test server did not expose a TCP address.',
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
            'captures through the exact user-opened BrowserContext when a session id is provided',
            async () => {

                sawSessionCookie =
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


                    await resources.context.addCookies([
                        {
                            name:
                                'preview-proof',

                            value:
                                'yes',

                            url:
                                baseUrl,
                        },
                    ]);


                    const service =
                        new PagePreviewService(
                            new PlaywrightRenderer({
                                sessionManager:
                                    manager,
                            }),
                        );


                    const screenshot =
                        await service.capture(
                            `${baseUrl}/`,
                            {
                                browserSessionId:
                                    session.sessionId,
                            },
                        );


                    expect(
                        screenshot.length,
                    ).toBeGreaterThan(
                        0,
                    );


                    expect(
                        sawSessionCookie,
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
