import fs from 'node:fs';
import path from 'node:path';

const root =
    process.cwd();

const uiDir =
    path.join(
        root,
        'demo',
        'structure-ui',
    );

const indexFile =
    path.join(
        uiDir,
        'index.html',
    );

const jsFile =
    path.join(
        uiDir,
        'activity-ui.js',
    );

const cssFile =
    path.join(
        uiDir,
        'activity-ui.css',
    );


if (
    !fs.existsSync(
        indexFile,
    )
) {
    throw new Error(
        'demo/structure-ui/index.html was not found. Run this from C:\\Users\\Vikas\\scraper.',
    );
}


/* =========================================================
   ACTIVITY UI JAVASCRIPT
   ========================================================= */

const activityJs =
`/* ==========================================================
   AGENTIC LOOP — ACTIVITY MONITOR

   Purpose:
   - Gives users visibility into scraper execution.
   - Captures UI/API lifecycle without changing scraper logic.
   - Avoids storing page bodies, cookies, tokens or form values.
   ========================================================== */

(() => {
    'use strict';

    const STORAGE_KEY =
        'agentic-loop.activity.v1';

    const MAX_EVENTS =
        200;

    const stages = [
        'REQUEST',
        'BROWSER',
        'ACCESS',
        'RENDER',
        'STRUCTURE',
        'RECORDS',
        'FIELDS',
        'AI',
        'RESULT',
    ];

    let events =
        [];

    let filter =
        'all';

    let drawer =
        null;

    let backdrop =
        null;

    let list =
        null;

    let statusElement =
        null;

    let navButton =
        null;

    let pipelineHost =
        null;

    let pendingRequests =
        0;

    const pipelineState =
        new Map(
            stages.map(
                stage => [
                    stage,
                    'waiting',
                ],
            ),
        );


    function loadEvents() {

        try {

            const stored =
                sessionStorage.getItem(
                    STORAGE_KEY,
                );

            if (
                stored === null
            ) {
                return;
            }

            const parsed =
                JSON.parse(
                    stored,
                );

            if (
                Array.isArray(
                    parsed,
                )
            ) {
                events =
                    parsed.slice(
                        -MAX_EVENTS,
                    );
            }

        } catch {
            events =
                [];
        }
    }


    function saveEvents() {

        try {

            sessionStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(
                    events.slice(
                        -MAX_EVENTS,
                    ),
                ),
            );

        } catch {
            // Session persistence is best-effort only.
        }
    }


    function nowTime() {

        return new Date()
            .toLocaleTimeString(
                [],
                {
                    hour:
                        '2-digit',

                    minute:
                        '2-digit',

                    second:
                        '2-digit',
                },
            );
    }


    function safeUrl(
        input,
    ) {

        try {

            const url =
                new URL(
                    String(
                        input,
                    ),
                    window.location.href,
                );

            return (
                url.origin
                + url.pathname
            );

        } catch {

            return String(
                input
                ?? '',
            )
                .split(
                    '?',
                )[0]
                .split(
                    '#',
                )[0];
        }
    }


    function makeId() {

        return (
            Date.now().toString(
                36,
            )
            + '-'
            + Math.random()
                .toString(
                    36,
                )
                .slice(
                    2,
                    8,
                )
        );
    }


    function stageIcon(
        level,
    ) {

        switch (
            level
        ) {

            case 'success':
                return '✓';

            case 'warning':
                return '⚠';

            case 'error':
                return '×';

            case 'running':
                return '◉';

            default:
                return '•';
        }
    }


    function addEvent({
        level =
            'info',

        stage =
            'SYSTEM',

        message,

        detail =
            '',

        technical =
            '',
    }) {

        const entry = {
            id:
                makeId(),

            time:
                nowTime(),

            timestamp:
                Date.now(),

            level,

            stage,

            message:
                String(
                    message
                    ?? '',
                ),

            detail:
                String(
                    detail
                    ?? '',
                ),

            technical:
                String(
                    technical
                    ?? '',
                ),
        };


        events.push(
            entry,
        );


        if (
            events.length
            > MAX_EVENTS
        ) {
            events =
                events.slice(
                    -MAX_EVENTS,
                );
        }


        saveEvents();

        renderEvents();

        syncSidebarStatus();

        return entry;
    }


    function setPipeline(
        stage,
        state,
    ) {

        if (
            !pipelineState.has(
                stage,
            )
        ) {
            return;
        }


        pipelineState.set(
            stage,
            state,
        );

        renderPipeline();
    }


    function resetPipeline() {

        for (
            const stage
            of stages
        ) {

            pipelineState.set(
                stage,
                'waiting',
            );
        }

        renderPipeline();
    }


    function renderPipeline() {

        if (
            pipelineHost === null
        ) {
            return;
        }


        pipelineHost.innerHTML =
            '';


        for (
            const stage
            of stages
        ) {

            const state =
                pipelineState.get(
                    stage,
                )
                ?? 'waiting';


            const item =
                document.createElement(
                    'div',
                );


            item.className =
                'agentic-activity-pipeline-step '
                + state;


            item.innerHTML =
                \`
                <span class="agentic-pipeline-dot"></span>
                <span>\${stage}</span>
            \`;


            pipelineHost.append(
                item,
            );
        }
    }


    function getVisibleEvents() {

        if (
            filter === 'warning'
        ) {

            return events.filter(
                event =>
                    event.level
                    === 'warning',
            );
        }


        if (
            filter === 'error'
        ) {

            return events.filter(
                event =>
                    event.level
                    === 'error',
            );
        }


        return events;
    }


    function renderEvents() {

        if (
            list === null
        ) {
            return;
        }


        const visible =
            getVisibleEvents();


        list.innerHTML =
            '';


        if (
            visible.length === 0
        ) {

            const empty =
                document.createElement(
                    'div',
                );


            empty.className =
                'agentic-activity-empty';


            empty.innerHTML =
                \`
                <strong>No activity yet</strong>
                <span>
                    Start discovery or analysis and execution
                    events will appear here.
                </span>
            \`;


            list.append(
                empty,
            );


            return;
        }


        for (
            const entry
            of [
                ...visible,
            ].reverse()
        ) {

            const row =
                document.createElement(
                    'article',
                );


            row.className =
                'agentic-activity-entry '
                + entry.level;


            const technical =
                entry.technical
                    ? \`
                        <details class="agentic-activity-technical">
                            <summary>
                                Technical details
                            </summary>

                            <pre></pre>
                        </details>
                    \`
                    : '';


            row.innerHTML =
                \`
                <div class="agentic-activity-entry-icon">
                    \${stageIcon(
                        entry.level,
                    )}
                </div>

                <div class="agentic-activity-entry-body">

                    <div class="agentic-activity-entry-top">
                        <span class="agentic-activity-stage">
                            \${entry.stage}
                        </span>

                        <time>
                            \${entry.time}
                        </time>
                    </div>

                    <strong class="agentic-activity-message"></strong>

                    <span class="agentic-activity-detail"></span>

                    \${technical}

                </div>
            \`;


            row.querySelector(
                '.agentic-activity-message',
            ).textContent =
                entry.message;


            const detail =
                row.querySelector(
                    '.agentic-activity-detail',
                );


            detail.textContent =
                entry.detail;


            if (
                entry.detail.length === 0
            ) {
                detail.hidden =
                    true;
            }


            const pre =
                row.querySelector(
                    'pre',
                );


            if (
                pre !== null
            ) {
                pre.textContent =
                    entry.technical;
            }


            list.append(
                row,
            );
        }
    }


    function latestImportantEvent() {

        return [
            ...events,
        ]
            .reverse()
            .find(
                event =>
                    event.level
                    === 'error'
                    || event.level
                        === 'warning'
                    || event.level
                        === 'success'
                    || event.level
                        === 'running',
            );
    }


    function syncSidebarStatus() {

        if (
            statusElement === null
        ) {
            return;
        }


        const dot =
            statusElement.querySelector(
                '.agentic-activity-mini-dot',
            );


        const title =
            statusElement.querySelector(
                'strong',
            );


        const subtitle =
            statusElement.querySelector(
                'span',
            );


        if (
            pendingRequests > 0
        ) {

            statusElement.dataset.state =
                'running';

            title.textContent =
                'Running';

            subtitle.textContent =
                'Agentic Loop is working';

            return;
        }


        const latest =
            latestImportantEvent();


        if (
            latest === undefined
        ) {

            statusElement.dataset.state =
                'ready';

            title.textContent =
                'Ready';

            subtitle.textContent =
                'No active run';

            return;
        }


        statusElement.dataset.state =
            latest.level;


        if (
            latest.level === 'error'
        ) {

            title.textContent =
                'Needs attention';

            subtitle.textContent =
                latest.message;

            return;
        }


        if (
            latest.level === 'warning'
        ) {

            title.textContent =
                'Completed with warning';

            subtitle.textContent =
                latest.message;

            return;
        }


        title.textContent =
            'Ready';

        subtitle.textContent =
            latest.message;


        void dot;
    }


    function openDrawer() {

        drawer
            ?.classList.add(
                'open',
            );

        backdrop
            ?.classList.add(
                'open',
            );

        navButton
            ?.classList.add(
                'active',
            );

        renderEvents();
        renderPipeline();
    }


    function closeDrawer() {

        drawer
            ?.classList.remove(
                'open',
            );

        backdrop
            ?.classList.remove(
                'open',
            );

        navButton
            ?.classList.remove(
                'active',
            );
    }


    function createDrawer() {

        backdrop =
            document.createElement(
                'div',
            );

        backdrop.className =
            'agentic-activity-backdrop';


        drawer =
            document.createElement(
                'aside',
            );

        drawer.id =
            'agenticActivityDrawer';

        drawer.className =
            'agentic-activity-drawer';


        drawer.innerHTML =
            \`
            <header class="agentic-activity-header">

                <div>
                    <span class="agentic-activity-eyebrow">
                        EXECUTION OBSERVABILITY
                    </span>

                    <h2>
                        Activity
                    </h2>

                    <p>
                        See what Agentic Loop is doing during each run.
                    </p>
                </div>

                <button
                    id="agenticActivityClose"
                    class="agentic-activity-close"
                    type="button"
                    aria-label="Close activity"
                >
                    ×
                </button>

            </header>


            <section class="agentic-activity-current">

                <div class="agentic-activity-current-title">
                    <span class="agentic-live-dot"></span>

                    <div>
                        <strong>
                            Current Run
                        </strong>

                        <span>
                            Live execution pipeline
                        </span>
                    </div>
                </div>

                <div
                    id="agenticActivityPipeline"
                    class="agentic-activity-pipeline"
                ></div>

            </section>


            <section class="agentic-activity-toolbar">

                <div class="agentic-activity-filters">

                    <button
                        type="button"
                        data-filter="all"
                        class="active"
                    >
                        All
                    </button>

                    <button
                        type="button"
                        data-filter="warning"
                    >
                        Warnings
                    </button>

                    <button
                        type="button"
                        data-filter="error"
                    >
                        Errors
                    </button>

                </div>

                <button
                    id="agenticActivityClear"
                    type="button"
                    class="agentic-activity-clear"
                >
                    Clear
                </button>

            </section>


            <section
                id="agenticActivityList"
                class="agentic-activity-list"
            ></section>
        `;


        document.body.append(
            backdrop,
            drawer,
        );


        list =
            drawer.querySelector(
                '#agenticActivityList',
            );


        pipelineHost =
            drawer.querySelector(
                '#agenticActivityPipeline',
            );


        drawer
            .querySelector(
                '#agenticActivityClose',
            )
            ?.addEventListener(
                'click',
                closeDrawer,
            );


        backdrop.addEventListener(
            'click',
            closeDrawer,
        );


        drawer
            .querySelectorAll(
                '[data-filter]',
            )
            .forEach(
                button => {

                    button.addEventListener(
                        'click',
                        () => {

                            filter =
                                button.dataset.filter
                                ?? 'all';


                            drawer
                                .querySelectorAll(
                                    '[data-filter]',
                                )
                                .forEach(
                                    item =>
                                        item.classList.remove(
                                            'active',
                                        ),
                                );


                            button.classList.add(
                                'active',
                            );


                            renderEvents();
                        },
                    );
                },
            );


        drawer
            .querySelector(
                '#agenticActivityClear',
            )
            ?.addEventListener(
                'click',
                () => {

                    events =
                        [];

                    saveEvents();

                    resetPipeline();

                    renderEvents();

                    syncSidebarStatus();


                    addEvent({
                        stage:
                            'SYSTEM',

                        level:
                            'info',

                        message:
                            'Activity history cleared.',
                    });
                },
            );
    }


    function createSidebarEntry() {

        const nav =
            document.querySelector(
                '.exact-nav',
            );


        if (
            nav === null
            || document.getElementById(
                'agenticActivityNav',
            ) !== null
        ) {
            return;
        }


        navButton =
            document.createElement(
                'button',
            );


        navButton.id =
            'agenticActivityNav';

        navButton.type =
            'button';

        navButton.className =
            'exact-nav-button agentic-activity-nav';


        navButton.innerHTML =
            \`
            <span class="exact-nav-icon">
                ≋
            </span>

            <span class="exact-nav-label">
                Activity
            </span>

            <span
                id="agenticActivityBadge"
                class="agentic-activity-badge"
            ></span>
        `;


        navButton.addEventListener(
            'click',
            openDrawer,
        );


        const buttons =
            [
                ...nav.querySelectorAll(
                    '.exact-nav-button',
                ),
            ];


        const history =
            buttons.find(
                button =>
                    button.textContent
                        ?.includes(
                            'History',
                        ),
            );


        if (
            history !== undefined
        ) {

            nav.insertBefore(
                navButton,
                history,
            );

        } else {

            nav.append(
                navButton,
            );
        }


        const sidebar =
            document.querySelector(
                '.exact-sidebar',
            );


        const spacer =
            sidebar
                ?.querySelector(
                    '.exact-nav-spacer',
                );


        if (
            sidebar === null
            || spacer === null
        ) {
            return;
        }


        statusElement =
            document.createElement(
                'button',
            );


        statusElement.type =
            'button';

        statusElement.className =
            'agentic-activity-mini-status';

        statusElement.dataset.state =
            'ready';


        statusElement.innerHTML =
            \`
            <span class="agentic-activity-mini-dot"></span>

            <span class="agentic-activity-mini-copy">
                <strong>Ready</strong>
                <span>No active run</span>
            </span>
        `;


        statusElement.addEventListener(
            'click',
            openDrawer,
        );


        sidebar.insertBefore(
            statusElement,
            spacer,
        );


        syncSidebarStatus();
    }


    function operationForUrl(
        requestUrl,
    ) {

        const clean =
            safeUrl(
                requestUrl,
            );


        if (
            clean.includes(
                '/api/structure/discover',
            )
        ) {

            return {
                stage:
                    'STRUCTURE',

                start:
                    'Discovering website structure...',

                success:
                    'Structure discovery complete.',

                pipelineStart: [
                    'REQUEST',
                    'BROWSER',
                    'ACCESS',
                    'RENDER',
                    'STRUCTURE',
                ],

                pipelineSuccess: [
                    'REQUEST',
                    'BROWSER',
                    'ACCESS',
                    'RENDER',
                    'STRUCTURE',
                ],
            };
        }


        if (
            clean.includes(
                '/api/structure/preview',
            )
        ) {

            return {
                stage:
                    'RENDER',

                start:
                    'Loading page preview...',

                success:
                    'Page preview ready.',

                pipelineStart: [
                    'BROWSER',
                    'RENDER',
                ],

                pipelineSuccess: [
                    'BROWSER',
                    'RENDER',
                ],
            };
        }


        if (
            clean.includes(
                '/api/structure/analyze-target',
            )
        ) {

            return {
                stage:
                    'RECORDS',

                start:
                    'Analyzing records and fields...',

                success:
                    'Target analysis complete.',

                pipelineStart: [
                    'RECORDS',
                    'FIELDS',
                ],

                pipelineSuccess: [
                    'RECORDS',
                    'FIELDS',
                ],
            };
        }


        if (
            clean.includes(
                '/api/structure/scrape-selected',
            )
        ) {

            return {
                stage:
                    'RESULT',

                start:
                    'Scraping selected data...',

                success:
                    'Scrape completed.',

                pipelineStart: [
                    'RESULT',
                ],

                pipelineSuccess: [
                    'RESULT',
                ],
            };
        }


        if (
            clean.includes(
                '/api/',
            )
        ) {

            return {
                stage:
                    'REQUEST',

                start:
                    'Sending request...',

                success:
                    'Request completed.',

                pipelineStart: [
                    'REQUEST',
                ],

                pipelineSuccess: [
                    'REQUEST',
                ],
            };
        }


        return null;
    }


    function extractSummary(
        payload,
    ) {

        if (
            payload === null
            || typeof payload
                !== 'object'
        ) {
            return '';
        }


        const parts =
            [];


        const nodeCount =
            payload.nodeCount
            ?? payload.discoveredCount
            ?? payload.totalNodes;


        if (
            Number.isFinite(
                nodeCount,
            )
        ) {

            parts.push(
                \`\${nodeCount} nodes discovered\`,
            );
        }


        const recordCount =
            payload.recordCount
            ?? payload.recordsDetected
            ?? payload.recordAnalysis
                ?.recordCount
            ?? payload.collection
                ?.recordCount;


        if (
            Number.isFinite(
                recordCount,
            )
        ) {

            parts.push(
                \`\${recordCount} records detected\`,
            );
        }


        const fieldCount =
            payload.suggestionCount
            ?? (
                Array.isArray(
                    payload.suggestions,
                )
                    ? payload.suggestions.length
                    : undefined
            );


        if (
            Number.isFinite(
                fieldCount,
            )
        ) {

            parts.push(
                \`\${fieldCount} fields identified\`,
            );
        }


        const warningCount =
            payload.warningCount;


        if (
            Number.isFinite(
                warningCount,
            )
            && warningCount > 0
        ) {

            parts.push(
                \`\${warningCount} warning\${warningCount === 1 ? '' : 's'}\`,
            );
        }


        return parts.join(
            ' · ',
        );
    }


    function semanticStateFromPayload(
        payload,
    ) {

        if (
            payload === null
            || typeof payload
                !== 'object'
        ) {
            return;
        }


        const semantic =
            payload.semanticStatus;


        if (
            typeof semantic
            !== 'string'
        ) {
            return;
        }


        const normalized =
            semantic.toUpperCase();


        if (
            normalized.includes(
                'SUCCESS',
            )
            || normalized.includes(
                'COMPLETE',
            )
        ) {

            setPipeline(
                'AI',
                'success',
            );


            addEvent({
                stage:
                    'AI',

                level:
                    'success',

                message:
                    'Semantic field analysis completed.',
            });


            return;
        }


        if (
            normalized.includes(
                'DISABLED',
            )
            || normalized.includes(
                'SKIPPED',
            )
        ) {

            setPipeline(
                'AI',
                'waiting',
            );


            addEvent({
                stage:
                    'AI',

                level:
                    'info',

                message:
                    'Semantic AI was not used.',

                detail:
                    'Deterministic field discovery remains available.',
            });


            return;
        }


        setPipeline(
            'AI',
            'warning',
        );


        addEvent({
            stage:
                'AI',

            level:
                'warning',

            message:
                'Semantic analysis completed with fallback.',

            detail:
                semantic,
        });
    }


    function installFetchMonitor() {

        if (
            window.fetch
                .__agenticActivityWrapped
        ) {
            return;
        }


        const original =
            window.fetch.bind(
                window,
            );


        const wrapped =
            async function activityFetch(
                input,
                init,
            ) {

                const requestUrl =
                    typeof input
                        === 'string'
                        ? input
                        : input?.url;


                const operation =
                    operationForUrl(
                        requestUrl,
                    );


                if (
                    operation === null
                ) {

                    return original(
                        input,
                        init,
                    );
                }


                const started =
                    performance.now();


                pendingRequests +=
                    1;


                for (
                    const stage
                    of operation.pipelineStart
                ) {

                    setPipeline(
                        stage,
                        'running',
                    );
                }


                addEvent({
                    stage:
                        operation.stage,

                    level:
                        'running',

                    message:
                        operation.start,

                    detail:
                        safeUrl(
                            requestUrl,
                        ),
                });


                syncSidebarStatus();


                try {

                    const response =
                        await original(
                            input,
                            init,
                        );


                    const duration =
                        Math.round(
                            performance.now()
                            - started,
                        );


                    if (
                        !response.ok
                    ) {

                        for (
                            const stage
                            of operation.pipelineStart
                        ) {

                            setPipeline(
                                stage,
                                'error',
                            );
                        }


                        addEvent({
                            stage:
                                operation.stage,

                            level:
                                'error',

                            message:
                                \`Request failed with HTTP \${response.status}.\`,

                            detail:
                                \`\${duration} ms\`,

                            technical:
                                \`\${safeUrl(requestUrl)}\\nHTTP \${response.status}\`,
                        });


                        return response;
                    }


                    for (
                        const stage
                        of operation.pipelineSuccess
                    ) {

                        setPipeline(
                            stage,
                            'success',
                        );
                    }


                    addEvent({
                        stage:
                            operation.stage,

                        level:
                            'success',

                        message:
                            operation.success,

                        detail:
                            \`\${duration} ms\`,
                    });


                    const contentType =
                        response.headers.get(
                            'content-type',
                        )
                        ?? '';


                    if (
                        contentType.includes(
                            'application/json',
                        )
                    ) {

                        void response
                            .clone()
                            .json()
                            .then(
                                payload => {

                                    const summary =
                                        extractSummary(
                                            payload,
                                        );


                                    if (
                                        summary.length > 0
                                    ) {

                                        addEvent({
                                            stage:
                                                operation.stage,

                                            level:
                                                'info',

                                            message:
                                                'Run details updated.',

                                            detail:
                                                summary,
                                        });
                                    }


                                    if (
                                        safeUrl(
                                            requestUrl,
                                        ).includes(
                                            '/api/structure/analyze-target',
                                        )
                                    ) {

                                        semanticStateFromPayload(
                                            payload,
                                        );
                                    }
                                },
                            )
                            .catch(
                                () => {
                                    // Response inspection is optional.
                                },
                            );
                    }


                    return response;

                } catch (
                    error
                ) {

                    const duration =
                        Math.round(
                            performance.now()
                            - started,
                        );


                    for (
                        const stage
                        of operation.pipelineStart
                    ) {

                        setPipeline(
                            stage,
                            'error',
                        );
                    }


                    addEvent({
                        stage:
                            operation.stage,

                        level:
                            'error',

                        message:
                            'Request failed.',

                        detail:
                            \`\${duration} ms\`,

                        technical:
                            error instanceof Error
                                ? error.message
                                : String(
                                    error,
                                ),
                    });


                    throw error;

                } finally {

                    pendingRequests =
                        Math.max(
                            0,
                            pendingRequests
                            - 1,
                        );


                    syncSidebarStatus();
                }
            };


        wrapped.__agenticActivityWrapped =
            true;


        window.fetch =
            wrapped;
    }


    function installActionMonitor() {

        document.addEventListener(
            'click',
            event => {

                const target =
                    event.target
                    instanceof Element
                        ? event.target
                        : null;


                if (
                    target === null
                ) {
                    return;
                }


                if (
                    target.closest(
                        '#exactTargetGo, #discoverButton',
                    )
                ) {

                    resetPipeline();


                    addEvent({
                        stage:
                            'REQUEST',

                        level:
                            'info',

                        message:
                            'Discovery requested by user.',
                    });


                    return;
                }


                if (
                    target.closest(
                        '#exactAnalyzeButton',
                    )
                ) {

                    addEvent({
                        stage:
                            'FIELDS',

                        level:
                            'info',

                        message:
                            'Field analysis requested by user.',
                    });


                    return;
                }


                if (
                    target.closest(
                        '#exactScrapeSelected, #scrapeButton',
                    )
                ) {

                    addEvent({
                        stage:
                            'RESULT',

                        level:
                            'info',

                        message:
                            'Scrape requested by user.',
                    });


                    return;
                }


                if (
                    target.closest(
                        '#exactExportPlan',
                    )
                ) {

                    addEvent({
                        stage:
                            'RESULT',

                        level:
                            'success',

                        message:
                            'CSV export requested.',
                    });
                }
            },
            true,
        );
    }


    function installGlobalErrorMonitor() {

        window.addEventListener(
            'error',
            event => {

                addEvent({
                    stage:
                        'SYSTEM',

                    level:
                        'error',

                    message:
                        'UI error detected.',

                    technical:
                        event.error
                            instanceof Error
                                ? event.error.stack
                                    ?? event.error.message
                                : event.message,
                });
            },
        );


        window.addEventListener(
            'unhandledrejection',
            event => {

                const reason =
                    event.reason;


                addEvent({
                    stage:
                        'SYSTEM',

                    level:
                        'error',

                    message:
                        'Unhandled operation failure.',

                    technical:
                        reason instanceof Error
                            ? reason.stack
                                ?? reason.message
                            : String(
                                reason,
                            ),
                });
            },
        );
    }


    function installStatusObservers() {

        const selectors = [
            '#discoveryStatus',
            '#previewStatus',
            '#scrapePlanStatus',
            '#analysisStatus',
        ];


        for (
            const selector
            of selectors
        ) {

            const element =
                document.querySelector(
                    selector,
                );


            if (
                element === null
            ) {
                continue;
            }


            let previous =
                element.textContent
                    ?.trim()
                ?? '';


            const observer =
                new MutationObserver(
                    () => {

                        const current =
                            element.textContent
                                ?.replace(
                                    /\\s+/gu,
                                    ' ',
                                )
                                .trim()
                            ?? '';


                        if (
                            current.length === 0
                            || current === previous
                        ) {
                            return;
                        }


                        previous =
                            current;


                        const lower =
                            current.toLowerCase();


                        const level =
                            lower.includes(
                                'error',
                            )
                            || lower.includes(
                                'failed',
                            )
                                ? 'error'
                                : lower.includes(
                                    'warning',
                                )
                                    ? 'warning'
                                    : 'info';


                        addEvent({
                            stage:
                                'STATUS',

                            level,

                            message:
                                current,
                        });
                    },
                );


            observer.observe(
                element,
                {
                    childList:
                        true,

                    subtree:
                        true,

                    characterData:
                        true,
                },
            );
        }
    }


    function mount() {

        if (
            document.getElementById(
                'agenticActivityDrawer',
            ) !== null
        ) {
            return;
        }


        loadEvents();

        createDrawer();
        createSidebarEntry();

        installFetchMonitor();
        installActionMonitor();
        installGlobalErrorMonitor();
        installStatusObservers();

        renderPipeline();
        renderEvents();
        syncSidebarStatus();


        if (
            events.length === 0
        ) {

            addEvent({
                stage:
                    'SYSTEM',

                level:
                    'success',

                message:
                    'Activity monitor ready.',

                detail:
                    'Execution events will appear here automatically.',
            });
        }


        window.AgenticActivity = {
            open:
                openDrawer,

            close:
                closeDrawer,

            log:
                addEvent,

            resetPipeline,
        };
    }


    if (
        document.readyState
        === 'loading'
    ) {

        document.addEventListener(
            'DOMContentLoaded',
            mount,
            {
                once:
                    true,
            },
        );

    } else {

        mount();
    }
})();
` ;
/* =========================================================
   ACTIVITY UI CSS
   ========================================================= */

const activityCss =
`:root {
    --activity-border: #e6e8ef;
    --activity-muted: #74798a;
    --activity-text: #191b24;
    --activity-bg: #ffffff;
    --activity-soft: #f7f8fb;
    --activity-purple: #7c3aed;
    --activity-green: #169b62;
    --activity-amber: #d99100;
    --activity-red: #d44747;
    --activity-blue: #2676d9;
}


.agentic-activity-backdrop {
    position: fixed;
    inset: 0;
    z-index: 19990;

    background:
        rgba(19, 22, 32, 0.30);

    opacity: 0;
    pointer-events: none;

    transition:
        opacity 180ms ease;
}


.agentic-activity-backdrop.open {
    opacity: 1;
    pointer-events: auto;
}


.agentic-activity-drawer {
    position: fixed;

    top: 0;
    right: 0;
    bottom: 0;

    z-index: 20000;

    width:
        min(560px, calc(100vw - 72px));

    display: flex;
    flex-direction: column;

    background:
        var(--activity-bg);

    border-left:
        1px solid var(--activity-border);

    box-shadow:
        -20px 0 50px
        rgba(22, 25, 35, 0.13);

    transform:
        translateX(102%);

    transition:
        transform 220ms
        cubic-bezier(.2,.8,.2,1);
}


.agentic-activity-drawer.open {
    transform:
        translateX(0);
}


.agentic-activity-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;

    padding:
        28px 30px 22px;

    border-bottom:
        1px solid var(--activity-border);
}


.agentic-activity-eyebrow {
    display: block;

    margin-bottom: 7px;

    color:
        var(--activity-purple);

    font-size: 10px;
    font-weight: 800;
    letter-spacing: .13em;
}


.agentic-activity-header h2 {
    margin: 0;

    color:
        var(--activity-text);

    font-size: 24px;
    line-height: 1.1;
}


.agentic-activity-header p {
    margin:
        7px 0 0;

    color:
        var(--activity-muted);

    font-size: 13px;
}


.agentic-activity-close {
    width: 36px;
    height: 36px;

    border:
        1px solid var(--activity-border);

    border-radius: 10px;

    background:
        white;

    color:
        #505463;

    font-size: 22px;
    cursor: pointer;
}


.agentic-activity-current {
    margin:
        22px 24px 14px;

    padding:
        18px;

    border:
        1px solid var(--activity-border);

    border-radius: 14px;

    background:
        linear-gradient(
            180deg,
            #ffffff,
            #fafafe
        );
}


.agentic-activity-current-title {
    display: flex;
    align-items: center;
    gap: 11px;
}


.agentic-live-dot {
    width: 10px;
    height: 10px;

    border-radius:
        999px;

    background:
        var(--activity-green);

    box-shadow:
        0 0 0 5px
        rgba(22, 155, 98, .10);
}


.agentic-activity-current-title div {
    display: flex;
    flex-direction: column;
    gap: 2px;
}


.agentic-activity-current-title strong {
    color:
        var(--activity-text);

    font-size: 13px;
}


.agentic-activity-current-title span {
    color:
        var(--activity-muted);

    font-size: 11px;
}


.agentic-activity-pipeline {
    display: grid;

    grid-template-columns:
        repeat(3, minmax(0, 1fr));

    gap: 8px;

    margin-top: 17px;
}


.agentic-activity-pipeline-step {
    display: flex;
    align-items: center;
    gap: 7px;

    min-height: 30px;

    padding:
        0 9px;

    border:
        1px solid var(--activity-border);

    border-radius: 8px;

    background:
        white;

    color:
        #8a8e9c;

    font-size: 9px;
    font-weight: 800;
    letter-spacing: .06em;
}


.agentic-pipeline-dot {
    width: 6px;
    height: 6px;

    flex:
        0 0 6px;

    border-radius:
        50%;

    background:
        #c7cad3;
}


.agentic-activity-pipeline-step.running {
    color:
        var(--activity-blue);

    border-color:
        rgba(38, 118, 217, .26);

    background:
        rgba(38, 118, 217, .04);
}


.agentic-activity-pipeline-step.running
.agentic-pipeline-dot {
    background:
        var(--activity-blue);

    box-shadow:
        0 0 0 4px
        rgba(38, 118, 217, .10);
}


.agentic-activity-pipeline-step.success {
    color:
        var(--activity-green);

    border-color:
        rgba(22, 155, 98, .22);

    background:
        rgba(22, 155, 98, .035);
}


.agentic-activity-pipeline-step.success
.agentic-pipeline-dot {
    background:
        var(--activity-green);
}


.agentic-activity-pipeline-step.warning {
    color:
        var(--activity-amber);
}


.agentic-activity-pipeline-step.warning
.agentic-pipeline-dot {
    background:
        var(--activity-amber);
}


.agentic-activity-pipeline-step.error {
    color:
        var(--activity-red);
}


.agentic-activity-pipeline-step.error
.agentic-pipeline-dot {
    background:
        var(--activity-red);
}


.agentic-activity-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;

    padding:
        0 24px 14px;
}


.agentic-activity-filters {
    display: flex;
    gap: 6px;
}


.agentic-activity-filters button,
.agentic-activity-clear {
    padding:
        7px 10px;

    border:
        1px solid var(--activity-border);

    border-radius: 8px;

    background:
        white;

    color:
        #626675;

    font-size: 11px;
    font-weight: 700;

    cursor: pointer;
}


.agentic-activity-filters button.active {
    color:
        var(--activity-purple);

    border-color:
        rgba(124, 58, 237, .25);

    background:
        rgba(124, 58, 237, .055);
}


.agentic-activity-clear {
    border-color:
        transparent;

    background:
        transparent;
}


.agentic-activity-list {
    flex: 1;

    overflow-y: auto;

    padding:
        0 24px 30px;
}


.agentic-activity-entry {
    display: grid;

    grid-template-columns:
        30px minmax(0, 1fr);

    gap: 10px;

    position: relative;

    padding:
        13px 0;

    border-bottom:
        1px solid #eef0f4;
}


.agentic-activity-entry-icon {
    display: grid;
    place-items: center;

    width: 27px;
    height: 27px;

    border-radius:
        8px;

    background:
        #f1f3f7;

    color:
        #777c8c;

    font-size: 13px;
    font-weight: 900;
}


.agentic-activity-entry.success
.agentic-activity-entry-icon {
    color:
        var(--activity-green);

    background:
        rgba(22, 155, 98, .09);
}


.agentic-activity-entry.running
.agentic-activity-entry-icon {
    color:
        var(--activity-blue);

    background:
        rgba(38, 118, 217, .09);
}


.agentic-activity-entry.warning
.agentic-activity-entry-icon {
    color:
        var(--activity-amber);

    background:
        rgba(217, 145, 0, .10);
}


.agentic-activity-entry.error
.agentic-activity-entry-icon {
    color:
        var(--activity-red);

    background:
        rgba(212, 71, 71, .09);
}


.agentic-activity-entry-body {
    min-width: 0;
}


.agentic-activity-entry-top {
    display: flex;
    align-items: center;
    justify-content: space-between;

    gap: 14px;

    margin-bottom: 4px;
}


.agentic-activity-stage {
    color:
        #777c8a;

    font-size: 9px;
    font-weight: 900;
    letter-spacing: .09em;
}


.agentic-activity-entry time {
    color:
        #a0a4b0;

    font-size: 10px;
}


.agentic-activity-message {
    display: block;

    color:
        #252832;

    font-size: 12px;
    font-weight: 700;
    line-height: 1.45;
}


.agentic-activity-detail {
    display: block;

    overflow: hidden;

    margin-top: 4px;

    color:
        #737786;

    font-size: 11px;
    line-height: 1.5;

    text-overflow:
        ellipsis;
}


.agentic-activity-technical {
    margin-top: 8px;
}


.agentic-activity-technical summary {
    color:
        #7a7e8c;

    font-size: 10px;
    font-weight: 700;

    cursor: pointer;
}


.agentic-activity-technical pre {
    overflow: auto;

    max-height: 160px;

    margin:
        8px 0 0;

    padding:
        10px;

    border-radius: 8px;

    background:
        #f5f6f8;

    color:
        #525665;

    font-family:
        ui-monospace,
        SFMono-Regular,
        Menlo,
        Consolas,
        monospace;

    font-size: 10px;
    line-height: 1.45;

    white-space:
        pre-wrap;

    word-break:
        break-word;
}


.agentic-activity-empty {
    display: flex;
    flex-direction: column;
    align-items: center;

    padding:
        55px 25px;

    text-align: center;
}


.agentic-activity-empty strong {
    color:
        #404451;

    font-size: 13px;
}


.agentic-activity-empty span {
    max-width: 300px;

    margin-top: 6px;

    color:
        #8a8e9b;

    font-size: 11px;
    line-height: 1.6;
}


.agentic-activity-nav {
    position: relative;
}


.agentic-activity-badge {
    position: absolute;

    top: 8px;
    right: 8px;

    width: 6px;
    height: 6px;

    border-radius:
        50%;

    background:
        transparent;
}


.agentic-activity-mini-status {
    display: flex;
    align-items: center;

    width:
        calc(100% - 12px);

    margin:
        0 6px 8px;

    padding:
        8px 7px;

    border:
        1px solid transparent;

    border-radius: 9px;

    background:
        transparent;

    text-align: left;

    cursor: pointer;
}


.agentic-activity-mini-status:hover {
    background:
        rgba(124, 58, 237, .05);
}


.agentic-activity-mini-dot {
    width: 7px;
    height: 7px;

    flex:
        0 0 7px;

    border-radius:
        50%;

    background:
        #aeb2bd;
}


.agentic-activity-mini-status[data-state="running"]
.agentic-activity-mini-dot {
    background:
        var(--activity-blue);

    box-shadow:
        0 0 0 4px
        rgba(38, 118, 217, .10);
}


.agentic-activity-mini-status[data-state="success"]
.agentic-activity-mini-dot,
.agentic-activity-mini-status[data-state="ready"]
.agentic-activity-mini-dot {
    background:
        var(--activity-green);
}


.agentic-activity-mini-status[data-state="warning"]
.agentic-activity-mini-dot {
    background:
        var(--activity-amber);
}


.agentic-activity-mini-status[data-state="error"]
.agentic-activity-mini-dot {
    background:
        var(--activity-red);
}


.agentic-activity-mini-copy {
    display: none;
}


/*
 * On wider sidebar layouts, the copy can appear if space exists.
 */
@media (min-width: 1250px) {

    .agentic-activity-mini-copy {
        display: none;
    }
}


@media (max-width: 720px) {

    .agentic-activity-drawer {
        width:
            calc(100vw - 22px);
    }


    .agentic-activity-pipeline {
        grid-template-columns:
            repeat(2, minmax(0, 1fr));
    }
}
`;


/* =========================================================
   WRITE FILES
   ========================================================= */

fs.writeFileSync(
    jsFile,
    activityJs,
    'utf8',
);

fs.writeFileSync(
    cssFile,
    activityCss,
    'utf8',
);


/* =========================================================
   PATCH INDEX.HTML
   ========================================================= */

let index =
    fs.readFileSync(
        indexFile,
        'utf8',
    );


if (
    !index.includes(
        '/activity-ui.css',
    )
) {

    const cssAnchor =
        `    <link
        rel="stylesheet"
        href="/exact-ui.css"
    >`;


    if (
        !index.includes(
            cssAnchor,
        )
    ) {

        throw new Error(
            'Could not locate exact-ui.css in index.html.',
        );
    }


    index =
        index.replace(
            cssAnchor,
            `${cssAnchor}

    <link
        rel="stylesheet"
        href="/activity-ui.css"
    >`,
        );
}


if (
    !index.includes(
        '/activity-ui.js',
    )
) {

    const scriptAnchor =
        `    <script src="/exact-ui.js"></script>`;


    if (
        !index.includes(
            scriptAnchor,
        )
    ) {

        throw new Error(
            'Could not locate exact-ui.js in index.html.',
        );
    }


    index =
        index.replace(
            scriptAnchor,
            `${scriptAnchor}
    <script src="/activity-ui.js"></script>`,
        );
}


fs.writeFileSync(
    indexFile,
    index,
    'utf8',
);


/* =========================================================
   VALIDATION
   ========================================================= */

const finalIndex =
    fs.readFileSync(
        indexFile,
        'utf8',
    );


if (
    !finalIndex.includes(
        '/activity-ui.css',
    )
    || !finalIndex.includes(
        '/activity-ui.js',
    )
) {

    throw new Error(
        'Activity UI assets were not correctly linked.',
    );
}


console.log('');
console.log(
    '[Agentic Loop Activity UI] Installed successfully.',
);

console.log('');
console.log(
    'Added:',
);

console.log(
    '- Activity tab in left sidebar',
);

console.log(
    '- live execution drawer',
);

console.log(
    '- request/browser/render/structure/records/fields/AI/result pipeline',
);

console.log(
    '- warnings and errors filters',
);

console.log(
    '- technical detail expansion',
);

console.log(
    '- API duration tracking',
);

console.log(
    '- structure/record/field count summaries when available',
);

console.log(
    '- session-persisted activity history',
);

console.log(
    '- sidebar live status indicator',
);

console.log('');
console.log(
    'No scraper engine or website-specific logic was changed.',
);

console.log(
    'OpenRouter calls: 0',
);

console.log('');