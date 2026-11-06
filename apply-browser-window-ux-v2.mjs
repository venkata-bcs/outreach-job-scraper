import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const read = rel => {
    const p = path.join(root, rel);
    if (!fs.existsSync(p)) throw new Error(`Missing ${rel}`);
    return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
};

const write = (rel, text) =>
    fs.writeFileSync(path.join(root, rel), text, 'utf8');

const once = (text, before, after, label) => {
    const count = text.split(before).length - 1;
    if (count !== 1) throw new Error(`${label}: expected 1 anchor, found ${count}`);
    return text.replace(before, after);
};

let manager = read('src/browser-session/browser-session-manager.ts');

if (!manager.includes('async minimizeWindow(')) {
    throw new Error('Apply the previous Interactive Browser Window UX patch first.');
}

manager = once(
    manager,
`                                args: [
                                    '--start-minimized',
                                ],
`,
`                                args: [
                                    '--window-position=-32000,-32000',
                                    '--window-size=320,240',
                                ],
`,
    'launch args',
);

manager = once(
    manager,
`            if (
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
`,
`            if (
                mode === 'MINIMIZED'
            ) {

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
                                -32_000,

                            top:
                                -32_000,

                            width:
                                320,

                            height:
                                240,
                        },
                    },
                );


                return true;
            }
`,
    'background parking',
);

write('src/browser-session/browser-session-manager.ts', manager);

let preview = read('src/page-preview/page-preview-service.ts');

if (!preview.includes('BrowserSessionManager')) {
    preview = once(
        preview,
`import {
    PlaywrightRenderer,
} from '../../src/browser/playwright-renderer.js';
`,
`import {
    PlaywrightRenderer,
} from '../../src/browser/playwright-renderer.js';

import type {
    BrowserSessionManager,
} from '../../src/browser-session/browser-session-manager.js';
`,
        'preview import',
    );

    preview = once(
        preview,
`    constructor(
        private readonly renderer: BrowserRenderer = new PlaywrightRenderer(),
    ) {}
`,
`    constructor(
        private readonly renderer: BrowserRenderer = new PlaywrightRenderer(),

        private readonly browserSessionManager?:
            BrowserSessionManager,
    ) {}
`,
        'preview constructor',
    );

    preview = once(
        preview,
`        let rendered;
        try {
            rendered = await this.renderer.render(url, {
`,
`        let rendered;
        try {

            if (
                options.browserSessionId !== undefined
                && this.browserSessionManager !== undefined
            ) {

                await this.browserSessionManager
                    .minimizeWindow(
                        options.browserSessionId,
                    );
            }


            rendered = await this.renderer.render(url, {
`,
        'preview pre-park',
    );

    preview = once(
        preview,
`            throw error;
        }

        if (
`,
`            throw error;

        } finally {

            if (
                options.browserSessionId !== undefined
                && this.browserSessionManager !== undefined
            ) {

                await this.browserSessionManager
                    .minimizeWindow(
                        options.browserSessionId,
                    )
                    .catch(
                        () => false,
                    );
            }
        }

        if (
`,
        'preview post-park',
    );

    write('src/page-preview/page-preview-service.ts', preview);
}

let server = read('demo/structure-ui/server.ts');

server = once(
    server,
`    new BrowserSessionManager({
        headless:
            false,
    });
`,
`    new BrowserSessionManager({
        headless:
            false,

        ttlMs:
            60 * 60 * 1_000,
    });
`,
    'session ttl',
);

server = once(
    server,
`    new PagePreviewService(
        new PlaywrightRenderer({
            sessionManager:
                browserSessionManager,
        }),
    );
`,
`    new PagePreviewService(
        new PlaywrightRenderer({
            sessionManager:
                browserSessionManager,
        }),

        browserSessionManager,
    );
`,
    'preview manager wiring',
);

write('demo/structure-ui/server.ts', server);

console.log('[Browser Window UX V2] Applied.');
console.log('- background browser is tiny/off-screen instead of OS-minimized');
console.log('- preview parks it before and after navigation/screenshot');
console.log('- UI browser session lifetime is now 60 minutes');
console.log('- manual CAPTCHA/login/security restore behavior is preserved');
