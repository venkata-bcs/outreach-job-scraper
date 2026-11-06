import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function read(rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(`Missing ${rel}`);
  return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function write(rel, text) {
  fs.writeFileSync(path.join(root, rel), text, 'utf8');
}

function once(text, before, after, label) {
  const count = text.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected 1 anchor, found ${count}. No unsafe patch.`);
  return text.replace(before, after);
}

/* BrowserSessionManager */
const managerFile = 'src/browser-session/browser-session-manager.ts';
let manager = read(managerFile);

if (manager.includes('async minimizeWindow(')) {
  throw new Error('Browser window UX patch already applied.');
}

manager = once(
  manager,
`            browser =
                await chromium.launch({
                    headless:
                        this.headless,
                });
`,
`            browser =
                await chromium.launch({
                    headless:
                        this.headless,

                    ...(
                        this.headless
                            ? {}
                            : {
                                /**
                                 * Keep the explicitly opened interactive
                                 * Chromium out of the user's way while the
                                 * application checks the page.
                                 */
                                args: [
                                    '--start-minimized',
                                ],
                            }
                    ),
                });
`,
  'launch'
);

manager = once(
  manager,
`            browser.on(
                'disconnected',
`,
`            /**
             * Reinforce the minimized state through Chromium CDP after the
             * real page exists. This is presentation-only and non-fatal.
             */
            await this.minimizeWindow(
                sessionId,
            );


            browser.on(
                'disconnected',
`,
  'initial minimize'
);

manager = once(
  manager,
`    getInfo(
`,
`    async minimizeWindow(
        sessionId:
            string,
    ): Promise<boolean> {

        const session =
            await this.requireUsableSession(
                sessionId,
            );


        return this.setWindowPresentation(
            session,
            'MINIMIZED',
        );
    }


    async restoreWindow(
        sessionId:
            string,
    ): Promise<boolean> {

        const session =
            await this.requireUsableSession(
                sessionId,
            );


        return this.setWindowPresentation(
            session,
            'NORMAL',
        );
    }


    getInfo(
`,
  'public window methods'
);

manager = once(
  manager,
`    private async closeInternal(
`,
`    private async requireUsableSession(
        sessionId:
            string,
    ): Promise<ManagedBrowserSession> {

        await this.acquire(
            sessionId,
        );


        const session =
            this.sessions.get(
                sessionId,
            );


        if (
            session === undefined
        ) {

            throw new BrowserSessionError(
                'SESSION_NOT_FOUND',
                'Browser session was not found.',
            );
        }


        return session;
    }


    private async setWindowPresentation(
        session:
            ManagedBrowserSession,

        mode:
            'MINIMIZED'
            | 'NORMAL',
    ): Promise<boolean> {

        if (
            session.info.headless
        ) {

            return false;
        }


        let cdp:
            Awaited<
                ReturnType<
                    BrowserContext['newCDPSession']
                >
            >
            | undefined;


        try {

            cdp =
                await session.context
                    .newCDPSession(
                        session.page,
                    );


            const {
                windowId,
            } =
                await cdp.send(
                    'Browser.getWindowForTarget',
                );


            if (
                mode === 'MINIMIZED'
            ) {

                await cdp.send(
                    'Browser.setWindowBounds',
                    {
                        windowId,

                        bounds: {
                            windowState:
                                'minimized',
                        },
                    },
                );


                return true;
            }


            await cdp.send(
                'Browser.setWindowBounds',
                {
                    windowId,

                    bounds: {
                        windowState:
                            'normal',
                    },
                },
            );


            await cdp.send(
                'Browser.setWindowBounds',
                {
                    windowId,

                    bounds: {
                        left:
                            80,

                        top:
                            80,

                        width:
                            1_200,

                        height:
                            800,
                    },
                },
            );


            await session.page
                .bringToFront();


            return true;

        } catch {

            /**
             * Window presentation must never break scraping/session reuse.
             */
            return false;

        } finally {

            if (
                cdp !== undefined
            ) {

                await cdp.detach()
                    .catch(
                        () => {
                            // Best-effort only.
                        },
                    );
            }
        }
    }


    private async closeInternal(
`,
  'private window helpers'
);

write(managerFile, manager);

/* Handoff service */
const handoffFile = 'src/browser-session/browser-session-handoff-service.ts';
let handoff = read(handoffFile);

if (handoff.includes('applyWindowPresentation(')) {
  throw new Error('Handoff window UX patch already applied.');
}

handoff = once(
  handoff,
`            return this.buildResult(
                session.sessionId,
                session.createdAt,
                session.expiresAt,
                rendered.finalUrl,
                rendered.pageState?.final.state
                    ?? 'OTHER_BLOCKED_STATE',
            );
`,
`            const result =
                this.buildResult(
                    session.sessionId,
                    session.createdAt,
                    session.expiresAt,
                    rendered.finalUrl,
                    rendered.pageState?.final.state
                        ?? 'OTHER_BLOCKED_STATE',
                );


            await this.applyWindowPresentation(
                result,
            );


            return result;
`,
  'start result'
);

handoff = once(
  handoff,
`        return this.buildResult(
            sessionId,
            resources.info.createdAt,
            resources.info.expiresAt,
            rendered.finalUrl,
            rendered.pageState?.final.state
                ?? 'OTHER_BLOCKED_STATE',
        );
`,
`        const result =
            this.buildResult(
                sessionId,
                resources.info.createdAt,
                resources.info.expiresAt,
                rendered.finalUrl,
                rendered.pageState?.final.state
                    ?? 'OTHER_BLOCKED_STATE',
            );


        await this.applyWindowPresentation(
            result,
        );


        return result;
`,
  'resume result'
);

handoff = once(
  handoff,
`    private buildResult(
`,
`    private async applyWindowPresentation(
        result:
            BrowserSessionHandoffResult,
    ): Promise<void> {

        if (
            result.evaluation.decision
            === 'USER_ACTION_REQUIRED'
        ) {

            await this.sessionManager
                .restoreWindow(
                    result.sessionId,
                )
                .catch(
                    () => false,
                );


            return;
        }


        await this.sessionManager
            .minimizeWindow(
                result.sessionId,
            )
            .catch(
                () => false,
            );
    }


    private buildResult(
`,
  'handoff presentation helper'
);

write(handoffFile, handoff);

/* Focused regression test */
write(
  'src/browser-session/browser-session-manager.window-ux.test.ts',
`import {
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
`
);

console.log('[Browser Window UX] Applied.');
console.log('- interactive/headful Chromium starts minimized');
console.log('- normal usable content stays minimized');
console.log('- CAPTCHA/login/security challenge restores same window');
console.log('- successful resume minimizes it again');
console.log('- no domain/site-specific logic added');
