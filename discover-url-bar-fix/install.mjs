import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const uiDir = path.join(root, 'demo', 'structure-ui');

const indexPath = path.join(uiDir, 'index.html');
const jsPath = path.join(uiDir, 'discover-url-bar.js');
const cssPath = path.join(uiDir, 'discover-url-bar.css');

const serverCandidates = [
    path.join(uiDir, 'server.ts'),
    path.join(uiDir, 'server.js'),
];

if (!fs.existsSync(indexPath)) {
    throw new Error(
        'demo/structure-ui/index.html was not found. Run this from C:\\Users\\Vikas\\scraper.',
    );
}

const js = String.raw`(() => {
    'use strict';

    function isDiscoverRoute() {
        const route =
            String(location.hash || '')
                .replace(/^#\/?/u, '')
                .trim()
                .toLowerCase();

        return route === '' || route === 'discover';
    }

    function normalizeInput(value) {
        const trimmed =
            String(value || '').trim();

        if (!trimmed) {
            throw new Error('Enter a website URL.');
        }

        return /^[a-z][a-z\d+.-]*:\/\//iu.test(trimmed)
            ? trimmed
            : 'https://' + trimmed;
    }

    function submitDiscovery(value) {
        const input =
            document.getElementById('websiteInput');

        const form =
            document.getElementById('discoverForm');

        if (
            !(input instanceof HTMLInputElement)
            || !(form instanceof HTMLFormElement)
        ) {
            throw new Error(
                'Existing Structure Discovery form was not found.',
            );
        }

        const normalized =
            normalizeInput(value);

        input.value =
            normalized;

        input.dispatchEvent(
            new Event(
                'input',
                {
                    bubbles: true,
                },
            ),
        );

        if (
            typeof form.requestSubmit === 'function'
        ) {
            form.requestSubmit();
        } else {
            form.dispatchEvent(
                new Event(
                    'submit',
                    {
                        bubbles: true,
                        cancelable: true,
                    },
                ),
            );
        }
    }

    function updateVisibility(host) {
        host.hidden =
            !isDiscoverRoute();
    }

    function mount() {
        if (
            document.getElementById('discoverUrlBar')
        ) {
            return true;
        }

        const main =
            document.querySelector('.exact-main');

        const workbench =
            document.querySelector('.exact-workbench');

        if (!main || !workbench) {
            return false;
        }

        const host =
            document.createElement('section');

        host.id =
            'discoverUrlBar';

        host.className =
            'discover-url-bar';

        host.innerHTML =
            '<div class="discover-url-bar-copy">'
            + '<strong>Enter a website to discover</strong>'
            + '<span>Start with a website URL. Agentic Loop will discover its structure and available records.</span>'
            + '</div>'
            + '<div class="discover-url-bar-form">'
            + '<span class="discover-url-prefix">URL</span>'
            + '<input id="discoverUrlInput" type="text" placeholder="https://example.com" autocomplete="off">'
            + '<button id="discoverUrlGo" type="button">Discover Website</button>'
            + '</div>';

        main.insertBefore(
            host,
            workbench,
        );

        const proxy =
            host.querySelector('#discoverUrlInput');

        const button =
            host.querySelector('#discoverUrlGo');

        const run =
            () => {
                try {
                    submitDiscovery(proxy.value);
                } catch (error) {
                    const message =
                        error instanceof Error
                            ? error.message
                            : 'Enter a valid website URL.';

                    if (
                        typeof window.AgenticActivity?.log
                        === 'function'
                    ) {
                        window.AgenticActivity.log({
                            stage: 'REQUEST',
                            level: 'error',
                            message,
                        });
                    } else {
                        alert(message);
                    }
                }
            };

        button.addEventListener(
            'click',
            run,
        );

        proxy.addEventListener(
            'keydown',
            event => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    run();
                }
            },
        );

        const real =
            document.getElementById('websiteInput');

        if (
            real instanceof HTMLInputElement
        ) {
            if (
                real.value.trim().length > 0
            ) {
                proxy.value =
                    real.value;
            }

            real.addEventListener(
                'input',
                () => {
                    proxy.value =
                        real.value;
                },
            );
        }

        updateVisibility(host);

        window.addEventListener(
            'hashchange',
            () => updateVisibility(host),
        );

        return true;
    }

    function ensureMounted() {
        if (mount()) {
            return;
        }

        setTimeout(
            ensureMounted,
            80,
        );
    }

    if (
        document.readyState === 'loading'
    ) {
        document.addEventListener(
            'DOMContentLoaded',
            ensureMounted,
            {
                once: true,
            },
        );
    } else {
        ensureMounted();
    }
})();`;

const css = String.raw`
.discover-url-bar {
    display: grid;
    grid-template-columns:
        minmax(220px, .7fr)
        minmax(420px, 1.3fr);
    align-items: center;
    gap: 24px;
    margin: 0 0 14px;
    padding: 16px 18px;
    border: 1px solid #dfe5ef;
    border-radius: 14px;
    background: #ffffff;
    box-shadow: 0 8px 28px rgba(22,34,58,.045);
}

.discover-url-bar[hidden] {
    display: none !important;
}

.discover-url-bar-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.discover-url-bar-copy strong {
    color: #172033;
    font-size: 13px;
    font-weight: 800;
}

.discover-url-bar-copy span {
    color: #737d91;
    font-size: 10px;
    line-height: 1.45;
}

.discover-url-bar-form {
    display: grid;
    grid-template-columns:
        auto minmax(0,1fr) auto;
    align-items: center;
    min-height: 42px;
    overflow: hidden;
    border: 1px solid #cad5e5;
    border-radius: 10px;
    background: #fff;
}

.discover-url-prefix {
    padding: 0 12px;
    color: #6f7890;
    font-size: 10px;
    font-weight: 800;
    border-right: 1px solid #e4e9f2;
}

#discoverUrlInput {
    min-width: 0;
    height: 40px;
    padding: 0 13px;
    border: 0;
    outline: 0;
    background: transparent;
    color: #182033;
    font-size: 12px;
}

#discoverUrlInput::placeholder {
    color: #a2aabc;
}

#discoverUrlGo {
    height: 42px;
    padding: 0 18px;
    border: 0;
    background: #2f73e7;
    color: #fff;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
}

@media (max-width: 980px) {
    .discover-url-bar {
        grid-template-columns: 1fr;
    }

    .discover-url-bar-form {
        grid-template-columns: auto minmax(0,1fr);
    }

    #discoverUrlGo {
        grid-column: 1 / -1;
        width: 100%;
    }
}
`;

fs.writeFileSync(jsPath, js, 'utf8');
fs.writeFileSync(cssPath, css, 'utf8');

let html =
    fs.readFileSync(indexPath, 'utf8');

if (
    !html.includes('/discover-url-bar.css')
) {
    const styleAnchor =
        html.includes('/workspace-router.css')
            ? '<link rel="stylesheet" href="/workspace-router.css">'
            : (
                /<link[\s\S]*?href="\/workspace-controls\.css"[\s\S]*?>/u.exec(html)?.[0]
                ?? /<link[\s\S]*?href="\/exact-ui\.css"[\s\S]*?>/u.exec(html)?.[0]
            );

    if (!styleAnchor) {
        throw new Error(
            'Could not find stylesheet anchor in index.html.',
        );
    }

    html =
        html.replace(
            styleAnchor,
            styleAnchor
            + '\n'
            + '    <link rel="stylesheet" href="/discover-url-bar.css">',
        );
}

if (
    !html.includes('/discover-url-bar.js')
) {
    const scriptAnchor =
        html.includes('/workspace-router.js')
            ? '<script src="/workspace-router.js"></script>'
            : (
                html.includes('/workspace-shell.js')
                    ? '<script src="/workspace-shell.js"></script>'
                    : '<script src="/exact-ui.js"></script>'
            );

    if (!html.includes(scriptAnchor)) {
        throw new Error(
            'Could not find script anchor in index.html.',
        );
    }

    html =
        html.replace(
            scriptAnchor,
            scriptAnchor
            + '\n'
            + '    <script src="/discover-url-bar.js"></script>',
        );
}

fs.writeFileSync(indexPath, html, 'utf8');

for (const serverPath of serverCandidates) {
    if (!fs.existsSync(serverPath)) {
        continue;
    }

    let server =
        fs.readFileSync(serverPath, 'utf8');

    if (
        server.includes("'/discover-url-bar.js'")
        && server.includes("'/discover-url-bar.css'")
    ) {
        continue;
    }

    const patterns = [
        /^(\s*)\[\r?\n(\s*)'\/workspace-router\.css',/m,
        /^(\s*)\[\r?\n(\s*)'\/workspace-controls\.css',/m,
        /^(\s*)\[\r?\n(\s*)'\/exact-ui\.css',/m,
    ];

    let match = null;

    for (const pattern of patterns) {
        match = server.match(pattern);

        if (match) {
            break;
        }
    }

    if (!match) {
        console.warn(
            `[Discover URL Bar] Static asset map not found in ${serverPath}.`,
        );
        continue;
    }

    const itemIndent =
        match[1];

    const innerIndent =
        match[2];

    const propertyIndent =
        innerIndent + '    ';

    const entries =
`${itemIndent}[
${innerIndent}'/discover-url-bar.css',
${innerIndent}{
${propertyIndent}filename: 'discover-url-bar.css',
${propertyIndent}contentType: 'text/css; charset=utf-8',
${innerIndent}},
${itemIndent}],
${itemIndent}[
${innerIndent}'/discover-url-bar.js',
${innerIndent}{
${propertyIndent}filename: 'discover-url-bar.js',
${propertyIndent}contentType: 'text/javascript; charset=utf-8',
${innerIndent}},
${itemIndent}],
`;

    server =
        server.replace(
            match[0],
            entries + match[0],
        );

    fs.writeFileSync(
        serverPath,
        server,
        'utf8',
    );
}

console.log('');
console.log('[Discover URL Bar] Installed successfully.');
console.log('- Visible website URL input added to Discover');
console.log('- Discover Website button uses the existing discovery form');
console.log('- Enter key supported');
console.log('- URL bar is visible only on #discover');
console.log('- Existing discovery/scraper logic unchanged');
console.log('- OpenRouter calls from this installer: 0');
console.log('');
