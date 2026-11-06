import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const ui = path.join(root, 'demo', 'structure-ui');

const appPath = path.join(ui, 'app.js');
const indexPath = path.join(ui, 'index.html');
const shellJsPath = path.join(ui, 'workspace-shell.js');
const shellCssPath = path.join(ui, 'workspace-shell.css');

for (const file of [
    appPath,
    indexPath,
    shellJsPath,
    shellCssPath,
]) {
    if (!fs.existsSync(file)) {
        throw new Error(
            `Required file missing: ${file}`,
        );
    }
}

function backup(file) {
    const target =
        file
        + '.before-discover-flow-recovery-v3';

    if (!fs.existsSync(target)) {
        fs.copyFileSync(
            file,
            target,
        );
    }

    return target;
}

/* ---------------------------------------------------------
   1. REMOVE THE DUPLICATE DASHBOARD ADAPTER FROM app.js
   ---------------------------------------------------------
   The uploaded project contains the Exact Dashboard twice:
   - embedded at the end of app.js
   - demo/structure-ui/exact-ui.js

   The embedded copy also injects a late <style> element into
   document.head, overriding later Discover-flow CSS.

   Keep app.js as the scraper/UI engine and let exact-ui.js be
   the single dashboard adapter.
   --------------------------------------------------------- */

backup(appPath);

let app =
    fs.readFileSync(
        appPath,
        'utf8',
    );

const duplicateMarker =
`/* ==========================================================
   AGENTIC LOOP — EXACT DASHBOARD ADAPTER`;

const duplicateIndex =
    app.indexOf(
        duplicateMarker,
    );

if (duplicateIndex >= 0) {
    app =
        app.slice(
            0,
            duplicateIndex,
        )
        .trimEnd()
        + '\n';

    fs.writeFileSync(
        appPath,
        app,
        'utf8',
    );
}


/* ---------------------------------------------------------
   2. REMOVE ALL PREVIOUS DISCOVER PRESENTATION PATCHES
   --------------------------------------------------------- */

backup(indexPath);

let html =
    fs.readFileSync(
        indexPath,
        'utf8',
    );

const oldAssets = [
    '/discover-url-bar.css',
    '/discover-url-bar.js',
    '/discover-flow.css',
    '/discover-flow.js',
    '/discover-flow-v2.css',
    '/discover-flow-v2.js',
    '/discover-flow-v3.css',
    '/discover-flow-v3.js',
];

for (const asset of oldAssets) {
    const escaped =
        asset.replace(
            /[.*+?^${}()|[\]\\]/gu,
            '\\$&',
        );

    html =
        html.replace(
            new RegExp(
                `\\s*<link[^>]*href=["']${escaped}["'][^>]*>\\s*`,
                'giu',
            ),
            '\n',
        );

    html =
        html.replace(
            new RegExp(
                `\\s*<script[^>]*src=["']${escaped}["'][^>]*>\\s*<\\/script>\\s*`,
                'giu',
            ),
            '\n',
        );
}

fs.writeFileSync(
    indexPath,
    html,
    'utf8',
);


/* ---------------------------------------------------------
   3. ADD ONE STABLE DISCOVER CONTROLLER
   --------------------------------------------------------- */

backup(shellJsPath);

let shellJs =
    fs.readFileSync(
        shellJsPath,
        'utf8',
    );

const jsMarker =
    '/* AGENTIC_DISCOVER_FLOW_STABLE_V3 */';

const oldJsIndex =
    shellJs.indexOf(
        jsMarker,
    );

if (oldJsIndex >= 0) {
    shellJs =
        shellJs.slice(
            0,
            oldJsIndex,
        )
        .trimEnd()
        + '\n';
}

const stableJs = String.raw`
/* AGENTIC_DISCOVER_FLOW_STABLE_V3 */
(() => {
    'use strict';

    const screens =
        new Set([
            'enter',
            'structure',
            'fields',
        ]);

    let mounted =
        false;

    let screen =
        'enter';

    let waitingForDiscovery =
        false;

    let flowRoot =
        null;

    let enterScreen =
        null;

    let structureScreen =
        null;

    let fieldsScreen =
        null;

    let statusMirror =
        null;

    let originalForm =
        null;

    let originalInput =
        null;

    let originalTree =
        null;

    let originalStatus =
        null;

    let leftWorkbench =
        null;

    let dataHost =
        null;


    function currentRoute() {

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

        return currentRoute()
            === 'discover';
    }


    function make(
        tag,
        className = '',
        text = '',
    ) {

        const node =
            document.createElement(
                tag,
            );


        if (
            className
        ) {
            node.className =
                className;
        }


        if (
            text
        ) {
            node.textContent =
                text;
        }


        return node;
    }


    function createHeading(
        kicker,
        title,
        copy,
        backLabel = '',
    ) {

        const header =
            make(
                'header',
                'discover-v3-head',
            );


        const copyHost =
            make(
                'div',
                'discover-v3-head-copy',
            );


        copyHost.append(
            make(
                'span',
                'discover-v3-kicker',
                kicker,
            ),

            make(
                'h1',
                '',
                title,
            ),

            make(
                'p',
                '',
                copy,
            ),
        );


        header.append(
            copyHost,
        );


        if (
            backLabel
        ) {

            const back =
                make(
                    'button',
                    'discover-v3-back',
                    '← ' + backLabel,
                );


            back.type =
                'button';

            back.dataset.discoverBack =
                'true';


            header.append(
                back,
            );
        }


        return header;
    }


    function updateStatusMirror() {

        if (
            statusMirror === null
            || originalStatus === null
        ) {
            return;
        }


        const text =
            String(
                originalStatus.textContent
                || '',
            )
                .replace(
                    /\s+/gu,
                    ' ',
                )
                .trim();


        statusMirror.textContent =
            text
            || 'Enter a website URL and click Discover Website.';


        const lower =
            text.toLowerCase();


        statusMirror.dataset.state =
            lower.includes(
                'error',
            )
            || lower.includes(
                'failed',
            )
                ? 'error'
                : lower.includes(
                    'discover',
                )
                || lower.includes(
                    'rendering',
                )
                || lower.includes(
                    'opening',
                )
                    ? 'running'
                    : 'idle';
    }


    function setScreen(
        next,
    ) {

        if (
            !screens.has(
                next,
            )
        ) {
            return;
        }


        screen =
            next;


        document.body.dataset.discoverScreen =
            next;


        if (
            enterScreen !== null
        ) {
            enterScreen.hidden =
                next !== 'enter';
        }


        if (
            structureScreen !== null
        ) {
            structureScreen.hidden =
                next !== 'structure';
        }


        if (
            fieldsScreen !== null
        ) {
            fieldsScreen.hidden =
                next !== 'fields';
        }


        if (
            next === 'enter'
        ) {

            waitingForDiscovery =
                false;


            if (
                originalInput !== null
            ) {

                requestAnimationFrame(
                    () => {
                        originalInput.focus();
                    },
                );
            }
        }


        window.scrollTo({
            top:
                0,

            behavior:
                'instant',
        });
    }


    function syncRoute() {

        const active =
            isDiscoverRoute();


        document.body.classList.toggle(
            'discover-flow-v3-active',
            active,
        );


        if (
            flowRoot !== null
        ) {
            flowRoot.hidden =
                !active;
        }


        if (
            active
        ) {
            setScreen(
                'enter',
            );
        }
    }


    function buildFlow() {

        if (
            mounted
        ) {
            return true;
        }


        const main =
            document.querySelector(
                '.exact-main',
            );


        const topbar =
            document.querySelector(
                '.exact-topbar',
            );


        const workbench =
            document.querySelector(
                '.exact-workbench',
            );


        const bottom =
            document.querySelector(
                '.exact-bottom',
            );


        originalForm =
            document.getElementById(
                'discoverForm',
            );


        originalInput =
            document.getElementById(
                'websiteInput',
            );


        originalTree =
            document.getElementById(
                'structureTree',
            );


        originalStatus =
            document.getElementById(
                'discoveryStatus',
            );


        leftWorkbench =
            document.querySelector(
                '.exact-left-workbench',
            );


        dataHost =
            document.querySelector(
                '.exact-data-host',
            );


        if (
            main === null
            || topbar === null
            || workbench === null
            || bottom === null
            || originalForm === null
            || originalInput === null
            || originalTree === null
            || originalStatus === null
            || leftWorkbench === null
            || dataHost === null
        ) {
            return false;
        }


        flowRoot =
            make(
                'section',
                'discover-v3-root',
            );


        flowRoot.id =
            'discoverFlowV3';


        /* ---------------- STEP 1 ---------------- */

        enterScreen =
            make(
                'section',
                'discover-v3-screen discover-v3-enter',
            );


        enterScreen.dataset.screen =
            'enter';


        enterScreen.append(
            createHeading(
                'DISCOVER · STEP 1',
                'Enter Website',
                'Enter a website URL to discover its structure and available pages.',
            ),
        );


        const urlCard =
            make(
                'div',
                'discover-v3-url-card',
            );


        const urlCopy =
            make(
                'div',
                'discover-v3-url-copy',
            );


        urlCopy.append(
            make(
                'strong',
                '',
                'Website URL',
            ),

            make(
                'span',
                '',
                'Start with the website you want Agentic Loop to inspect.',
            ),
        );


        const formHost =
            make(
                'div',
                'discover-v3-form-host',
            );


        /*
         * Move the REAL existing form instead of creating a
         * second form. All current discovery listeners continue
         * to work because the element itself is preserved.
         */
        formHost.append(
            originalForm,
        );


        statusMirror =
            make(
                'div',
                'discover-v3-status',
                'Enter a website URL and click Discover Website.',
            );


        urlCard.append(
            urlCopy,
            formHost,
            statusMirror,
        );


        enterScreen.append(
            urlCard,
        );


        const discoverButton =
            originalForm.querySelector(
                '#discoverButton',
            );


        if (
            discoverButton !== null
        ) {
            discoverButton.textContent =
                'Discover Website';
        }


        /* ---------------- STEP 2 ---------------- */

        structureScreen =
            make(
                'section',
                'discover-v3-screen discover-v3-structure',
            );


        structureScreen.dataset.screen =
            'structure';


        structureScreen.append(
            createHeading(
                'DISCOVER · STEP 2',
                'Discovered Structure & Preview',
                'Select a discovered page from the tree. Agentic Loop will open its scrapable fields next.',
                'Change Website',
            ),

            /*
             * Move the REAL existing left workbench. This
             * preserves the exact tree and preview components.
             */
            leftWorkbench,
        );


        /* ---------------- STEP 3 ---------------- */

        fieldsScreen =
            make(
                'section',
                'discover-v3-screen discover-v3-fields',
            );


        fieldsScreen.dataset.screen =
            'fields';


        fieldsScreen.append(
            createHeading(
                'DISCOVER · STEP 3',
                'Scrapable Data Fields',
                'Review the selected page, analyze its fields and choose exactly what you want to scrape.',
                'Back to Structure',
            ),

            /*
             * Move the REAL existing field preview + action row.
             */
            dataHost,
        );


        flowRoot.append(
            enterScreen,
            structureScreen,
            fieldsScreen,
        );


        main.insertBefore(
            flowRoot,
            workbench,
        );


        for (
            const back
            of flowRoot.querySelectorAll(
                '[data-discover-back="true"]',
            )
        ) {

            back.addEventListener(
                'click',
                () => {

                    setScreen(
                        screen === 'fields'
                            ? 'structure'
                            : 'enter',
                    );
                },
            );
        }


        originalForm.addEventListener(
            'submit',
            () => {

                waitingForDiscovery =
                    true;


                updateStatusMirror();
            },
            true,
        );


        /*
         * The existing app already reports the authoritative
         * successful discovery message here:
         *
         * "Discovered N structure node(s)."
         *
         * Move to Step 2 only after that real success signal.
         */
        const discoveryObserver =
            new MutationObserver(
                () => {

                    updateStatusMirror();


                    if (
                        !waitingForDiscovery
                    ) {
                        return;
                    }


                    const statusText =
                        String(
                            originalStatus.textContent
                            || '',
                        )
                            .replace(
                                /\s+/gu,
                                ' ',
                            )
                            .trim();


                    const success =
                        /^Discovered\s+\d+\s+structure node\(s\)\./iu
                            .test(
                                statusText,
                            );


                    if (
                        success
                    ) {

                        waitingForDiscovery =
                            false;


                        setScreen(
                            'structure',
                        );
                    }
                },
            );


        discoveryObserver.observe(
            originalStatus,
            {
                childList:
                    true,

                subtree:
                    true,

                characterData:
                    true,
            },
        );


        /*
         * app.js calls stopPropagation() on previewable node
         * content. Capture phase is intentional so we can
         * observe the click without changing that working code.
         */
        document.addEventListener(
            'click',
            event => {

                if (
                    !isDiscoverRoute()
                    || screen !== 'structure'
                ) {
                    return;
                }


                const target =
                    event.target instanceof Element
                        ? event.target
                        : null;


                const content =
                    target?.closest(
                        '#structureTree .node-content[data-previewable="true"]',
                    );


                if (
                    content === null
                    || content === undefined
                ) {
                    return;
                }


                /*
                 * Let the existing page-selection/preview
                 * handler finish first, then show Step 3.
                 */
                setTimeout(
                    () => {

                        setScreen(
                            'fields',
                        );
                    },
                    80,
                );
            },
            true,
        );


        window.addEventListener(
            'hashchange',
            syncRoute,
        );


        document.addEventListener(
            'click',
            event => {

                const target =
                    event.target instanceof Element
                        ? event.target
                        : null;


                const navButton =
                    target?.closest(
                        '.exact-nav-button',
                    );


                if (
                    navButton === null
                    || navButton === undefined
                ) {
                    return;
                }


                const label =
                    String(
                        navButton.textContent
                        || '',
                    )
                        .replace(
                            /\s+/gu,
                            ' ',
                        )
                        .trim()
                        .toLowerCase();


                if (
                    label.includes(
                        'discover',
                    )
                ) {

                    setTimeout(
                        () => {

                            if (
                                isDiscoverRoute()
                            ) {
                                setScreen(
                                    'enter',
                                );
                            }
                        },
                        0,
                    );
                }
            },
            true,
        );


        updateStatusMirror();


        mounted =
            true;


        syncRoute();


        return true;
    }


    function ensureMounted() {

        if (
            buildFlow()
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
            () => setScreen(
                'enter',
            ),

        structure:
            () => setScreen(
                'structure',
            ),

        fields:
            () => setScreen(
                'fields',
            ),

        getScreen:
            () => screen,
    };
})();
`;

shellJs =
    shellJs.trimEnd()
    + '\n\n'
    + stableJs.trim()
    + '\n';

fs.writeFileSync(
    shellJsPath,
    shellJs,
    'utf8',
);


/* ---------------------------------------------------------
   4. ADD THE STABLE FLOW CSS TO AN EXISTING SERVED FILE
   --------------------------------------------------------- */

backup(shellCssPath);

let shellCss =
    fs.readFileSync(
        shellCssPath,
        'utf8',
    );

const cssMarker =
    '/* AGENTIC_DISCOVER_FLOW_STABLE_V3 */';

const oldCssIndex =
    shellCss.indexOf(
        cssMarker,
    );

if (
    oldCssIndex >= 0
) {
    shellCss =
        shellCss.slice(
            0,
            oldCssIndex,
        )
        .trimEnd()
        + '\n';
}

const stableCss = String.raw`
/* AGENTIC_DISCOVER_FLOW_STABLE_V3 */

.discover-v3-root {
    width: 100%;
    min-width: 0;
    padding: 28px 24px 30px;
    box-sizing: border-box;
}

.discover-v3-root[hidden],
.discover-v3-screen[hidden] {
    display: none !important;
}

body.discover-flow-v3-active .exact-topbar,
body.discover-flow-v3-active .exact-workbench,
body.discover-flow-v3-active .exact-bottom {
    display: none !important;
}

body.discover-flow-v3-active .exact-main {
    display: block !important;
    min-height: 100vh !important;
    height: auto !important;
    padding: 0 !important;
    overflow: visible !important;
}

.discover-v3-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
    margin: 0 0 18px;
}

.discover-v3-kicker {
    display: block;
    margin-bottom: 6px;
    color: #6d37d8;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: .12em;
}

.discover-v3-head h1 {
    margin: 0;
    color: #132039;
    font-size: 24px;
    line-height: 1.15;
    letter-spacing: -.02em;
}

.discover-v3-head p {
    margin: 6px 0 0;
    color: #748097;
    font-size: 11px;
    line-height: 1.5;
}

.discover-v3-back {
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid #dce4ef;
    border-radius: 9px;
    background: #fff;
    color: #536178;
    font-size: 10px;
    font-weight: 800;
    cursor: pointer;
}


/* ---------------- STEP 1 ---------------- */

.discover-v3-enter {
    width: min(980px, 100%);
    margin: 58px auto 0;
}

.discover-v3-url-card {
    display: grid;
    grid-template-columns:
        minmax(220px, .72fr)
        minmax(420px, 1.28fr);
    gap: 22px;
    align-items: center;

    padding: 24px;

    border: 1px solid #dde5ef;
    border-radius: 14px;

    background: #fff;

    box-shadow:
        0 12px 34px
        rgba(31, 46, 78, .06);
}

.discover-v3-url-copy {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.discover-v3-url-copy strong {
    color: #17233a;
    font-size: 13px;
}

.discover-v3-url-copy span {
    color: #7c8799;
    font-size: 10px;
    line-height: 1.5;
}

.discover-v3-form-host {
    min-width: 0;
}

.discover-v3-form-host .discover-form {
    display: grid !important;

    grid-template-columns:
        minmax(0, 1fr)
        auto !important;

    gap: 8px !important;

    margin: 0 !important;
    padding: 0 !important;
}

.discover-v3-form-host .website-input {
    display: block !important;

    width: 100% !important;
    height: 42px !important;
    min-width: 0 !important;

    padding: 0 13px !important;

    border:
        1px solid #ccd7e6 !important;

    border-radius: 9px !important;

    background: #fff !important;

    color: #1b2a42 !important;
    font-size: 11px !important;

    outline: none !important;
}

.discover-v3-form-host .website-input:focus {
    border-color: #5c8fe8 !important;

    box-shadow:
        0 0 0 3px
        rgba(37, 99, 235, .08) !important;
}

.discover-v3-form-host .discover-button {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;

    min-width: 150px !important;
    height: 42px !important;

    margin: 0 !important;
    padding: 0 17px !important;

    border: 0 !important;
    border-radius: 9px !important;

    background:
        linear-gradient(
            135deg,
            #3478ee,
            #1f63dc
        ) !important;

    color: #fff !important;
    font-size: 10px !important;
    font-weight: 800 !important;

    cursor: pointer !important;
}

.discover-v3-status {
    grid-column: 2;

    margin-top: -10px;

    color: #7d8797;
    font-size: 9px;
    line-height: 1.45;
}

.discover-v3-status[data-state="error"] {
    color: #c64949;
}

.discover-v3-status[data-state="running"] {
    color: #316bc4;
}


/* ---------------- STEP 2 ---------------- */

.discover-v3-structure .exact-left-workbench {
    display: block !important;

    width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
}

.discover-v3-structure
.structure-discovery-preview-shell {
    position: static !important;
    left: auto !important;
    transform: none !important;

    display: grid !important;

    grid-template-columns:
        minmax(330px, .72fr)
        minmax(520px, 1.28fr) !important;

    gap: 14px !important;

    width: 100% !important;

    height:
        calc(100vh - 180px) !important;

    min-height: 560px !important;
    max-height: 760px !important;

    margin: 0 !important;

    overflow: hidden !important;
}

.discover-v3-structure .structure-section,
.discover-v3-structure .structure-preview-panel {
    width: 100% !important;
    height: 100% !important;

    min-height: 0 !important;
    max-height: none !important;

    margin: 0 !important;
}

.discover-v3-structure .structure-tree {
    min-height: 0 !important;
    overflow: auto !important;
}


/* ---------------- STEP 3 ---------------- */

.discover-v3-fields .exact-data-host {
    display: grid !important;

    grid-template-rows:
        minmax(0, 1fr)
        auto !important;

    width: 100% !important;

    height:
        calc(100vh - 180px) !important;

    min-height: 560px !important;
    max-height: 760px !important;

    margin: 0 !important;

    overflow: hidden !important;
}

.discover-v3-fields
.scrape-plan-live-preview {
    width: 100% !important;
    height: 100% !important;

    min-height: 0 !important;
    max-height: none !important;

    margin: 0 !important;
}

.discover-v3-fields
.exact-data-actions {
    display: flex !important;

    flex:
        0 0 auto !important;

    margin: 0 !important;

    padding-top:
        10px !important;
}


@media (max-width: 1100px) {

    .discover-v3-url-card {
        grid-template-columns:
            1fr;
    }


    .discover-v3-status {
        grid-column:
            1;

        margin-top:
            0;
    }


    .discover-v3-structure
    .structure-discovery-preview-shell {
        grid-template-columns:
            minmax(300px, .82fr)
            minmax(420px, 1.18fr) !important;
    }
}
`;

shellCss =
    shellCss.trimEnd()
    + '\n\n'
    + stableCss.trim()
    + '\n';

fs.writeFileSync(
    shellCssPath,
    shellCss,
    'utf8',
);


/* ---------------------------------------------------------
   FINAL STATIC VALIDATION
   --------------------------------------------------------- */

const finalApp =
    fs.readFileSync(
        appPath,
        'utf8',
    );

const finalIndex =
    fs.readFileSync(
        indexPath,
        'utf8',
    );

const finalShellJs =
    fs.readFileSync(
        shellJsPath,
        'utf8',
    );

if (
    finalApp.includes(
        duplicateMarker,
    )
) {
    throw new Error(
        'Duplicate Exact Dashboard adapter still exists in app.js.',
    );
}

if (
    oldAssets.some(
        asset =>
            finalIndex.includes(
                asset,
            ),
    )
) {
    throw new Error(
        'An old Discover presentation asset is still loaded by index.html.',
    );
}

if (
    !finalShellJs.includes(
        jsMarker,
    )
) {
    throw new Error(
        'Stable Discover controller was not installed.',
    );
}

console.log('');
console.log(
    '[Discover Flow Recovery V3] Installed successfully.',
);
console.log(
    '- Removed duplicate dashboard adapter embedded in app.js',
);
console.log(
    '- exact-ui.js is now the single dashboard adapter',
);
console.log(
    '- Removed old Discover URL/flow presentation layers',
);
console.log(
    '- Step 1 uses the REAL existing discoverForm',
);
console.log(
    '- Step 2 uses the REAL existing Structure Tree + Page Preview',
);
console.log(
    '- Step 3 uses the REAL existing Scrapable Data Preview + actions',
);
console.log(
    '- No new sidebar tab added',
);
console.log(
    '- Existing scraper/discovery/API logic unchanged',
);
console.log(
    '- OpenRouter calls from this installer: 0',
);
console.log('');
