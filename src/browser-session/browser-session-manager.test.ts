import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest';

import {
    BrowserSessionManager,
} from './browser-session-manager.js';


const managers:
    BrowserSessionManager[] =
    [];


function createManager(
    options:
        ConstructorParameters<
            typeof BrowserSessionManager
        >[0] = {},
): BrowserSessionManager {

    const manager =
        new BrowserSessionManager({
            headless:
                true,

            ...options,
        });


    managers.push(
        manager,
    );


    return manager;
}


afterEach(
    async () => {

        await Promise.all(
            managers.splice(
                0,
                managers.length,
            )
                .map(
                    manager =>
                        manager.closeAll(),
                ),
        );
    },
);


describe(
    'BrowserSessionManager',
    () => {

        it(
            'retains the same browser context and page until explicitly closed',
            async () => {

                const manager =
                    createManager();


                const created =
                    await manager.create();


                const first =
                    await manager.acquire(
                        created.sessionId,
                    );

                const second =
                    await manager.acquire(
                        created.sessionId,
                    );


                expect(
                    first.browser,
                ).toBe(
                    second.browser,
                );

                expect(
                    first.context,
                ).toBe(
                    second.context,
                );

                expect(
                    first.page,
                ).toBe(
                    second.page,
                );


                await first.page.setContent(
                    '<main>session-persisted</main>',
                );


                expect(
                    await second.page.content(),
                ).toContain(
                    'session-persisted',
                );
            },
            20_000,
        );


        it(
            'enforces the configured concurrent-session limit',
            async () => {

                const manager =
                    createManager({
                        maxSessions:
                            1,
                    });


                await manager.create();


                await expect(
                    manager.create(),
                )
                    .rejects
                    .toMatchObject({
                        name:
                            'BrowserSessionError',

                        code:
                            'SESSION_LIMIT_REACHED',
                    });
            },
            20_000,
        );


        it(
            'expires and closes sessions after the configured hard lifetime',
            async () => {

                const manager =
                    createManager({
                        ttlMs:
                            25,
                    });


                const created =
                    await manager.create();


                await new Promise<void>(
                    resolve =>
                        setTimeout(
                            resolve,
                            40,
                        ),
                );


                await expect(
                    manager.acquire(
                        created.sessionId,
                    ),
                )
                    .rejects
                    .toMatchObject({
                        name:
                            'BrowserSessionError',

                        code:
                            'SESSION_EXPIRED',
                    });


                expect(
                    manager.has(
                        created.sessionId,
                    ),
                ).toBe(
                    false,
                );
            },
            20_000,
        );


        it(
            'closes all retained browser resources',
            async () => {

                const manager =
                    createManager({
                        maxSessions:
                            2,
                    });


                await manager.create();
                await manager.create();


                expect(
                    manager.size,
                ).toBe(
                    2,
                );


                await manager.closeAll();


                expect(
                    manager.size,
                ).toBe(
                    0,
                );
            },
            20_000,
        );
    },
);
