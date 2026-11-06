(() => {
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
})();