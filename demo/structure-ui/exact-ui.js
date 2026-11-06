/* ==========================================================
   AGENTIC LOOP — EXACT DASHBOARD ADAPTER

   IMPORTANT:
   - Keeps the existing scraper engine and app.js logic.
   - Reorganizes the current DOM into the supplied dashboard.
   - Node clicks preview only.
   - Semantic AI runs only after explicit user action.
   ========================================================== */

(() => {
    'use strict';

    const PALETTE = [
        {
            main: '#8b3fd1',
            soft: 'rgba(139, 63, 209, 0.075)',
            border: 'rgba(139, 63, 209, 0.30)',
        },
        {
            main: '#ff6238',
            soft: 'rgba(255, 98, 56, 0.075)',
            border: 'rgba(255, 98, 56, 0.28)',
        },
        {
            main: '#f3a300',
            soft: 'rgba(243, 163, 0, 0.075)',
            border: 'rgba(243, 163, 0, 0.28)',
        },
        {
            main: '#2387e8',
            soft: 'rgba(35, 135, 232, 0.075)',
            border: 'rgba(35, 135, 232, 0.28)',
        },
        {
            main: '#20a85d',
            soft: 'rgba(32, 168, 93, 0.075)',
            border: 'rgba(32, 168, 93, 0.28)',
        },
        {
            main: '#0f9b9d',
            soft: 'rgba(15, 155, 157, 0.075)',
            border: 'rgba(15, 155, 157, 0.28)',
        },
    ];

    let selectedPreviewNode = null;
    let livePreviewEnabled = true;
    let toastTimer = null;

    function stableHash(value) {
        const text = String(value ?? '');
        let hash = 2166136261;

        for (let index = 0; index < text.length; index += 1) {
            hash ^= text.charCodeAt(index);
            hash = Math.imul(hash, 16777619);
        }

        return hash >>> 0;
    }

    function paletteForNode(node) {
        const key =
            node?.id
            ?? node?.url
            ?? node?.label
            ?? 'default';

        return PALETTE[
            stableHash(key) % PALETTE.length
        ];
    }

    function toast(message) {
        const element =
            document.getElementById(
                'exactToast',
            );

        if (element === null) {
            return;
        }

        element.textContent =
            message;

        element.classList.add(
            'show',
        );

        if (toastTimer !== null) {
            clearTimeout(
                toastTimer,
            );
        }

        toastTimer =
            setTimeout(
                () => {
                    element.classList.remove(
                        'show',
                    );
                },
                2200,
            );
    }

    function getSuggestions() {
        return Array.isArray(
            activeAnalysisResult
                ?.suggestions,
        )
            ? activeAnalysisResult.suggestions
            : [];
    }

    function inferRecordCount() {
        const directCandidates = [
            activeAnalysisResult
                ?.recordCount,
            activeAnalysisResult
                ?.recordsDetected,
            activeAnalysisResult
                ?.collection
                ?.recordCount,
            activeAnalysisResult
                ?.recordCollection
                ?.recordCount,
        ];

        for (
            const candidate
            of directCandidates
        ) {
            if (
                Number.isFinite(
                    candidate,
                )
                && candidate > 0
            ) {
                return Math.round(
                    candidate,
                );
            }
        }

        let bestEstimate =
            0;

        for (
            const suggestion
            of getSuggestions()
        ) {
            const values =
                Array.isArray(
                    suggestion.representativeValues,
                )
                    ? suggestion.representativeValues
                    : [];

            const coverage =
                suggestion.recordCoverage;

            if (
                values.length > 0
                && typeof coverage === 'number'
                && coverage > 0
                && coverage <= 1
            ) {
                bestEstimate =
                    Math.max(
                        bestEstimate,
                        Math.round(
                            values.length
                            / coverage,
                        ),
                    );
            }
        }

        return bestEstimate;
    }

    function createSidebarButton(
        icon,
        label,
        action,
        active = false,
    ) {
        const button =
            document.createElement(
                'button',
            );

        button.type =
            'button';

        button.className =
            'exact-nav-button'
            + (
                active
                    ? ' active'
                    : ''
            );

        button.innerHTML = `
            <span class="exact-nav-icon">${icon}</span>
            <span class="exact-nav-label">${label}</span>
        `;

        button.addEventListener(
            'click',
            action,
        );

        return button;
    }

    function ensureLegend() {
        const section =
            document.querySelector(
                '.exact-left-workbench .structure-section',
            );

        if (
            section === null
            || section.querySelector(
                '.exact-structure-legend',
            ) !== null
        ) {
            return;
        }

        const legend =
            document.createElement(
                'div',
            );

        legend.className =
            'exact-structure-legend';

        legend.innerHTML = `
            <span class="exact-legend-item">
                <span class="exact-legend-dot page"></span>
                Page
            </span>

            <span class="exact-legend-item">
                <span class="exact-legend-dot branch"></span>
                Branch
            </span>

            <span class="exact-legend-item">
                <span class="exact-legend-dot target"></span>
                Target
            </span>

            <span class="exact-legend-item">
                <span class="exact-legend-dot preview"></span>
                Preview
            </span>

            <span class="exact-legend-item">
                <span class="exact-legend-dot selected"></span>
                Selected
            </span>
        `;

        const tree =
            document.getElementById(
                'structureTree',
            );

        section.insertBefore(
            legend,
            tree,
        );
    }

    function ensurePreviewChrome() {
        const header =
            document.querySelector(
                '#previewPanel .structure-preview-header',
            );

        if (
            header === null
            || header.querySelector(
                '.exact-preview-heading-row',
            ) !== null
        ) {
            return;
        }

        const row =
            document.createElement(
                'div',
            );

        row.className =
            'exact-preview-heading-row';

        row.innerHTML = `
            <div class="exact-preview-title-wrap">
                <span class="exact-preview-dot"></span>
                <span class="exact-preview-heading">
                    Page Preview
                </span>
            </div>

            <div class="exact-live-toggle">
                <span>Live Preview</span>
                <button
                    id="exactLivePreviewSwitch"
                    class="exact-switch on"
                    type="button"
                    aria-pressed="true"
                    title="Automatically refresh preview when a node is clicked"
                ></button>
            </div>
        `;

        header.prepend(
            row,
        );

        row.querySelector(
            '#exactLivePreviewSwitch',
        )
            ?.addEventListener(
                'click',
                event => {
                    const button =
                        event.currentTarget;

                    livePreviewEnabled =
                        !livePreviewEnabled;

                    button.classList.toggle(
                        'on',
                        livePreviewEnabled,
                    );

                    button.setAttribute(
                        'aria-pressed',
                        livePreviewEnabled
                            ? 'true'
                            : 'false',
                    );

                    if (
                        livePreviewEnabled
                        && selectedPreviewNode !== null
                    ) {
                        void previewNode(
                            selectedPreviewNode,
                        );
                    }
                },
            );

        const footer =
            document.createElement(
                'div',
            );

        footer.className =
            'exact-preview-footer';

        footer.innerHTML = `
            <div class="exact-preview-metric">
                <small>Records Detected</small>
                <strong id="exactPreviewRecords">—</strong>
            </div>

            <div class="exact-preview-metric">
                <small>Selected Element</small>
                <strong id="exactPreviewSelected">—</strong>
            </div>

            <div class="exact-preview-metric">
                <small>Confidence</small>
                <strong
                    id="exactPreviewConfidence"
                    class="good"
                >
                    —
                </strong>
            </div>

            <button
                id="exactChangeSelection"
                class="exact-change-selection"
                type="button"
            >
                ⟳&nbsp;&nbsp;Change Selection
            </button>
        `;

        document
            .getElementById(
                'previewPanel',
            )
            ?.append(
                footer,
            );

        footer.querySelector(
            '#exactChangeSelection',
        )
            ?.addEventListener(
                'click',
                () => {
                    document
                        .getElementById(
                            'structureTree',
                        )
                        ?.scrollIntoView({
                            block:
                                'nearest',
                            behavior:
                                'smooth',
                        });
                },
            );
    }

    function ensureAnalysisGate() {
        const dataPanel =
            document.getElementById(
                'scrapePlanLivePreview',
            );

        if (
            dataPanel === null
            || dataPanel.querySelector(
                '#exactAnalysisGate',
            ) !== null
        ) {
            return;
        }

        const gate =
            document.createElement(
                'div',
            );

        gate.id =
            'exactAnalysisGate';

        gate.className =
            'exact-analysis-gate';

        gate.innerHTML = `
            <div class="exact-analysis-card">
                <div class="exact-analysis-icon">✣</div>

                <strong>
                    Select a page to analyze
                </strong>

                <p id="exactAnalysisGateCopy">
                    Preview a page first. Semantic AI will run
                    only when you explicitly request field analysis.
                </p>

                <button
                    id="exactAnalyzeButton"
                    class="exact-analyze-button"
                    type="button"
                    disabled
                >
                    Analyze Scrapable Data
                </button>
            </div>
        `;

        dataPanel.append(
            gate,
        );

        gate.querySelector(
            '#exactAnalyzeButton',
        )
            ?.addEventListener(
                'click',
                () => {
                    if (
                        selectedPreviewNode === null
                    ) {
                        return;
                    }

                    gate.hidden =
                        true;

                    void analyzeNode(
                        selectedPreviewNode,
                    );
                },
            );
    }

    function setAnalysisGateReady(
        node,
    ) {
        const gate =
            document.getElementById(
                'exactAnalysisGate',
            );

        const button =
            document.getElementById(
                'exactAnalyzeButton',
            );

        const copy =
            document.getElementById(
                'exactAnalysisGateCopy',
            );

        if (
            gate === null
            || button === null
            || copy === null
        ) {
            return;
        }

        gate.hidden =
            false;

        button.disabled =
            node === null;

        if (
            node === null
        ) {
            copy.textContent =
                'Preview a page first. Semantic AI will run only when you explicitly request field analysis.';

            return;
        }

        copy.textContent =
            `Page selected: ${node.label}. Previewing does not call semantic AI. Run analysis only when you want field recommendations.`;
    }

    function csvEscape(
        value,
    ) {
        const text =
            String(
                value
                ?? '',
            );

        if (
            /[",\r\n]/u.test(
                text,
            )
        ) {
            return `"${text.replace(
                /"/gu,
                '""',
            )}"`;
        }

        return text;
    }

    function exportPreviewCsv() {

        const suggestions =
            getSuggestions();


        const detectedRecords =
            Array.isArray(
                activeAnalysisResult
                    ?.recordRows,
            )
                ? activeAnalysisResult.recordRows
                : [];


        if (
            suggestions.length
            === 0
        ) {

            toast(
                'Analyze a page before exporting data.',
            );

            return;
        }


        if (
            detectedRecords.length
            === 0
        ) {

            toast(
                'No actual detected record rows are available to export.',
            );

            return;
        }


        const selection =
            getActiveSuggestionSelection();


        const edits =
            getActiveSuggestionEdits();


        /**
         * Only user-selected fields become CSV columns.
         *
         * USER DESIRED TITLE
         *     = CSV column name.
         *
         * Real detected record
         *     = CSV row.
         */
        const columns =
            suggestions
                .map(
                    suggestion => {

                        const identity =
                            getSuggestionIdentity(
                                suggestion,
                            );


                        if (
                            !selection.has(
                                identity,
                            )
                        ) {

                            return null;
                        }


                        const fieldKey =
                            suggestion
                                .recordFieldKey;


                        if (
                            typeof fieldKey
                                !== 'string'
                            || fieldKey
                                .trim()
                                .length === 0
                        ) {

                            return null;
                        }


                        const edit =
                            edits.get(
                                identity,
                            );


                        const editedTitle =
                            typeof edit
                                ?.userDesiredTitle
                                === 'string'
                                ? edit
                                    .userDesiredTitle
                                    .trim()
                                : '';


                        return {

                            fieldKey,

                            /**
                             * AI is NOT required for export.
                             */
                            title:
                                editedTitle.length
                                    > 0
                                    ? editedTitle
                                    : suggestion
                                        .fieldName,
                        };
                    },
                )
                .filter(
                    column =>
                        column !== null,
                );


        if (
            columns.length
            === 0
        ) {

            toast(
                'Select at least one detected record field to export.',
            );

            return;
        }


        /**
         * First CSV row = user desired titles.
         */
        const rows = [
            columns.map(
                column =>
                    column.title,
            ),
        ];


        /**
         * Every following row = one REAL detected record.
         */
        for (
            const record
            of detectedRecords
        ) {

            const values =
                (
                    record
                    && typeof record.values
                        === 'object'
                    && record.values
                        !== null
                    && !Array.isArray(
                        record.values,
                    )
                )
                    ? record.values
                    : {};


            rows.push(
                columns.map(
                    column => {

                        const value =
                            values[
                                column.fieldKey
                            ];


                        return (
                            typeof value
                                === 'string'
                                ? value
                                : ''
                        );
                    },
                ),
            );
        }


        const csv =
            rows
                .map(
                    row =>
                        row
                            .map(
                                csvEscape,
                            )
                            .join(
                                ',',
                            ),
                )
                .join(
                    '\r\n',
                );


        /**
         * UTF-8 BOM helps Excel preserve
         * symbols such as ₹.
         */
        const blob =
            new Blob(
                [
                    '\uFEFF',
                    csv,
                ],
                {
                    type:
                        'text/csv;charset=utf-8',
                },
            );


        const objectUrl =
            URL.createObjectURL(
                blob,
            );


        const link =
            document.createElement(
                'a',
            );


        link.href =
            objectUrl;


        link.download =
            'detected-records.csv';


        document.body.append(
            link,
        );


        link.click();


        link.remove();


        URL.revokeObjectURL(
            objectUrl,
        );


        toast(
            String(
                detectedRecords.length,
            )
            + ' record(s) exported across '
            + String(
                columns.length,
            )
            + ' selected field(s).',
        );
    }


    function applyRowAccents() {
        document
            .querySelectorAll(
                '#scrapePlanBody tbody tr',
            )
            .forEach(
                (
                    row,
                    index,
                ) => {
                    row.style.setProperty(
                        '--row-accent',
                        PALETTE[
                            index
                            % PALETTE.length
                        ].main,
                    );
                },
            );
    }

    function syncHeaderAndMetrics() {
        const fields =
            getSuggestions().length;

        const records =
            inferRecordCount();

        const fieldElement =
            document.getElementById(
                'exactFieldsValue',
            );

        const recordElement =
            document.getElementById(
                'exactRecordsValue',
            );

        const dataCount =
            document.getElementById(
                'exactDataCount',
            );

        const previewRecords =
            document.getElementById(
                'exactPreviewRecords',
            );

        if (
            fieldElement !== null
        ) {
            fieldElement.textContent =
                String(
                    fields,
                );
        }

        if (
            recordElement !== null
        ) {
            recordElement.textContent =
                records > 0
                    ? String(
                        records,
                    )
                    : '—';
        }

        if (
            dataCount !== null
        ) {
            dataCount.textContent =
                fields > 0
                    ? `${fields} Fields Found`
                    : 'No fields analyzed';
        }

        if (
            previewRecords !== null
        ) {
            previewRecords.textContent =
                records > 0
                    ? String(
                        records,
                    )
                    : '—';
        }

        const selected =
            document.getElementById(
                'exactPreviewSelected',
            );

        const confidence =
            document.getElementById(
                'exactPreviewConfidence',
            );

        if (
            selected !== null
        ) {
            selected.textContent =
                selectedPreviewNode
                    ?.label
                ?? '—';
        }

        if (
            confidence !== null
        ) {
            confidence.textContent =
                typeof selectedPreviewNode
                    ?.confidence
                    === 'number'
                    ? `High (${
                        Math.round(
                            selectedPreviewNode.confidence
                            * 100,
                        )
                    }%)`
                    : '—';
        }

        applyRowAccents();

        const gate =
            document.getElementById(
                'exactAnalysisGate',
            );

        if (
            gate !== null
            && (
                targetAnalysisInFlight
                || (
                    activeAnalysisNode !== null
                    && activeAnalysisResult !== null
                    && activeAnalysisNode.url
                        === selectedPreviewNode
                            ?.url
                )
            )
        ) {
            gate.hidden =
                true;
        }
    }

    function styleNodeElement(
        wrapper,
        node,
    ) {
        const row =
            wrapper.querySelector(
                ':scope > .node-row',
            );

        if (
            row === null
        ) {
            return wrapper;
        }

        const palette =
            paletteForNode(
                node,
            );

        row.style.setProperty(
            '--node-accent',
            palette.main,
        );

        row.style.setProperty(
            '--node-accent-soft',
            palette.soft,
        );

        row.style.setProperty(
            '--node-accent-border',
            palette.border,
        );

        const content =
            row.querySelector(
                ':scope > .node-content',
            );

        if (
            content !== null
            && row.querySelector(
                ':scope > .node-color-dot',
            ) === null
        ) {
            const dot =
                document.createElement(
                    'span',
                );

            dot.className =
                'node-color-dot';

            dot.style.background =
                palette.main;

            row.insertBefore(
                dot,
                content,
            );
        }

        return wrapper;
    }

    function installNodeRendererAdapter() {
        if (
            typeof createNodeElement
            !== 'function'
            || createNodeElement
                .__exactDashboardWrapped
        ) {
            return;
        }

        const original =
            createNodeElement;

        const wrapped =
            function exactCreateNodeElement(
                node,
            ) {
                return styleNodeElement(
                    original(
                        node,
                    ),
                    node,
                );
            };

        wrapped.__exactDashboardWrapped =
            true;

        createNodeElement =
            wrapped;
    }

    function installPreviewOnlyClickBehavior() {
        if (
            typeof activateStructureNode
            !== 'function'
        ) {
            return;
        }

        const replacement =
            function exactActivateStructureNode(
                node,
            ) {
                selectedPreviewNode =
                    node;

                const palette =
                    paletteForNode(
                        node,
                    );

                const panel =
                    document.getElementById(
                        'previewPanel',
                    );

                if (
                    panel !== null
                ) {
                    panel.style.setProperty(
                        '--preview-accent',
                        palette.main,
                    );

                    panel.style.setProperty(
                        '--preview-accent-soft',
                        palette.soft,
                    );

                    panel.style.setProperty(
                        '--preview-accent-border',
                        palette.border,
                    );
                }

                if (
                    livePreviewEnabled
                ) {
                    void previewNode(
                        node,
                    );

                } else {
                    activePreviewNodeId =
                        node.id;

                    renderTree();
                }

                setAnalysisGateReady(
                    node,
                );

                syncHeaderAndMetrics();
            };

        activateStructureNode =
            replacement;
    }

    function createTopbar(
        main,
    ) {
        const topbar =
            document.createElement(
                'header',
            );

        topbar.className =
            'exact-topbar';

        topbar.innerHTML = `
            <div class="exact-title-block">
                <h1>Structure Discovery</h1>
                <p>Find and extract any data from any website</p>
            </div>

            <div class="exact-target-bar">
                <span class="exact-target-label">
                    Target Page:
                </span>

                <input
                    id="exactTargetInput"
                    class="exact-target-input"
                    type="text"
                    placeholder="https://example.com"
                    autocomplete="off"
                >

                <button
                    id="exactTargetGo"
                    class="exact-target-go"
                    type="button"
                    title="Open target"
                >
                    ↗
                </button>
            </div>

            <div class="exact-stat green">
                <span class="exact-stat-icon">▣</span>
                <span class="exact-stat-label">Records Detected</span>
                <strong
                    id="exactRecordsValue"
                    class="exact-stat-value"
                >
                    —
                </strong>
            </div>

            <div class="exact-stat purple">
                <span class="exact-stat-icon">▧</span>
                <span class="exact-stat-label">Fields Identified</span>
                <strong
                    id="exactFieldsValue"
                    class="exact-stat-value"
                >
                    0
                </strong>
            </div>

            <button
                id="exactReanalyze"
                class="exact-reanalyze"
                type="button"
            >
                ⟳&nbsp;&nbsp;Re-analyze Target
            </button>
        `;

        main.append(
            topbar,
        );

        const proxyInput =
            topbar.querySelector(
                '#exactTargetInput',
            );

        const realInput =
            document.getElementById(
                'websiteInput',
            );

        if (
            proxyInput !== null
            && realInput !== null
        ) {
            proxyInput.value =
                realInput.value;

            proxyInput.addEventListener(
                'input',
                () => {
                    realInput.value =
                        proxyInput.value;
                },
            );

            realInput.addEventListener(
                'input',
                () => {
                    proxyInput.value =
                        realInput.value;
                },
            );
        }

        const submitTarget =
            () => {
                if (
                    realInput === null
                ) {
                    return;
                }

                try {
                    const normalized =
                        normalizeWebsiteInput(
                            proxyInput.value,
                        );

                    proxyInput.value =
                        normalized;

                    realInput.value =
                        normalized;

                    void discoverWebsite(
                        normalized,
                    );

                } catch (
                    error
                ) {
                    toast(
                        error instanceof Error
                            ? error.message
                            : 'Enter a valid URL.',
                    );
                }
            };

        topbar
            .querySelector(
                '#exactTargetGo',
            )
            ?.addEventListener(
                'click',
                submitTarget,
            );

        proxyInput
            ?.addEventListener(
                'keydown',
                event => {
                    if (
                        event.key
                        === 'Enter'
                    ) {
                        event.preventDefault();
                        submitTarget();
                    }
                },
            );

        topbar
            .querySelector(
                '#exactReanalyze',
            )
            ?.addEventListener(
                'click',
                submitTarget,
            );
    }

    function createSidebar(
        app,
        openPlanDrawer,
    ) {
        const sidebar =
            document.createElement(
                'aside',
            );

        sidebar.className =
            'exact-sidebar';

        const brand =
            document.createElement(
                'div',
            );

        brand.className =
            'exact-brand';

        brand.innerHTML = `
            <div class="exact-brand-mark">◇</div>
        `;

        const nav =
            document.createElement(
                'nav',
            );

        nav.className =
            'exact-nav';

        nav.append(
            createSidebarButton(
                '⌂',
                'Discover',
                () => {
                    document
                        .getElementById(
                            'exactTargetInput',
                        )
                        ?.focus();
                },
            ),

            createSidebarButton(
                '▦',
                'Structure',
                () => {
                    document
                        .querySelector(
                            '.structure-section',
                        )
                        ?.scrollIntoView({
                            behavior:
                                'smooth',
                            block:
                                'start',
                        });
                },
                true,
            ),

            createSidebarButton(
                '▤',
                'Scrape Plan',
                openPlanDrawer,
            ),

            createSidebarButton(
                '◩',
                'Results',
                () => toast(
                    'Results view will connect to ResultStore output.',
                ),
            ),

            createSidebarButton(
                '◷',
                'History',
                () => toast(
                    'History view is planned for persisted runs.',
                ),
            ),

            createSidebarButton(
                '⚙',
                'Settings',
                () => toast(
                    'Settings panel is not connected yet.',
                ),
            ),
        );

        const spacer =
            document.createElement(
                'div',
            );

        spacer.className =
            'exact-nav-spacer';

        const help =
            createSidebarButton(
                '?',
                'Help',
                () => toast(
                    'Select a page, review its preview, then analyze fields.',
                ),
            );

        sidebar.append(
            brand,
            nav,
            spacer,
            help,
        );

        app.append(
            sidebar,
        );
    }

    function createDataActions(
        host,
    ) {
        const actions =
            document.createElement(
                'div',
            );

        actions.className =
            'exact-data-actions';

        actions.innerHTML = `
            <button
                id="exactClearFields"
                class="exact-action clear"
                type="button"
            >
                Clear All
            </button>

            <button
                id="exactExportPlan"
                class="exact-action export"
                type="button"
            >
                ▣&nbsp;&nbsp;Export Data (CSV)
            </button>

            <button
                id="exactScrapeSelected"
                class="exact-action scrape"
                type="button"
            >
                🚀&nbsp;&nbsp;Scrape Selected Data
            </button>
        `;

        host.append(
            actions,
        );

        actions
            .querySelector(
                '#exactClearFields',
            )
            ?.addEventListener(
                'click',
                () => {
                    try {
                        const selection =
                            getActiveSuggestionSelection();

                        selection.clear();

                        renderScrapePlanAnalysis();

                        syncHeaderAndMetrics();

                    } catch {
                        toast(
                            'Analyze a page before changing fields.',
                        );
                    }
                },
            );


        actions
            .querySelector(
                '#exactScrapeSelected',
            )
            ?.addEventListener(
                'click',
                () => {
                    const button =
                        document.getElementById(
                            'scrapeButton',
                        );

                    if (
                        button === null
                        || button.disabled
                    ) {
                        toast(
                            'Select a target and at least one valid field first.',
                        );

                        return;
                    }

                    button.click();
                },
            );
    }

    /**
     * Reliable CSV export event owner.
     *
     * The dashboard may rebuild its action buttons,
     * therefore bind at document level instead of
     * binding directly to one temporary button node.
     */
    if (
        document.documentElement
            .dataset
            .exactCsvExportBound
        !== 'true'
    ) {

        document.documentElement
            .dataset
            .exactCsvExportBound =
                'true';


        document.addEventListener(
            'click',
            event => {

                const element =
                    event.target
                    instanceof Element
                        ? event.target.closest(
                            '#exactExportPlan',
                        )
                        : null;


                if (
                    element === null
                ) {

                    return;
                }


                event.preventDefault();

                event.stopImmediatePropagation();


                console.log(
                    '[CSV Export] Export button clicked.',
                );


                console.log(
                    '[CSV Export] detected records:',
                    Array.isArray(
                        activeAnalysisResult
                            ?.recordRows,
                    )
                        ? activeAnalysisResult
                            .recordRows
                            .length
                        : 0,
                );


                try {

                    exportPreviewCsv();

                } catch (
                    error
                ) {

                    console.error(
                        '[CSV Export] Failed:',
                        error,
                    );


                    toast(
                        error instanceof Error
                            ? error.message
                            : 'CSV export failed.',
                    );
                }
            },
            true,
        );
    }


    function createBottom(
        main,
    ) {
        const bottom =
            document.createElement(
                'section',
            );

        bottom.className =
            'exact-bottom';

        bottom.innerHTML = `
            <div class="exact-flow-card">

                <div class="exact-how">
                    <span>↟</span>
                    <span>How it works</span>
                </div>

                <div class="exact-flow-step">
                    <span class="exact-flow-number">1</span>

                    <div class="exact-flow-copy">
                        <strong>Discover</strong>
                        <span>
                            We analyze the page and find
                            repeating structures
                        </span>
                    </div>
                </div>

                <div class="exact-flow-step">
                    <span class="exact-flow-number">2</span>

                    <div class="exact-flow-copy">
                        <strong>Preview</strong>
                        <span>
                            Click any element to see
                            current examples
                        </span>
                    </div>
                </div>

                <div class="exact-flow-step">
                    <span class="exact-flow-number">3</span>

                    <div class="exact-flow-copy">
                        <strong>Review Fields</strong>
                        <span>
                            AI suggests the best data
                            to extract
                        </span>
                    </div>
                </div>

                <div class="exact-flow-step">
                    <span class="exact-flow-number">4</span>

                    <div class="exact-flow-copy">
                        <strong>Scrape</strong>
                        <span>
                            Extract your data in
                            structured format
                        </span>
                    </div>
                </div>

            </div>

            <div class="exact-ai-card">
                <small>AI Powered by</small>

                <div class="exact-ai-model">
                    <span class="exact-ai-dot">✣</span>
                    <span>
                        z-ai/glm-5.3-flash
                    </span>
                </div>
            </div>
        `;

        main.append(
            bottom,
        );
    }

    function createPlanDrawer(
        app,
        scrapePlanCard,
    ) {
        const backdrop =
            document.createElement(
                'div',
            );

        backdrop.className =
            'exact-drawer-backdrop';

        const drawer =
            document.createElement(
                'aside',
            );

        drawer.className =
            'exact-plan-drawer';

        const head =
            document.createElement(
                'div',
            );

        head.className =
            'exact-drawer-head';

        head.innerHTML = `
            <strong>Scrape Plan</strong>

            <button
                class="exact-drawer-close"
                type="button"
            >
                ×
            </button>
        `;

        drawer.append(
            head,
            scrapePlanCard,
        );

        document.body.append(
            backdrop,
            drawer,
        );

        const close =
            () => {
                backdrop.classList.remove(
                    'open',
                );

                drawer.classList.remove(
                    'open',
                );
            };

        const open =
            () => {
                backdrop.classList.add(
                    'open',
                );

                drawer.classList.add(
                    'open',
                );
            };

        backdrop.addEventListener(
            'click',
            close,
        );

        head.querySelector(
            '.exact-drawer-close',
        )
            ?.addEventListener(
                'click',
                close,
            );

        return open;
    }

    function buildDashboard() {
        if (
            document.getElementById(
                'exactAgenticDashboard',
            ) !== null
        ) {
            return;
        }

        ensurePreviewUi();
        ensureScrapePlanUi();

        installNodeRendererAdapter();
        installPreviewOnlyClickBehavior();

        const discoveryShell =
            document.getElementById(
                'structureDiscoveryPreviewShell',
            );

        const dataPreview =
            document.getElementById(
                'scrapePlanLivePreview',
            );

        const scrapePlanCard =
            findScrapePlanCard();

        if (
            discoveryShell === null
            || dataPreview === null
            || scrapePlanCard === null
        ) {
            throw new Error(
                'Exact dashboard could not locate the existing Structure Discovery UI.',
            );
        }

        const app =
            document.createElement(
                'div',
            );

        app.id =
            'exactAgenticDashboard';

        app.className =
            'exact-app';

        const main =
            document.createElement(
                'main',
            );

        main.className =
            'exact-main';

        const openPlanDrawer =
            createPlanDrawer(
                app,
                scrapePlanCard,
            );

        createSidebar(
            app,
            openPlanDrawer,
        );

        createTopbar(
            main,
        );

        const workbench =
            document.createElement(
                'section',
            );

        workbench.className =
            'exact-workbench';

        const left =
            document.createElement(
                'div',
            );

        left.className =
            'exact-left-workbench';

        const dataHost =
            document.createElement(
                'div',
            );

        dataHost.className =
            'exact-data-host';

        left.append(
            discoveryShell,
        );

        dataHost.append(
            dataPreview,
        );

        workbench.append(
            left,
            dataHost,
        );

        main.append(
            workbench,
        );

        createDataActions(
            dataHost,
        );

        createBottom(
            main,
        );

        app.append(
            main,
        );

        const toastElement =
            document.createElement(
                'div',
            );

        toastElement.id =
            'exactToast';

        toastElement.className =
            'exact-toast';

        document.body.append(
            app,
            toastElement,
        );

        document.body.classList.add(
            'exact-dashboard-ready',
        );

        ensureLegend();
        ensurePreviewChrome();
        ensureAnalysisGate();
        setAnalysisGateReady(
            null,
        );

        const previewHeader =
            document.querySelector(
                '#scrapePlanLivePreview .scrape-plan-preview-header',
            );

        if (
            previewHeader !== null
        ) {
            const count =
                document.createElement(
                    'span',
                );

            count.id =
                'exactDataCount';

            count.className =
                'exact-data-count';

            count.textContent =
                'No fields analyzed';

            previewHeader.append(
                count,
            );
        }

        const observer =
            new MutationObserver(
                () => {
                    syncHeaderAndMetrics();
                    applyRowAccents();
                },
            );

        observer.observe(
            document.getElementById(
                'structureTree',
            ),
            {
                childList:
                    true,
                subtree:
                    true,
            },
        );

        observer.observe(
            document.getElementById(
                'scrapePlanBody',
            ),
            {
                childList:
                    true,
                subtree:
                    true,
            },
        );

        // Re-render once through the wrapped node renderer
        // when a tree already exists.
        if (
            typeof renderTree
            === 'function'
        ) {
            renderTree();
        }

        syncHeaderAndMetrics();
    }

    buildDashboard();
})();
