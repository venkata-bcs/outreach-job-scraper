import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const path = resolve(process.cwd(), 'demo/structure-ui/app.js');
const original = await readFile(path, 'utf8');
const eol = original.includes('\r\n') ? '\r\n' : '\n';

const normalize = value => value.replace(/\r?\n/gu, eol);

function replaceOnce(source, oldValue, newValue, label) {
    const oldText = normalize(oldValue);
    const newText = normalize(newValue);

    const first = source.indexOf(oldText);
    if (first < 0) throw new Error(`Anchor not found: ${label}`);

    const second = source.indexOf(oldText, first + oldText.length);
    if (second >= 0) throw new Error(`Anchor not unique: ${label}`);

    return source.slice(0, first) + newText + source.slice(first + oldText.length);
}

function patchFunction(source, startMarker, endMarker, patcher, label) {
    const start = source.indexOf(normalize(startMarker));
    if (start < 0) throw new Error(`Function start not found: ${label}`);

    const end = source.indexOf(normalize(endMarker), start);
    if (end < 0) throw new Error(`Function end not found: ${label}`);

    const before = source.slice(0, start);
    const block = source.slice(start, end);
    const after = source.slice(end);

    return before + patcher(block) + after;
}

if (original.includes('pendingBrowserCheckUrl')) {
    console.log('[Problem 2 App Fix] app.js already contains the browser-check flow.');
    process.exit(0);
}

let text = original;

text = replaceOnce(
    text,
`let browserHandoffInFlight =
    false;


function ensurePreviewUi() {`,
`let browserHandoffInFlight =
    false;

let pendingBrowserCheckUrl =
    null;


function ensurePreviewUi() {`,
    'pendingBrowserCheckUrl state',
);

text = replaceOnce(
    text,
`    browserHandoffResumeButton
        .addEventListener(
            'click',
            () => {

                void resumeBrowserHandoff();
            },
        );`,
`    browserHandoffResumeButton
        .addEventListener(
            'click',
            () => {

                if (
                    pendingBrowserCheckUrl
                    !== null
                    && activeBrowserHandoff
                        === null
                ) {

                    const url =
                        pendingBrowserCheckUrl;


                    pendingBrowserCheckUrl =
                        null;


                    void startBrowserHandoff(
                        url,
                    );


                    return;
                }


                void resumeBrowserHandoff();
            },
        );`,
    'browser handoff resume button dispatch',
);

text = replaceOnce(
    text,
`async function closeBrowserHandoff() {

    const current =
        activeBrowserHandoff;


    activeBrowserHandoff =
        null;`,
`async function closeBrowserHandoff() {

    const current =
        activeBrowserHandoff;


    activeBrowserHandoff =
        null;

    pendingBrowserCheckUrl =
        null;`,
    'close browser handoff cleanup',
);

text = replaceOnce(
    text,
`async function startBrowserHandoff(
    url,
) {`,
`function showBrowserCheckRequired(
    url,
    message,
) {

    ensureBrowserHandoffUi();


    activeBrowserHandoff =
        null;

    pendingBrowserCheckUrl =
        url;


    browserHandoffPanel.hidden =
        false;


    browserHandoffState.textContent =
        'ACCESS CHECK';


    browserHandoffMessage.textContent =
        message
        ?? 'The background browser was denied. Open an interactive browser only if you are permitted to access this page.';


    browserHandoffResumeButton.hidden =
        false;

    browserHandoffResumeButton.textContent =
        'Open Interactive Browser';

    browserHandoffCancelButton.textContent =
        'Cancel';
}


async function startBrowserHandoff(
    url,
) {`,
    'showBrowserCheckRequired insertion',
);

text = patchFunction(
    text,
`async function startBrowserHandoff(
    url,
) {`,
`async function resumeBrowserHandoff() {`,
    block => replaceOnce(
        block,
`    ensureBrowserHandoffUi();

    setBrowserHandoffBusy(`,
`    ensureBrowserHandoffUi();

    pendingBrowserCheckUrl =
        null;

    setBrowserHandoffBusy(`,
        'start handoff clear pending browser check',
    ),
    'startBrowserHandoff',
);

text = patchFunction(
    text,
`async function startBrowserHandoff(
    url,
) {`,
`async function resumeBrowserHandoff() {`,
    block => replaceOnce(
        block,
`            discoveryStatus.textContent =
                'Interactive browser reached usable content and the same session is preserved.';


            return;`,
`            discoveryStatus.textContent =
                'Interactive browser reached usable content. Continuing structure discovery in the same user-opened session...';


            await discoverWebsite(
                url,
                result.sessionId,
            );


            return;`,
        'start handoff ALLOW continuation',
    ),
    'startBrowserHandoff ALLOW',
);

text = patchFunction(
    text,
`async function resumeBrowserHandoff() {`,
`async function discoverWebsite(`,
    block => replaceOnce(
        block,
`            discoveryStatus.textContent =
                'Verification complete. The same browser session is ready for structure discovery.';


            return;`,
`            discoveryStatus.textContent =
                'Verification complete. Continuing structure discovery in the same browser session...';


            await discoverWebsite(
                normalizeWebsiteInput(
                    websiteInput.value,
                ),
                result.sessionId,
            );


            return;`,
        'resume handoff ALLOW continuation',
    ),
    'resumeBrowserHandoff',
);

text = replaceOnce(
    text,
`async function discoverWebsite(
    url,
) {

    setDiscoveryLoading(`,
`async function discoverWebsite(
    url,
    browserSessionId =
        null,
) {

    if (
        browserSessionId === null
        && activeBrowserHandoff
            !== null
    ) {

        await closeBrowserHandoff();
    }


    setDiscoveryLoading(`,
    'discoverWebsite session parameter',
);

text = patchFunction(
    text,
`async function discoverWebsite(`,
`discoverForm.addEventListener(`,
    block => replaceOnce(
        block,
`                    body:
                        JSON.stringify({
                            url,
                        }),`,
`                    body:
                        JSON.stringify({
                            url,

                            ...(
                                browserSessionId === null
                                    ? {}
                                    : {
                                        sessionId:
                                            browserSessionId,
                                    }
                            ),
                        }),`,
        'discover API session id',
    ),
    'discoverWebsite request body',
);

text = patchFunction(
    text,
`async function discoverWebsite(`,
`discoverForm.addEventListener(`,
    block => replaceOnce(
        block,
`            if (
                result?.code
                    === 'USER_ACTION_REQUIRED'
                && result?.decision
                    === 'USER_ACTION_REQUIRED'
            ) {`,
`            if (
                result?.code
                    === 'USER_BROWSER_CHECK_REQUIRED'
                && result?.decision
                    === 'USER_ACTION_REQUIRED'
            ) {

                structureTree =
                    null;

                selectedNodeIds.clear();
                collapsedNodeIds.clear();
                clearScrapeSubmissionStatus();

                indexStructureTree();


                websiteValue.textContent =
                    'Browser check required';


                discoveryStatus.textContent =
                    'The background browser received HTTP 403. Open the interactive browser only if you are permitted to access this page.';


                refresh();


                showBrowserCheckRequired(
                    url,
                    result.error,
                );


                return;
            }


            if (
                result?.code
                    === 'USER_ACTION_REQUIRED'
                && result?.decision
                    === 'USER_ACTION_REQUIRED'
            ) {`,
        'explicit 403 browser-check branch',
    ),
    'discoverWebsite browser-check branch',
);

text = patchFunction(
    text,
`async function previewNode(
    node,
) {`,
`function flattenTree(`,
    block => replaceOnce(
        block,
`                    body:
                        JSON.stringify({
                            url:
                                node.url,
                        }),`,
`                    body:
                        JSON.stringify({
                            url:
                                node.url,

                            ...(
                                activeBrowserHandoff
                                    ?.evaluation
                                    ?.decision
                                    === 'ALLOW'
                                    ? {
                                        sessionId:
                                            activeBrowserHandoff
                                                .sessionId,
                                    }
                                    : {}
                            ),
                        }),`,
        'preview session id',
    ),
    'previewNode',
);

await writeFile(path, text, 'utf8');
console.log('[Problem 2 App Fix] Patched Structure UI successfully.');
