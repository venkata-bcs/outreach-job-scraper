const fs = require('node:fs');
const path = require('node:path');

const appPath = path.join(
    process.cwd(),
    'demo',
    'structure-ui',
    'app.js',
);

const backupPath = path.join(
    process.cwd(),
    'demo',
    'structure-ui',
    'app.before-scrape-plan.js',
);

let text = fs.readFileSync(
    appPath,
    'utf8',
);


/**
 * Normalize Windows CRLF line endings so the
 * patch markers are deterministic.
 */
text =
    text.replace(
        /\r\n/g,
        '\n',
    );

fs.copyFileSync(
    appPath,
    backupPath,
);


/**
 * -------------------------------------------------
 * 1. Replace manual Requested Fields state
 * -------------------------------------------------
 */

const stateStartMarker = `/**
 * -----------------------------------------
 * Requested Fields UI state`;

const stateEndMarker = `const discoverForm =`;

const stateStart =
    text.indexOf(
        stateStartMarker,
    );

const stateEnd =
    text.indexOf(
        stateEndMarker,
        stateStart,
    );

if (
    stateStart === -1
    || stateEnd === -1
) {
    throw new Error(
        'Could not find Requested Fields UI state section.',
    );
}

const newState = `/**
 * -----------------------------------------
 * Scrape Plan / automatic field discovery
 * -----------------------------------------
 *
 * The user does NOT type RequestedField[] manually.
 *
 * Clicking a previewable structure node runs the
 * real /api/structure/analyze-target endpoint.
 */
let scrapeSubmissionInFlight =
    false;


let targetAnalysisInFlight =
    false;


let targetAnalysisRequestSequence =
    0;


let activeAnalysisNode =
    null;


let activeAnalysisResult =
    null;


let targetAnalysisError =
    '';


const targetAnalysisCache =
    new Map();


const targetAnalysisSelections =
    new Map();


let scrapePlanPanelElement =
    null;


let scrapePlanTargetElement =
    null;


let scrapePlanBodyElement =
    null;


let scrapePlanSummaryElement =
    null;


let scrapePlanStatusElement =
    null;


`;

text =
    text.slice(
        0,
        stateStart,
    )
    + newState
    + text.slice(
        stateEnd,
    );


/**
 * -------------------------------------------------
 * 2. Replace entire manual Fields to Extract UI
 * -------------------------------------------------
 */

const fieldsStartMarker = `/**
 * -----------------------------------------
 * Fields to Extract`;

const fieldsEndMarker =
    `function renderSelectedTargets()`;

const fieldsStart =
    text.indexOf(
        fieldsStartMarker,
    );

const fieldsEnd =
    text.indexOf(
        fieldsEndMarker,
        fieldsStart,
    );

if (
    fieldsStart === -1
    || fieldsEnd === -1
) {
    throw new Error(
        'Could not find Fields to Extract section.',
    );
}


const liveScrapePlan = `/**
 * -----------------------------------------
 * Live Scrapable Data Preview
 * -----------------------------------------
 */

function findScrapePlanCard() {

    let candidate =
        selectedTargetsElement
            .parentElement;


    while (
        candidate !== null
        && candidate !== document.body
    ) {

        if (
            candidate.contains(
                selectedTargetsElement,
            )
            && candidate.contains(
                selectedCountElement,
            )
            && candidate.contains(
                clearButton,
            )
            && candidate.contains(
                scrapeButton,
            )
            && !candidate.contains(
                discoverForm,
            )
        ) {

            return candidate;
        }


        candidate =
            candidate.parentElement;
    }


    return selectedTargetsElement
        .parentElement;
}


function getSuggestionIdentity(
    suggestion,
) {

    return [
        suggestion.fieldName,
        suggestion.type,
        suggestion.path,
    ].join(
        '\\u0000',
    );
}


function getActiveSuggestionSelection() {

    if (
        activeAnalysisNode === null
    ) {

        return new Set();
    }


    const existing =
        targetAnalysisSelections.get(
            activeAnalysisNode.url,
        );


    if (
        existing !== undefined
    ) {

        return existing;
    }


    const selection =
        new Set();


    targetAnalysisSelections.set(
        activeAnalysisNode.url,
        selection,
    );


    return selection;
}


function initializeSuggestionSelection(
    node,
    result,
) {

    if (
        targetAnalysisSelections.has(
            node.url,
        )
    ) {

        return;
    }


    const suggestions =
        Array.isArray(
            result.suggestions,
        )
            ? result.suggestions
            : [];


    const selection =
        new Set(
            suggestions
                .filter(
                    suggestion =>
                        suggestion.recommended
                        === true,
                )
                .map(
                    suggestion =>
                        getSuggestionIdentity(
                            suggestion,
                        ),
                ),
        );


    targetAnalysisSelections.set(
        node.url,
        selection,
    );
}


function ensureScrapePlanUi() {

    if (
        scrapePlanPanelElement !== null
    ) {

        return;
    }


    document
        .querySelectorAll(
            '.scrape-fields-panel',
        )
        .forEach(
            element =>
                element.remove(),
        );


    document
        .getElementById(
            'structure-scrape-fields-styles',
        )
        ?.remove();


    if (
        document.getElementById(
            'structure-scrape-plan-styles',
        ) === null
    ) {

        const style =
            document.createElement(
                'style',
            );


        style.id =
            'structure-scrape-plan-styles';


        style.textContent = \`
            .scrape-plan-live-preview {
                margin: 16px 0 18px;
                padding: 16px;
                border: 1px solid #dbe4ef;
                border-radius: 12px;
                background: #ffffff;
            }

            .scrape-plan-preview-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 16px;
                margin-bottom: 14px;
            }

            .scrape-plan-preview-eyebrow {
                margin-bottom: 5px;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.11em;
                color: #7f8da1;
            }

            .scrape-plan-preview-target {
                min-width: 0;
                font-size: 13px;
                font-weight: 700;
                line-height: 1.4;
                color: #17233c;
            }

            .scrape-plan-preview-target-url {
                display: block;
                margin-top: 3px;
                overflow: hidden;
                font-size: 11px;
                font-weight: 400;
                color: #8491a4;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .scrape-plan-analysis-state {
                padding: 22px 14px;
                border: 1px dashed #d8e1ec;
                border-radius: 10px;
                background: #f8fafc;
                text-align: center;
                font-size: 12px;
                line-height: 1.55;
                color: #75849a;
            }

            .scrape-plan-analysis-state.error {
                border-color: #efcccc;
                background: #fff8f8;
                color: #bd4646;
            }

            .scrape-plan-table-wrap {
                overflow-x: auto;
                border: 1px solid #e2e8f0;
                border-radius: 10px;
            }

            .scrape-plan-table {
                width: 100%;
                border-collapse: collapse;
                table-layout: fixed;
                background: #ffffff;
            }

            .scrape-plan-table th {
                padding: 9px 10px;
                border-bottom: 1px solid #e2e8f0;
                background: #f8fafc;
                text-align: left;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.06em;
                color: #8491a4;
            }

            .scrape-plan-table td {
                padding: 10px;
                border-bottom: 1px solid #edf1f5;
                vertical-align: top;
                font-size: 12px;
                color: #536177;
            }

            .scrape-plan-table tr:last-child td {
                border-bottom: 0;
            }

            .scrape-plan-select-column {
                width: 42px;
                text-align: center !important;
            }

            .scrape-plan-field-column {
                width: 22%;
            }

            .scrape-plan-type-column {
                width: 92px;
            }

            .scrape-plan-source-column {
                width: 88px;
            }

            .scrape-plan-field-name {
                display: inline-block;
                max-width: 100%;
                overflow: hidden;
                font-weight: 700;
                color: #1d2d46;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .scrape-plan-sample {
                display: -webkit-box;
                overflow: hidden;
                line-height: 1.45;
                color: #46566f;
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 2;
                word-break: break-word;
            }

            .scrape-plan-type,
            .scrape-plan-source {
                display: inline-flex;
                align-items: center;
                min-height: 22px;
                padding: 2px 7px;
                border-radius: 999px;
                background: #f0f4f8;
                font-size: 10px;
                font-weight: 700;
                color: #64748b;
            }

            .scrape-plan-field-checkbox {
                width: 15px;
                height: 15px;
                margin: 1px 0 0;
                accent-color: #1f4f8e;
                cursor: pointer;
            }

            .scrape-plan-preview-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                margin-top: 10px;
                font-size: 11px;
                color: #7c899d;
            }

            .scrape-plan-status {
                min-height: 18px;
                margin-top: 10px;
                font-size: 12px;
                line-height: 1.5;
                color: #7b8aa0;
            }

            .scrape-plan-status.success {
                color: #23845d;
            }

            .scrape-plan-status.warning {
                color: #a36c16;
            }

            .scrape-plan-status.error {
                color: #c24747;
            }

            @media (max-width: 760px) {

                .scrape-plan-source-column,
                .scrape-plan-source-cell {
                    display: none;
                }

                .scrape-plan-field-column {
                    width: 28%;
                }

                .scrape-plan-type-column {
                    width: 78px;
                }
            }
        \`;


        document.head.append(
            style,
        );
    }


    const scrapePlanCard =
        findScrapePlanCard();


    if (
        scrapePlanCard === null
    ) {

        throw new Error(
            'Scrape Plan card was not found.',
        );
    }


    const discoveryPreviewShell =
        document.getElementById(
            'structureDiscoveryPreviewShell',
        );


    /**
     * Move the COMPLETE Scrape Plan card above
     * Discovered Structure + Page Preview.
     */
    if (
        discoveryPreviewShell !== null
        && discoveryPreviewShell
            .parentElement !== null
        && scrapePlanCard
            !== discoveryPreviewShell
    ) {

        discoveryPreviewShell
            .parentElement
            .insertBefore(
                scrapePlanCard,
                discoveryPreviewShell,
            );
    }


    const panel =
        document.createElement(
            'section',
        );


    panel.id =
        'scrapePlanLivePreview';


    panel.className =
        'scrape-plan-live-preview';


    panel.innerHTML = \`
        <div class="scrape-plan-preview-header">

            <div>

                <div class="scrape-plan-preview-eyebrow">
                    SCRAPABLE DATA PREVIEW
                </div>

                <div
                    id="scrapePlanTarget"
                    class="scrape-plan-preview-target"
                >
                    Select a page from the discovered structure
                </div>

            </div>

        </div>

        <div
            id="scrapePlanBody"
            class="scrape-plan-analysis-state"
        >
            Click Home or any previewable page node.
            Useful valued fields detected on that page
            will appear here automatically.
        </div>

        <div class="scrape-plan-preview-footer">

            <span id="scrapePlanSummary">
                No page analyzed yet.
            </span>

        </div>

        <div
            id="scrapePlanStatus"
            class="scrape-plan-status"
        ></div>
    \`;


    selectedTargetsElement
        .before(
            panel,
        );


    scrapePlanPanelElement =
        panel;


    scrapePlanTargetElement =
        document.getElementById(
            'scrapePlanTarget',
        );


    scrapePlanBodyElement =
        document.getElementById(
            'scrapePlanBody',
        );


    scrapePlanSummaryElement =
        document.getElementById(
            'scrapePlanSummary',
        );


    scrapePlanStatusElement =
        document.getElementById(
            'scrapePlanStatus',
        );
}


function renderScrapePlanAnalysis() {

    ensureScrapePlanUi();


    if (
        activeAnalysisNode === null
    ) {

        scrapePlanTargetElement.textContent =
            'Select a page from the discovered structure';


        scrapePlanBodyElement.className =
            'scrape-plan-analysis-state';


        scrapePlanBodyElement.textContent =
            'Click Home or any previewable page node. '
            + 'Useful valued fields detected on that page '
            + 'will appear here automatically.';


        scrapePlanSummaryElement.textContent =
            'No page analyzed yet.';


        updateScrapeButtonState();


        return;
    }


    scrapePlanTargetElement.innerHTML =
        '';


    const targetLabel =
        document.createElement(
            'span',
        );


    targetLabel.textContent =
        activeAnalysisNode.label;


    const targetUrl =
        document.createElement(
            'span',
        );


    targetUrl.className =
        'scrape-plan-preview-target-url';


    targetUrl.textContent =
        activeAnalysisNode.url;


    scrapePlanTargetElement.append(
        targetLabel,
        targetUrl,
    );


    if (
        targetAnalysisInFlight
    ) {

        scrapePlanBodyElement.className =
            'scrape-plan-analysis-state';


        scrapePlanBodyElement.textContent =
            \`Analyzing \${activeAnalysisNode.label}... \`
            + 'Finding useful valued scrapable data.';


        scrapePlanSummaryElement.textContent =
            'Analyzing page...';


        updateScrapeButtonState();


        return;
    }


    if (
        targetAnalysisError
    ) {

        scrapePlanBodyElement.className =
            'scrape-plan-analysis-state error';


        scrapePlanBodyElement.textContent =
            targetAnalysisError;


        scrapePlanSummaryElement.textContent =
            'Analysis unavailable.';


        updateScrapeButtonState();


        return;
    }


    const suggestions =
        Array.isArray(
            activeAnalysisResult
                ?.suggestions,
        )
            ? activeAnalysisResult.suggestions
            : [];


    if (
        suggestions.length === 0
    ) {

        scrapePlanBodyElement.className =
            'scrape-plan-analysis-state';


        scrapePlanBodyElement.textContent =
            'No useful valued fields were found on this page.';


        scrapePlanSummaryElement.textContent =
            '0 useful fields detected.';


        updateScrapeButtonState();


        return;
    }


    scrapePlanBodyElement.className =
        'scrape-plan-table-wrap';


    scrapePlanBodyElement.innerHTML =
        '';


    const table =
        document.createElement(
            'table',
        );


    table.className =
        'scrape-plan-table';


    table.innerHTML = \`
        <thead>
            <tr>
                <th class="scrape-plan-select-column">
                    USE
                </th>

                <th class="scrape-plan-field-column">
                    FIELD
                </th>

                <th>
                    SAMPLE VALUE
                </th>

                <th class="scrape-plan-type-column">
                    TYPE
                </th>

                <th class="scrape-plan-source-column">
                    SOURCE
                </th>
            </tr>
        </thead>
    \`;


    const tbody =
        document.createElement(
            'tbody',
        );


    const selection =
        getActiveSuggestionSelection();


    for (
        const suggestion
        of suggestions
    ) {

        const row =
            document.createElement(
                'tr',
            );


        const selectionCell =
            document.createElement(
                'td',
            );


        selectionCell.className =
            'scrape-plan-select-column';


        const checkbox =
            document.createElement(
                'input',
            );


        checkbox.type =
            'checkbox';


        checkbox.className =
            'scrape-plan-field-checkbox';


        const suggestionIdentity =
            getSuggestionIdentity(
                suggestion,
            );


        checkbox.checked =
            selection.has(
                suggestionIdentity,
            );


        checkbox.addEventListener(
            'change',
            () => {

                if (
                    checkbox.checked
                ) {

                    selection.add(
                        suggestionIdentity,
                    );

                } else {

                    selection.delete(
                        suggestionIdentity,
                    );
                }


                clearScrapeSubmissionStatus();

                renderScrapePlanAnalysis();
            },
        );


        selectionCell.append(
            checkbox,
        );


        const fieldCell =
            document.createElement(
                'td',
            );


        const fieldName =
            document.createElement(
                'span',
            );


        fieldName.className =
            'scrape-plan-field-name';


        fieldName.textContent =
            suggestion.fieldName;


        fieldName.title =
            suggestion.path;


        fieldCell.append(
            fieldName,
        );


        const sampleCell =
            document.createElement(
                'td',
            );


        const sample =
            document.createElement(
                'span',
            );


        sample.className =
            'scrape-plan-sample';


        sample.textContent =
            suggestion.sampleValue;


        sample.title =
            suggestion.sampleValue;


        sampleCell.append(
            sample,
        );


        const typeCell =
            document.createElement(
                'td',
            );


        const type =
            document.createElement(
                'span',
            );


        type.className =
            'scrape-plan-type';


        type.textContent =
            suggestion.type;


        typeCell.append(
            type,
        );


        const sourceCell =
            document.createElement(
                'td',
            );


        sourceCell.className =
            'scrape-plan-source-cell';


        const source =
            document.createElement(
                'span',
            );


        source.className =
            'scrape-plan-source';


        source.textContent =
            suggestion.source;


        sourceCell.append(
            source,
        );


        row.append(
            selectionCell,
            fieldCell,
            sampleCell,
            typeCell,
            sourceCell,
        );


        tbody.append(
            row,
        );
    }


    table.append(
        tbody,
    );


    scrapePlanBodyElement.append(
        table,
    );


    scrapePlanSummaryElement.textContent =
        \`\${suggestions.length} useful field(s) detected\`
        + \` · \${selection.size} selected\`;


    updateScrapeButtonState();
}


async function readTargetAnalysisError(
    response,
) {

    try {

        const body =
            await response.json();


        if (
            body
            && typeof body.error
                === 'string'
        ) {

            return body.error;
        }

    } catch {

        // Fall through.
    }


    return (
        \`Target analysis failed with HTTP \${response.status}.\`
    );
}


async function analyzeNode(
    node,
) {

    if (
        !node
        || typeof node.url
            !== 'string'
        || node.url.length === 0
    ) {

        return;
    }


    ensureScrapePlanUi();


    activeAnalysisNode =
        node;


    targetAnalysisError =
        '';


    const cachedResult =
        targetAnalysisCache.get(
            node.url,
        );


    if (
        cachedResult !== undefined
    ) {

        activeAnalysisResult =
            cachedResult;


        initializeSuggestionSelection(
            node,
            cachedResult,
        );


        targetAnalysisInFlight =
            false;


        renderScrapePlanAnalysis();


        return;
    }


    activeAnalysisResult =
        null;


    targetAnalysisInFlight =
        true;


    renderScrapePlanAnalysis();


    const requestSequence =
        ++targetAnalysisRequestSequence;


    try {

        const response =
            await fetch(
                '/api/structure/analyze-target',
                {
                    method:
                        'POST',

                    headers: {
                        'content-type':
                            'application/json',
                    },

                    body:
                        JSON.stringify({
                            target: {
                                nodeId:
                                    node.id,

                                label:
                                    node.label,

                                url:
                                    node.url,
                            },
                        }),
                },
            );


        if (
            !response.ok
        ) {

            throw new Error(
                await readTargetAnalysisError(
                    response,
                ),
            );
        }


        const result =
            await response.json();


        if (
            requestSequence
            !== targetAnalysisRequestSequence
        ) {

            return;
        }


        targetAnalysisCache.set(
            node.url,
            result,
        );


        initializeSuggestionSelection(
            node,
            result,
        );


        activeAnalysisResult =
            result;


        targetAnalysisError =
            '';

    } catch (
        error
    ) {

        if (
            requestSequence
            !== targetAnalysisRequestSequence
        ) {

            return;
        }


        activeAnalysisResult =
            null;


        targetAnalysisError =
            error instanceof Error
                ? error.message
                : 'Unable to analyze this page.';

    } finally {

        if (
            requestSequence
            === targetAnalysisRequestSequence
        ) {

            targetAnalysisInFlight =
                false;


            renderScrapePlanAnalysis();
        }
    }
}


function activateStructureNode(
    node,
) {

    void previewNode(
        node,
    );


    void analyzeNode(
        node,
    );
}


function resetScrapePlanAnalysis() {

    targetAnalysisRequestSequence +=
        1;


    activeAnalysisNode =
        null;


    activeAnalysisResult =
        null;


    targetAnalysisError =
        '';


    targetAnalysisInFlight =
        false;


    targetAnalysisCache.clear();


    targetAnalysisSelections.clear();


    ensureScrapePlanUi();

    renderScrapePlanAnalysis();
}


function getRequestedFieldsForSubmission() {

    if (
        activeAnalysisNode === null
        || activeAnalysisResult === null
    ) {

        throw new Error(
            'Click a page in Discovered Structure '
            + 'to analyze its scrapable data first.',
        );
    }


    const suggestions =
        Array.isArray(
            activeAnalysisResult.suggestions,
        )
            ? activeAnalysisResult.suggestions
            : [];


    const selection =
        getActiveSuggestionSelection();


    const selectedSuggestions =
        suggestions.filter(
            suggestion =>
                selection.has(
                    getSuggestionIdentity(
                        suggestion,
                    ),
                ),
        );


    if (
        selectedSuggestions.length === 0
    ) {

        throw new Error(
            'Select at least one detected field '
            + 'from Scrapable Data Preview.',
        );
    }


    return selectedSuggestions.map(
        suggestion => ({

            name:
                suggestion.fieldName,

            type:
                suggestion.type,

            paths: [
                suggestion.path,
            ],

            required:
                true,
        }),
    );
}


function requestedFieldsAreValid() {

    try {

        getRequestedFieldsForSubmission();


        return true;

    } catch {

        return false;
    }
}


function updateScrapeButtonState() {

    const targets =
        getSelectedTargets();


    scrapeButton.disabled =
        scrapeSubmissionInFlight
        || targetAnalysisInFlight
        || targets.length === 0
        || !requestedFieldsAreValid();
}


function setScrapeSubmissionStatus(
    message,
    kind = '',
) {

    ensureScrapePlanUi();


    scrapePlanStatusElement.textContent =
        message;


    scrapePlanStatusElement.className =
        'scrape-plan-status'
        + (
            kind
                ? \` \${kind}\`
                : ''
        );
}


function clearScrapeSubmissionStatus() {

    setScrapeSubmissionStatus(
        '',
    );
}


function setScrapeSubmissionLoading(
    loading,
) {

    scrapeSubmissionInFlight =
        loading;


    scrapeButton.textContent =
        loading
            ? 'Submitting...'
            : 'Scrape Selected';


    updateScrapeButtonState();
}


`;

text =
    text.slice(
        0,
        fieldsStart,
    )
    + liveScrapePlan
    + text.slice(
        fieldsEnd,
    );


/**
 * -------------------------------------------------
 * 3. Node click = screenshot + scrape analysis
 * -------------------------------------------------
 */

const oldPreviewClick = `                void previewNode(
                    node,
                );`;

const newPreviewClick = `                activateStructureNode(
                    node,
                );`;

if (
    !text.includes(
        oldPreviewClick,
    )
) {
    throw new Error(
        'Could not find structure-node preview click handler.',
    );
}

text =
    text.replace(
        oldPreviewClick,
        newPreviewClick,
    );


/**
 * -------------------------------------------------
 * 4. Reset analysis on every new website discovery
 * -------------------------------------------------
 */

const oldDiscoveryReset = `    resetPreview();


    discoveryStatus.textContent =`;

const newDiscoveryReset = `    resetPreview();
    resetScrapePlanAnalysis();


    discoveryStatus.textContent =`;

if (
    !text.includes(
        oldDiscoveryReset,
    )
) {
    throw new Error(
        'Could not find discovery reset block.',
    );
}

text =
    text.replace(
        oldDiscoveryReset,
        newDiscoveryReset,
    );


/**
 * -------------------------------------------------
 * 5. Better validation message
 * -------------------------------------------------
 */

text =
    text.replace(
        `                    : 'Check the requested fields.',`,
        `                    : 'Check the detected scrape-plan fields.',`,
    );


/**
 * -------------------------------------------------
 * 6. Replace old frontend initialization
 * -------------------------------------------------
 */

const oldInit = `ensureRequestedFieldsUi();
ensurePreviewUi();
indexStructureTree();
refresh();`;

const newInit = `ensurePreviewUi();
ensureScrapePlanUi();
indexStructureTree();
renderScrapePlanAnalysis();
refresh();`;

if (
    !text.includes(
        oldInit,
    )
) {
    throw new Error(
        'Could not find old frontend initialization.',
    );
}

text =
    text.replace(
        oldInit,
        newInit,
    );


/**
 * -------------------------------------------------
 * Write final file
 * -------------------------------------------------
 */

fs.writeFileSync(
    appPath,
    text,
    'utf8',
);


console.log(
    'Updated:',
    appPath,
);

console.log(
    'Backup:',
    backupPath,
);

console.log(
    'Lines:',
    text.split(/\r?\n/).length,
);