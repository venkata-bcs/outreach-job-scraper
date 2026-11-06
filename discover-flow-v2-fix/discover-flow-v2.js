(() => {
    'use strict';

    const STEPS =
        new Set([
            'enter',
            'structure',
            'fields',
        ]);

    let currentStep =
        'enter';

    let mounted =
        false;

    let flowHeader =
        null;

    let entryView =
        null;

    let entryInput =
        null;

    let entryStatus =
        null;

    let discoveryStatusObserver =
        null;

    function normalizedRoute() {
        return String(
            location.hash
            || '',
        )
            .replace(
                /^#\/?/u,
                '',
            )
            .trim()
            .toLowerCase();
    }

    function isDiscoverRoute() {
        return normalizedRoute()
            === 'discover';
    }

    function normalizeWebsiteInput(
        value,
    ) {
        const trimmed =
            String(
                value
                || '',
            )
                .trim();

        if (
            trimmed.length === 0
        ) {
            throw new Error(
                'Enter a website URL.',
            );
        }

        return /^[a-z][a-z\d+.-]*:\/\//iu
            .test(
                trimmed,
            )
            ? trimmed
            : `https://${trimmed}`;
    }

    function syncBodyState() {
        if (
            !isDiscoverRoute()
        ) {
            document.body
                .classList.remove(
                    'agentic-discover-flow-v2',
                );

            delete document.body
                .dataset.discoverV2Step;

            if (
                flowHeader !== null
            ) {
                flowHeader.hidden =
                    true;
            }

            if (
                entryView !== null
            ) {
                entryView.hidden =
                    true;
            }

            return;
        }

        document.body
            .classList.add(
                'agentic-discover-flow-v2',
            );

        document.body
            .dataset.discoverV2Step =
            currentStep;

        if (
            flowHeader !== null
        ) {
            flowHeader.hidden =
                currentStep === 'enter';
        }

        if (
            entryView !== null
        ) {
            entryView.hidden =
                currentStep !== 'enter';
        }
    }

    function renderHeader() {
        if (
            flowHeader === null
        ) {
            return;
        }

        if (
            currentStep === 'enter'
        ) {
            flowHeader.hidden =
                true;

            return;
        }

        const config =
            currentStep === 'structure'
                ? {
                    eyebrow:
                        'DISCOVER · STEP 2',

                    title:
                        'Discovered Structure & Preview',

                    copy:
                        'Choose a discovered page from the tree. The existing preview remains available beside it.',

                    action:
                        'Change Website',
                }
                : {
                    eyebrow:
                        'DISCOVER · STEP 3',

                    title:
                        'Scrapable Data Fields',

                    copy:
                        'Review the selected page, analyze its fields, and choose exactly what you want to scrape.',

                    action:
                        'Back to Structure',
                };

        flowHeader.innerHTML =
            `
            <div class="discover-v2-head-copy">
                <small>${config.eyebrow}</small>
                <h1>${config.title}</h1>
                <p>${config.copy}</p>
            </div>

            <button
                id="discoverV2Back"
                type="button"
            >
                ← ${config.action}
            </button>
            `;

        flowHeader.hidden =
            false;

        flowHeader
            .querySelector(
                '#discoverV2Back',
            )
            ?.addEventListener(
                'click',
                () => {
                    setStep(
                        currentStep
                        === 'fields'
                            ? 'structure'
                            : 'enter',
                    );
                },
            );
    }

    function setStep(
        nextStep,
    ) {
        if (
            !STEPS.has(
                nextStep,
            )
        ) {
            return;
        }

        currentStep =
            nextStep;

        renderHeader();
        syncBodyState();

        window.scrollTo({
            top:
                0,

            behavior:
                'instant',
        });
    }

    function setEntryStatus(
        message,
        state = 'normal',
    ) {
        if (
            entryStatus === null
        ) {
            return;
        }

        entryStatus.textContent =
            message;

        entryStatus.dataset.state =
            state;
    }

    function createFlowUi(
        main,
    ) {
        flowHeader =
            document.createElement(
                'section',
            );

        flowHeader.id =
            'discoverFlowV2Header';

        flowHeader.className =
            'discover-v2-header';

        flowHeader.hidden =
            true;

        entryView =
            document.createElement(
                'section',
            );

        entryView.id =
            'discoverFlowV2Entry';

        entryView.className =
            'discover-v2-entry';

        entryView.innerHTML =
            `
            <div class="discover-v2-entry-card">
                <span class="discover-v2-kicker">
                    DISCOVER · STEP 1
                </span>

                <h1>
                    Discover a Website
                </h1>

                <p>
                    Enter a website URL. Agentic Loop will discover its structure first, then you can open a discovered page and review its scrapable fields.
                </p>

                <form
                    id="discoverV2Form"
                    class="discover-v2-form"
                >
                    <span class="discover-v2-url-label">
                        URL
                    </span>

                    <input
                        id="discoverV2Input"
                        type="text"
                        placeholder="https://example.com"
                        autocomplete="off"
                        required
                    >

                    <button
                        id="discoverV2Submit"
                        type="submit"
                    >
                        Discover Website
                    </button>
                </form>

                <div
                    id="discoverV2Status"
                    class="discover-v2-status"
                >
                    Enter a website URL to begin.
                </div>
            </div>
            `;

        main.insertBefore(
            flowHeader,
            main.firstChild,
        );

        main.insertBefore(
            entryView,
            flowHeader.nextSibling,
        );

        entryInput =
            entryView.querySelector(
                '#discoverV2Input',
            );

        entryStatus =
            entryView.querySelector(
                '#discoverV2Status',
            );

        const originalInput =
            document.getElementById(
                'websiteInput',
            );

        if (
            originalInput
            instanceof HTMLInputElement
            && originalInput.value.trim()
                .length > 0
        ) {
            entryInput.value =
                originalInput.value;
        }

        entryView
            .querySelector(
                '#discoverV2Form',
            )
            ?.addEventListener(
                'submit',
                event => {
                    event.preventDefault();

                    try {
                        const normalized =
                            normalizeWebsiteInput(
                                entryInput.value,
                            );

                        const input =
                            document.getElementById(
                                'websiteInput',
                            );

                        const form =
                            document.getElementById(
                                'discoverForm',
                            );

                        if (
                            !(input
                                instanceof HTMLInputElement)
                            || !(form
                                instanceof HTMLFormElement)
                        ) {
                            throw new Error(
                                'The existing Structure Discovery form is unavailable.',
                            );
                        }

                        entryInput.value =
                            normalized;

                        input.value =
                            normalized;

                        input.dispatchEvent(
                            new Event(
                                'input',
                                {
                                    bubbles:
                                        true,
                                },
                            ),
                        );

                        setEntryStatus(
                            'Rendering website and discovering structure…',
                            'running',
                        );

                        form.requestSubmit();

                    } catch (
                        error
                    ) {
                        setEntryStatus(
                            error instanceof Error
                                ? error.message
                                : 'Enter a valid website URL.',
                            'error',
                        );
                    }
                },
            );
    }

    function observeDiscoveryStatus() {
        const status =
            document.getElementById(
                'discoveryStatus',
            );

        if (
            status === null
        ) {
            return false;
        }

        const sync =
            () => {
                const text =
                    status.textContent
                        ?.replace(
                            /\s+/gu,
                            ' ',
                        )
                        .trim()
                    ?? '';

                if (
                    text.length === 0
                ) {
                    return;
                }

                if (
                    /^Discovered\s+\d+\s+structure\s+node/iu
                        .test(
                            text,
                        )
                ) {
                    setEntryStatus(
                        text,
                        'success',
                    );

                    setStep(
                        'structure',
                    );

                    return;
                }

                if (
                    /failed|error|invalid|unavailable|forbidden|verification|required|browser check/iu
                        .test(
                            text,
                        )
                ) {
                    setEntryStatus(
                        text,
                        'error',
                    );

                    return;
                }

                if (
                    currentStep
                    === 'enter'
                ) {
                    setEntryStatus(
                        text,
                        'running',
                    );
                }
            };

        discoveryStatusObserver =
            new MutationObserver(
                sync,
            );

        discoveryStatusObserver.observe(
            status,
            {
                childList:
                    true,

                subtree:
                    true,

                characterData:
                    true,
            },
        );

        return true;
    }

    function wrapStructureActivation() {
        if (
            typeof activateStructureNode
            !== 'function'
        ) {
            return false;
        }

        if (
            activateStructureNode
                .__discoverFlowV2Wrapped
        ) {
            return true;
        }

        const original =
            activateStructureNode;

        const wrapped =
            function discoverFlowV2Activate(
                node,
            ) {
                const result =
                    original(
                        node,
                    );

                if (
                    isDiscoverRoute()
                    && node
                    && typeof node.url
                        === 'string'
                    && node.url.length > 0
                ) {
                    setTimeout(
                        () => {
                            setStep(
                                'fields',
                            );
                        },
                        0,
                    );
                }

                return result;
            };

        wrapped.__discoverFlowV2Wrapped =
            true;

        activateStructureNode =
            wrapped;

        return true;
    }

    function installSidebarTracking() {
        if (
            document.body.dataset
                .discoverV2SidebarInstalled
            === 'true'
        ) {
            return;
        }

        document.body.dataset
            .discoverV2SidebarInstalled =
            'true';

        document.addEventListener(
            'click',
            event => {
                const target =
                    event.target
                    instanceof Element
                        ? event.target
                        : null;

                const button =
                    target?.closest(
                        '.exact-nav-button',
                    );

                if (
                    button === null
                    || button === undefined
                ) {
                    return;
                }

                const label =
                    button.textContent
                        ?.replace(
                            /\s+/gu,
                            ' ',
                        )
                        .trim()
                        .toLowerCase()
                    ?? '';

                if (
                    label.includes(
                        'discover',
                    )
                ) {
                    setTimeout(
                        () => {
                            setStep(
                                'enter',
                            );
                        },
                        0,
                    );

                    return;
                }

                setTimeout(
                    syncBodyState,
                    0,
                );
            },
            true,
        );
    }

    function installRouteTracking() {
        window.addEventListener(
            'hashchange',
            () => {
                if (
                    isDiscoverRoute()
                ) {
                    setStep(
                        'enter',
                    );
                } else {
                    syncBodyState();
                }
            },
        );

        window.addEventListener(
            'popstate',
            () => {
                if (
                    isDiscoverRoute()
                ) {
                    setStep(
                        'enter',
                    );
                } else {
                    syncBodyState();
                }
            },
        );
    }

    function mount() {
        if (
            mounted
        ) {
            syncBodyState();
            return true;
        }

        const main =
            document.querySelector(
                '.exact-main',
            );

        const originalForm =
            document.getElementById(
                'discoverForm',
            );

        const workbench =
            document.querySelector(
                '.exact-workbench',
            );

        if (
            main === null
            || originalForm === null
            || workbench === null
        ) {
            return false;
        }

        createFlowUi(
            main,
        );

        if (
            !observeDiscoveryStatus()
        ) {
            return false;
        }

        if (
            !wrapStructureActivation()
        ) {
            return false;
        }

        installSidebarTracking();
        installRouteTracking();

        mounted =
            true;

        if (
            isDiscoverRoute()
        ) {
            setStep(
                'enter',
            );
        } else {
            syncBodyState();
        }

        return true;
    }

    function ensureMounted() {
        if (
            mount()
        ) {
            return;
        }

        setTimeout(
            ensureMounted,
            80,
        );
    }

    if (
        document.readyState
        === 'loading'
    ) {
        document.addEventListener(
            'DOMContentLoaded',
            ensureMounted,
            {
                once:
                    true,
            },
        );
    } else {
        ensureMounted();
    }

    window.AgenticDiscoverFlow = {
        enter:
            () => setStep(
                'enter',
            ),

        structure:
            () => setStep(
                'structure',
            ),

        fields:
            () => setStep(
                'fields',
            ),

        step:
            () => currentStep,
    };
})();
