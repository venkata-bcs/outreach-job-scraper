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
    'PlaywrightRenderer blocked page-state diagnostics',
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
                                200,
                                {
                                    'content-type':
                                        'text/html; charset=utf-8',
                                },
                            );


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
                        'Blocked-state test server did not expose a TCP address.',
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
            'preserves the typed blocked page state on PAGE_STATE_BLOCKED errors',
            async () => {

                await expect(
                    new PlaywrightRenderer()
                        .render(
                            `${baseUrl}/captcha`,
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
                            'CAPTCHA',
                    });
            },
            20_000,
        );
    },
);
