(() => {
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
})();