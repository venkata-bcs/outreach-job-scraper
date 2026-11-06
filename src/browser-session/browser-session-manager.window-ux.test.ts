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
    'BrowserSessionManager window UX',
    () => {

        it(
            'keeps window controls as safe no-ops for headless sessions',
            async () => {

                const manager =
                    new BrowserSessionManager({
                        headless:
                            true,
                    });


                managers.push(
                    manager,
                );


                const session =
                    await manager.create();


                await expect(
                    manager.minimizeWindow(
                        session.sessionId,
                    ),
                ).resolves.toBe(
                    false,
                );


                await expect(
                    manager.restoreWindow(
                        session.sessionId,
                    ),
                ).resolves.toBe(
                    false,
                );


                expect(
                    manager.has(
                        session.sessionId,
                    ),
                ).toBe(
                    true,
                );
            },
            20_000,
        );
    },
);
