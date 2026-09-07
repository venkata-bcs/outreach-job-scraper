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
    PlaywrightRenderer,
} from './playwright-renderer.js';


describe(
    'PlaywrightRenderer blocked HTTP diagnostics',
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

                            response.writeHead(
                                403,
                                {
                                    'content-type':
                                        'text/html; charset=utf-8',
                                },
                            );


                            response.end(
                                '<html><head><title>Access Denied</title></head><body>Access Denied</body></html>',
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
                        'Blocked HTTP test server did not expose a TCP address.',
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
            'preserves HTTP 403 on an ACCESS_DENIED render error',
            async () => {

                await expect(
                    new PlaywrightRenderer()
                        .render(
                            `${baseUrl}/`,
                            {
                                settleTimeMs:
                                    0,

                                requireNormalContent:
                                    true,
                            },
                        ),
                )
                    .rejects
                    .toMatchObject({
                        name:
                            'BrowserRenderError',

                        code:
                            'PAGE_STATE_BLOCKED',

                        pageState:
                            'ACCESS_DENIED',

                        documentStatusCode:
                            403,
                    });
            },
            20_000,
        );
    },
);
