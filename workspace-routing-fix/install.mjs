import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const uiDir = path.join(root, 'demo', 'structure-ui');

const indexPath = path.join(uiDir, 'index.html');
const serverCandidates = [
    path.join(uiDir, 'server.ts'),
    path.join(uiDir, 'server.js'),
];

const routerJsPath = path.join(uiDir, 'workspace-router.js');
const routerCssPath = path.join(uiDir, 'workspace-router.css');

if (!fs.existsSync(indexPath)) {
    throw new Error(
        'demo/structure-ui/index.html was not found. Run this from C:\\Users\\Vikas\\scraper.',
    );
}

const routerJs = String.raw`(() => {
    'use strict';

    const ROUTES = new Set([
        'objectives',
        'discover',
        'results',
        'api',
        'history',
        'settings',
    ]);

    const TITLES = {
        objectives: 'Objectives',
        discover: 'Structure Discovery',
        results: 'Results',
        api: 'API',
        history: 'History',
        settings: 'Settings',
    };

    function normalizeRoute() {
        const raw = String(location.hash || '')
            .replace(/^#\/?/u, '')
            .trim()
            .toLowerCase();

        return ROUTES.has(raw)
            ? raw
            : 'objectives';
    }

    function normalizedText(value) {
        return String(value || '')
            .replace(/\s+/gu, ' ')
            .trim()
            .toLowerCase();
    }

    function findWorkspacePage(route) {
        const explicitSelectors = [
            '[data-workspace-page="' + route + '"]',
            '#workspace-' + route + '-view',
            '#workspace' + route[0].toUpperCase() + route.slice(1) + 'View',
            '#'+ route + 'View',
        ];

        for (const selector of explicitSelectors) {
            const node = document.querySelector(selector);

            if (node) {
                node.dataset.workspacePage = route;
                return node;
            }
        }

        const main =
            document.querySelector('.exact-main');

        if (!main) {
            return null;
        }

        const children =
            [...main.children];

        const headingNeedles = {
            objectives: ['objectives', 'objective mode'],
            results: ['results'],
            api: ['api'],
            history: ['history'],
            settings: ['settings'],
        };

        const needles =
            headingNeedles[route] || [];

        for (const child of children) {
            if (
                child.matches(
                    '.exact-topbar, .exact-workbench, .exact-bottom'
                )
            ) {
                continue;
            }

            const headingText =
                normalizedText(
                    [...child.querySelectorAll('h1, h2, h3, .eyebrow, small')]
                        .slice(0, 10)
                        .map(node => node.textContent)
                        .join(' ')
                );

            if (
                needles.some(
                    needle => headingText.includes(needle)
                )
            ) {
                child.dataset.workspacePage = route;
                return child;
            }
        }

        return null;
    }

    function tagKnownPages() {
        for (const route of [
            'objectives',
            'results',
            'api',
            'history',
            'settings',
        ]) {
            findWorkspacePage(route);
        }
    }

    function setActiveSidebar(route) {
        const nav =
            document.querySelector('.exact-nav');

        if (!nav) {
            return;
        }

        for (
            const button
            of nav.querySelectorAll('.exact-nav-button')
        ) {
            const label =
                normalizedText(button.textContent);

            const isActivity =
                label.includes('activity');

            if (isActivity) {
                continue;
            }

            const buttonRoute =
                label.includes('objective')
                    ? 'objectives'
                    : label.includes('discover')
                        ? 'discover'
                        : label.includes('result')
                            ? 'results'
                            : label === 'api'
                                ? 'api'
                                : label.includes('history')
                                    ? 'history'
                                    : label.includes('setting')
                                        ? 'settings'
                                        : null;

            button.classList.toggle(
                'active',
                buttonRoute === route,
            );
        }
    }

    function showOnlyPage(route) {
        tagKnownPages();

        document.body.dataset.workspaceView =
            route;

        document.title =
            (TITLES[route] || 'Agentic Loop')
            + ' · Agentic Loop';

        const customPages =
            document.querySelectorAll(
                '[data-workspace-page]'
            );

        for (const page of customPages) {
            page.hidden =
                page.dataset.workspacePage
                !== route;
        }

        const discoverVisible =
            route === 'discover';

        for (
            const node
            of document.querySelectorAll(
                '.exact-topbar, .exact-workbench, .exact-bottom'
            )
        ) {
            node.hidden =
                !discoverVisible;
        }

        setActiveSidebar(route);

        const main =
            document.querySelector('.exact-main');

        if (main) {
            main.scrollTop = 0;
        }

        window.scrollTo({
            top: 0,
            behavior: 'instant',
        });
    }

    function routeTo(route) {
        const normalized =
            ROUTES.has(route)
                ? route
                : 'objectives';

        const nextHash =
            '#' + normalized;

        if (location.hash !== nextHash) {
            history.pushState(
                null,
                '',
                nextHash,
            );
        }

        showOnlyPage(normalized);
    }

    function routeForButton(button) {
        const label =
            normalizedText(button?.textContent);

        if (!label) {
            return null;
        }

        if (label.includes('activity')) {
            return null;
        }

        if (label.includes('objective')) {
            return 'objectives';
        }

        if (label.includes('discover')) {
            return 'discover';
        }

        if (label.includes('result')) {
            return 'results';
        }

        if (label === 'api') {
            return 'api';
        }

        if (label.includes('history')) {
            return 'history';
        }

        if (label.includes('setting')) {
            return 'settings';
        }

        return null;
    }

    function installSidebarRouting() {
        const nav =
            document.querySelector('.exact-nav');

        if (!nav) {
            return false;
        }

        if (
            nav.dataset.workspaceRouterInstalled
            === 'true'
        ) {
            return true;
        }

        nav.dataset.workspaceRouterInstalled =
            'true';

        nav.addEventListener(
            'click',
            event => {
                const target =
                    event.target instanceof Element
                        ? event.target
                        : null;

                const button =
                    target?.closest(
                        '.exact-nav-button'
                    );

                if (!button) {
                    return;
                }

                const route =
                    routeForButton(button);

                if (!route) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();

                routeTo(route);
            },
            true,
        );

        return true;
    }

    function ensureRouting() {
        const sidebarReady =
            installSidebarRouting();

        const mainReady =
            document.querySelector('.exact-main');

        if (!sidebarReady || !mainReady) {
            setTimeout(
                ensureRouting,
                80,
            );

            return;
        }

        showOnlyPage(
            normalizeRoute(),
        );
    }

    window.addEventListener(
        'hashchange',
        () => {
            showOnlyPage(
                normalizeRoute(),
            );
        },
    );

    const observer =
        new MutationObserver(
            () => {
                const route =
                    normalizeRoute();

                tagKnownPages();
                showOnlyPage(route);
            },
        );

    function startObserver() {
        const main =
            document.querySelector('.exact-main');

        if (!main) {
            setTimeout(
                startObserver,
                100,
            );

            return;
        }

        observer.observe(
            main,
            {
                childList: true,
                subtree: false,
            },
        );
    }

    if (
        document.readyState === 'loading'
    ) {
        document.addEventListener(
            'DOMContentLoaded',
            () => {
                ensureRouting();
                startObserver();
            },
            {
                once: true,
            },
        );
    } else {
        ensureRouting();
        startObserver();
    }

    window.AgenticWorkspaceRouter = {
        go: routeTo,
        refresh: () =>
            showOnlyPage(
                normalizeRoute(),
            ),
    };
})();`;

const routerCss = String.raw`
/*
 * Agentic Loop workspace route separation.
 *
 * The Discover dashboard exists only on #discover.
 * Objective/Results/API/etc. become independent pages.
 */

body[data-workspace-view]:not([data-workspace-view="discover"])
.exact-topbar,

body[data-workspace-view]:not([data-workspace-view="discover"])
.exact-workbench,

body[data-workspace-view]:not([data-workspace-view="discover"])
.exact-bottom {
    display: none !important;
}

[data-workspace-page][hidden] {
    display: none !important;
}

body[data-workspace-view="objectives"]
[data-workspace-page="objectives"],

body[data-workspace-view="results"]
[data-workspace-page="results"],

body[data-workspace-view="api"]
[data-workspace-page="api"],

body[data-workspace-view="history"]
[data-workspace-page="history"],

body[data-workspace-view="settings"]
[data-workspace-page="settings"] {
    display: block;
}

/*
 * Keep non-discovery workspace pages at the top of the usable area.
 */
body[data-workspace-view]:not([data-workspace-view="discover"])
.exact-main {
    align-content: start;
}

/*
 * The old dashboard reserves large minimum heights for Discover.
 * Do not force those dimensions onto Objective pages.
 */
body[data-workspace-view]:not([data-workspace-view="discover"])
.exact-main > [data-workspace-page] {
    width: 100%;
    min-height: 0;
}
`;

fs.writeFileSync(
    routerJsPath,
    routerJs,
    'utf8',
);

fs.writeFileSync(
    routerCssPath,
    routerCss,
    'utf8',
);

let html =
    fs.readFileSync(
        indexPath,
        'utf8',
    );

if (
    !html.includes(
        '/workspace-router.css',
    )
) {
    const styleAnchor =
        html.includes('/workspace-controls.css')
            ? /(\s*<link[\s\S]*?href="\/workspace-controls\.css"[\s\S]*?>)/u
            : /(\s*<link[\s\S]*?href="\/exact-ui\.css"[\s\S]*?>)/u;

    const styleMatch =
        html.match(styleAnchor);

    if (!styleMatch) {
        throw new Error(
            'Could not locate a dashboard stylesheet anchor in index.html.',
        );
    }

    html =
        html.replace(
            styleMatch[0],
            styleMatch[0]
            + '\n'
            + '    <link rel="stylesheet" href="/workspace-router.css">',
        );
}

if (
    !html.includes(
        '/workspace-router.js',
    )
) {
    const scriptAnchor =
        html.includes('/workspace-shell.js')
            ? '<script src="/workspace-shell.js"></script>'
            : html.includes('/workspace-controls.js')
                ? '<script src="/workspace-controls.js"></script>'
                : '<script src="/exact-ui.js"></script>';

    if (
        !html.includes(
            scriptAnchor,
        )
    ) {
        throw new Error(
            'Could not locate a workspace script anchor in index.html.',
        );
    }

    html =
        html.replace(
            scriptAnchor,
            scriptAnchor
            + '\n'
            + '    <script src="/workspace-router.js"></script>',
        );
}

fs.writeFileSync(
    indexPath,
    html,
    'utf8',
);


/*
 * Add the two new static assets to whichever server source
 * is present locally. This does not touch scraper logic.
 */
for (
    const serverPath
    of serverCandidates
) {
    if (
        !fs.existsSync(
            serverPath,
        )
    ) {
        continue;
    }

    let server =
        fs.readFileSync(
            serverPath,
            'utf8',
        );

    if (
        server.includes(
            "'/workspace-router.js'",
        )
        && server.includes(
            "'/workspace-router.css'",
        )
    ) {
        continue;
    }

    const marker =
        /^(\s*)\[\r?\n(\s*)'\/workspace-controls\.css',/m;

    const fallbackMarker =
        /^(\s*)\[\r?\n(\s*)'\/exact-ui\.css',/m;

    const match =
        server.match(marker)
        ?? server.match(fallbackMarker);

    if (!match) {
        console.warn(
            `[Workspace Router] Could not find static-asset map in ${serverPath}.`,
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
${innerIndent}'/workspace-router.css',
${innerIndent}{
${propertyIndent}filename: 'workspace-router.css',
${propertyIndent}contentType: 'text/css; charset=utf-8',
${innerIndent}},
${itemIndent}],
${itemIndent}[
${innerIndent}'/workspace-router.js',
${innerIndent}{
${propertyIndent}filename: 'workspace-router.js',
${propertyIndent}contentType: 'text/javascript; charset=utf-8',
${innerIndent}},
${itemIndent}],
`;

    server =
        server.replace(
            match[0],
            entries
            + match[0],
        );

    fs.writeFileSync(
        serverPath,
        server,
        'utf8',
    );
}

console.log('');
console.log(
    '[Workspace Routing Fix] Installed successfully.',
);

console.log(
    '- Objectives is now a separate page view',
);

console.log(
    '- Discover dashboard appears only on #discover',
);

console.log(
    '- Sidebar buttons now switch workspace routes',
);

console.log(
    '- Results/API/History/Settings are isolated from Discover',
);

console.log(
    '- Existing scraper engine unchanged',
);

console.log(
    '- OpenRouter calls from this installer: 0',
);

console.log('');
