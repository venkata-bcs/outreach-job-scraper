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
    'PlaywrightRenderer',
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
                                url === '/static'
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
                                    <!DOCTYPE html>

                                    <html>
                                        <head>
                                            <title>
                                                Static Browser Test
                                            </title>
                                        </head>

                                        <body>
                                            <div id="value">
                                                Static Content
                                            </div>
                                        </body>
                                    </html>
                                    `,
                                );


                                return;
                            }


                            if (
                                url === '/dynamic'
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
                                    <!DOCTYPE html>

                                    <html>
                                        <body>
                                            <div id="app">
                                                Loading...
                                            </div>

                                            <script>
                                                setTimeout(
                                                    () => {
                                                        document
                                                            .getElementById(
                                                                'app'
                                                            )
                                                            .textContent =
                                                            'Dynamic Content';
                                                    },
                                                    100
                                                );
                                            </script>
                                        </body>
                                    </html>
                                    `,
                                );


                                return;
                            }


                            if (
                                url === '/fetch-dynamic'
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
                                    <!DOCTYPE html>

                                    <html>
                                        <body>
                                            <div id="remote-value">
                                                Loading API...
                                            </div>

                                            <script>
                                                fetch(
                                                    '/api/value'
                                                )
                                                    .then(
                                                        response =>
                                                            response.json()
                                                    )
                                                    .then(
                                                        payload => {
                                                            document
                                                                .getElementById(
                                                                    'remote-value'
                                                                )
                                                                .textContent =
                                                                payload.value;
                                                        }
                                                    );
                                            </script>
                                        </body>
                                    </html>
                                    `,
                                );


                                return;
                            }


                            if (
                                url === '/api/value'
                            ) {

                                setTimeout(
                                    () => {

                                        response.writeHead(
                                            200,
                                            {
                                                'content-type':
                                                    'application/json',
                                            },
                                        );


                                        response.end(
                                            JSON.stringify(
                                                {
                                                    value:
                                                        'API Loaded Content',
                                                },
                                            ),
                                        );

                                    },
                                    100,
                                );


                                return;
                            }


                            if (
                                url === '/redirect'
                            ) {

                                response.writeHead(
                                    302,
                                    {
                                        location:
                                            '/static',
                                    },
                                );


                                response.end();


                                return;
                            }


                            if (
                                url === '/soft-interstitial'
                            ) {

                                response.writeHead(200, {
                                    'content-type': 'text/html; charset=utf-8',
                                });

                                response.end(`
                                    <html><body><main>
                                        <h1>Intermediate</h1>
                                        <p>One step remains.</p>
                                        <button type="button" onclick="document.body.innerHTML='<main><article><h1>Recovered content</h1><p>${'Meaningful record content. '.repeat(35)}</p></article></main>'">Proceed</button>
                                    </main></body></html>
                                `);
                                return;
                            }


                            if (
                                url === '/unchanged-interstitial'
                            ) {

                                response.writeHead(200, {
                                    'content-type': 'text/html; charset=utf-8',
                                });

                                response.end(`
                                    <html><body><main>
                                        <h1>Intermediate</h1>
                                        <p>One step remains.</p>
                                        <button type="button">Proceed</button>
                                    </main></body></html>
                                `);
                                return;
                            }


                            if (
                                url === '/captcha-interstitial'
                            ) {

                                response.writeHead(200, {
                                    'content-type': 'text/html; charset=utf-8',
                                });

                                response.end(`
                                    <html><body><main>
                                        <div class="g-recaptcha"></div>
                                        <button type="button" onclick="document.body.textContent='clicked'">Continue</button>
                                    </main></body></html>
                                `);
                                return;
                            }


                            if (
                                url === '/never'
                            ) {

                                response.writeHead(
                                    200,
                                    {
                                        'content-type':
                                            'text/html; charset=utf-8',
                                    },
                                );


                                /**
                                 * Intentionally never finish
                                 * the document.
                                 *
                                 * page.goto(... waitUntil: load)
                                 * must eventually time out.
                                 */
                                response.write(
                                    `
                                    <!DOCTYPE html>
                                    <html>
                                    <body>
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

                        const onError =
                            (
                                error:
                                    Error,
                            ) => {

                                reject(
                                    error,
                                );
                            };


                        server.once(
                            'error',
                            onError,
                        );


                        server.listen(
                            0,
                            '127.0.0.1',
                            () => {

                                server.off(
                                    'error',
                                    onError,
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
                        'Playwright test HTTP server did not expose a TCP address.',
                    );
                }


                baseUrl =
                    (
                        'http://127.0.0.1:'
                        + address.port
                    );
            },
        );


        afterAll(
            async () => {

                server
                    .closeAllConnections();


                await new Promise<void>(
                    (
                        resolve,
                        reject,
                    ) => {

                        server.close(
                            (
                                error,
                            ) => {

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
            'renders a normal static HTML page',
            async () => {

                const renderer =
                    new PlaywrightRenderer();


                const result =
                    await renderer.render(
                        `${baseUrl}/static`,
                        {
                            settleTimeMs:
                                0,
                        },
                    );


                expect(
                    result.finalUrl,
                )
                    .toBe(
                        `${baseUrl}/static`,
                    );


                expect(
                    result.title,
                )
                    .toBe(
                        'Static Browser Test',
                    );


                expect(
                    result.html,
                )
                    .toContain(
                        'Static Content',
                    );


                expect(
                    result.pageState?.continuationAttempts,
                ).toHaveLength(
                    0,
                );
            },

            20_000,
        );


        it(
            'captures JavaScript DOM mutations after page load',
            async () => {

                const renderer =
                    new PlaywrightRenderer();


                const result =
                    await renderer.render(
                        `${baseUrl}/dynamic`,
                        {
                            waitUntil:
                                'domcontentloaded',

                            settleTimeMs:
                                250,
                        },
                    );


                expect(
                    result.html,
                )
                    .toContain(
                        'Dynamic Content',
                    );


                expect(
                    result.html,
                )
                    .not
                    .toContain(
                        '>Loading...</div>',
                    );
            },

            20_000,
        );


        it(
            'captures content loaded through browser fetch requests',
            async () => {

                const renderer =
                    new PlaywrightRenderer();


                const result =
                    await renderer.render(
                        `${baseUrl}/fetch-dynamic`,
                        {
                            waitUntil:
                                'networkidle',

                            settleTimeMs:
                                0,
                        },
                    );


                expect(
                    result.html,
                )
                    .toContain(
                        'API Loaded Content',
                    );
            },

            20_000,
        );


        it(
            'returns the final URL after redirects',
            async () => {

                const renderer =
                    new PlaywrightRenderer();


                const result =
                    await renderer.render(
                        `${baseUrl}/redirect`,
                        {
                            settleTimeMs:
                                0,
                        },
                    );


                expect(
                    result.finalUrl,
                )
                    .toBe(
                        `${baseUrl}/static`,
                    );


                expect(
                    result.html,
                )
                    .toContain(
                        'Static Content',
                    );
            },

            20_000,
        );


        it(
            'returns a typed timeout error when navigation exceeds the limit',
            async () => {

                const renderer =
                    new PlaywrightRenderer();


                await expect(
                    renderer.render(
                        `${baseUrl}/never`,
                        {
                            timeoutMs:
                                200,

                            waitUntil:
                                'load',

                            settleTimeMs:
                                0,
                        },
                    ),
                )
                    .rejects
                    .toMatchObject(
                        {
                            name:
                                'BrowserRenderError',

                            code:
                                'TIMEOUT',

                            url:
                                `${baseUrl}/never`,
                        },
                    );
            },

            20_000,
        );


        it(
            'recovers a benign soft interstitial before returning page evidence',
            async () => {

                const result = await new PlaywrightRenderer().render(
                    `${baseUrl}/soft-interstitial`,
                    { settleTimeMs: 0 },
                );

                expect(result.html).toContain('Recovered content');
                expect(result.pageState?.initial.state).toBe('SOFT_INTERSTITIAL');
                expect(result.pageState?.final.state).toBe('NORMAL_CONTENT');
                expect(result.pageState?.continuationAttempts).toHaveLength(1);
                expect(result.pageState?.continuationAttempts[0]?.pageChanged).toBe(true);
            },
            20_000,
        );


        it(
            'stops after a continuation action produces no meaningful change',
            async () => {

                const result = await new PlaywrightRenderer().render(
                    `${baseUrl}/unchanged-interstitial`,
                    { settleTimeMs: 0 },
                );

                expect(result.pageState?.final.state).toBe('SOFT_INTERSTITIAL');
                expect(result.pageState?.continuationAttempts).toHaveLength(1);
                expect(result.pageState?.continuationAttempts[0]?.pageChanged).toBe(false);
            },
            20_000,
        );


        it(
            'rejects an unrecovered interstitial when usable content is required',
            async () => {

                await expect(
                    new PlaywrightRenderer().render(
                        `${baseUrl}/unchanged-interstitial`,
                        {
                            settleTimeMs: 0,
                            requireNormalContent: true,
                        },
                    ),
                ).rejects.toMatchObject({
                    name: 'BrowserRenderError',
                    code: 'PAGE_STATE_BLOCKED',
                });
            },
            20_000,
        );


        it(
            'never activates controls on a CAPTCHA-like page',
            async () => {

                const result = await new PlaywrightRenderer().render(
                    `${baseUrl}/captcha-interstitial`,
                    { settleTimeMs: 0 },
                );

                expect(result.html).toContain('g-recaptcha');
                expect(result.pageState?.final.state).toBe('CAPTCHA');
                expect(result.pageState?.continuationAttempts).toHaveLength(0);
            },
            20_000,
        );
    },
);
