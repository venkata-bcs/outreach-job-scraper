let structureTree =
    null;


let allNodes =
    [];


let nodeMap =
    new Map();

let activePreviewNodeId =
    null;

let previewRequestSequence =
    0;

const previewCache =
    new Map();

let previewPanel =
    null;

let previewTitle =
    null;

let previewUrl =
    null;

let previewImage =
    null;

let previewPlaceholder =
    null;

let previewLoading =
    null;

let previewError =
    null;

const selectedNodeIds =
    new Set();


const collapsedNodeIds =
    new Set();


const treeElement =
    document.querySelector(
        '#structureTree',
    );


const selectedTargetsElement =
    document.querySelector(
        '#selectedTargets',
    );


const selectedCountElement =
    document.querySelector(
        '#selectedCount',
    );


const nodeCountElement =
    document.querySelector(
        '#nodeCount',
    );


const emptySelectionElement =
    document.querySelector(
        '#emptySelection',
    );


const clearButton =
    document.querySelector(
        '#clearButton',
    );


const scrapeButton =
    document.querySelector(
        '#scrapeButton',
    );

/**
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


const targetAnalysisEdits =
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


const discoverForm =
    document.querySelector(
        '#discoverForm',
    );


const discoverButton =
    document.querySelector(
        '#discoverButton',
    );


const websiteInput =
    document.querySelector(
        '#websiteInput',
    );


const websiteValue =
    document.querySelector(
        '#websiteValue',
    );


const discoveryStatus =
    document.querySelector(
        '#discoveryStatus',
    );

function ensurePreviewUi() {

    if (
        document.getElementById(
            'structurePreviewStyles',
        ) === null
    ) {

        const style =
            document.createElement(
                'style',
            );


        style.id =
            'structurePreviewStyles';


        style.textContent = `
            .structure-discovery-preview-shell {
                display: grid;
                grid-template-columns:
                    minmax(0, 1fr)
                    380px;
                align-items: start;
                gap: 18px;

                /*
                * Let this one section grow wider than
                * the normal content column so the preview
                * can live beside the discovery card.
                */
                width: min(
                    1340px,
                    calc(100vw - 40px)
                );

                position: relative;
                left: 50%;
                transform: translateX(-50%);
            }

            .structure-discovery-preview-shell
            > * {
                min-width: 0;
            }

            .structure-preview-panel {
                position: sticky;
                top: 18px;

                width: 100%;
                min-width: 0;

                display: flex;
                flex-direction: column;

                overflow: hidden;

                border: 1px solid #dfe5ee;
                border-radius: 16px;

                background: #ffffff;

                box-shadow:
                    0 14px 36px
                    rgba(15, 23, 42, 0.08);
            }

            .structure-preview-header {
                padding: 14px 16px 12px;

                border-bottom:
                    1px solid #edf1f5;

                background: #ffffff;
            }

            .structure-preview-eyebrow {
                margin-bottom: 5px;

                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.12em;

                color: #7d8899;
            }

            .structure-preview-title {
                margin: 0;

                font-size: 15px;
                line-height: 1.35;

                color: #132238;
            }

            .structure-preview-url {
                margin-top: 5px;

                max-width: 100%;

                overflow: hidden;

                font-size: 11px;
                line-height: 1.35;

                text-overflow: ellipsis;
                white-space: nowrap;

                color: #7b8798;
            }

            .structure-preview-frame {
                height: 630px;
                min-height: 420px;

                display: flex;
                align-items: flex-start;
                justify-content: center;

                padding: 14px;

                overflow: hidden;

                background:
                    linear-gradient(
                        180deg,
                        #f8fafc 0%,
                        #f1f4f8 100%
                    );
            }

            .structure-preview-image {
                display: block;

                width: auto;
                max-width: 100%;

                height: auto;
                max-height: 100%;

                object-fit: contain;

                border:
                    1px solid #d8dee8;

                border-radius: 11px;

                background: #ffffff;

                box-shadow:
                    0 7px 24px
                    rgba(15, 23, 42, 0.12);
            }

            .structure-preview-state {
                width: 100%;

                padding: 40px 20px;

                text-align: center;

                font-size: 12px;
                line-height: 1.5;

                color: #7a8798;
            }

            .structure-preview-error {
                color: #a13a3a;
            }

            .node-row.structure-preview-active {
                border-radius: 8px;

                background: #f2f6ff;
            }

            .node-content[data-previewable="true"] {
                cursor: pointer;
            }

            /*
            * On genuinely smaller screens,
            * preview moves below the discovery card.
            *
            * Desktop remains exactly like the target
            * screenshot.
            */
            @media (max-width: 1180px) {

                .structure-discovery-preview-shell {
                    width: 100%;

                    grid-template-columns:
                        1fr;

                    left: auto;
                    transform: none;
                }

                .structure-preview-panel {
                    position: relative;
                    top: auto;
                }

                .structure-preview-frame {
                    height: 500px;
                }
            }
        `;


        document.head.append(
            style,
        );
    }


    previewPanel =
        document.getElementById(
            'previewPanel',
        );


    if (
        previewPanel === null
    ) {

        previewPanel =
            document.createElement(
                'aside',
            );


        previewPanel.id =
            'previewPanel';

        previewPanel.className =
            'structure-preview-panel';


        previewPanel.innerHTML = `
            <div class="structure-preview-header">
                <div class="structure-preview-eyebrow">
                    PAGE PREVIEW
                </div>

                <h3
                    id="previewTitle"
                    class="structure-preview-title"
                >
                    Select a page
                </h3>

                <div
                    id="previewUrl"
                    class="structure-preview-url"
                ></div>
            </div>

            <div class="structure-preview-frame">
                <div
                    id="previewPlaceholder"
                    class="structure-preview-state"
                >
                    Click Home or any page node to show
                    a static screenshot preview.
                </div>

                <div
                    id="previewLoading"
                    class="structure-preview-state"
                    hidden
                >
                    Capturing preview...
                </div>

                <div
                    id="previewError"
                    class="
                        structure-preview-state
                        structure-preview-error
                    "
                    hidden
                >
                    Preview unavailable.
                </div>

                <img
                    id="previewImage"
                    class="structure-preview-image"
                    alt="Static page preview"
                    hidden
                >
            </div>
        `;



    }


/**
 * Find the smallest ancestor that represents
 * the complete Discovered Structure card.
 *
 * It must contain:
 *
 * - Discover form
 * - Node count
 * - Structure tree
 *
 * but NOT Selected Targets.
 */
function findDiscoveryCard() {

    let candidate =
        treeElement.parentElement;


    while (
        candidate !== null
        && candidate !== document.body
    ) {

        if (
            candidate.contains(
                discoverForm,
            )
            && candidate.contains(
                nodeCountElement,
            )
            && !candidate.contains(
                selectedTargetsElement,
            )
        ) {

            return candidate;
        }


        candidate =
            candidate.parentElement;
    }


    return null;
}


/**
 * Remove the temporary layout from the previous
 * frontend experiment if it exists.
 */
const oldPreviewLayout =
    document.getElementById(
        'structureTreePreviewLayout',
    );


if (
    oldPreviewLayout !== null
) {

    const oldLayoutParent =
        oldPreviewLayout.parentElement;


    if (
        oldLayoutParent !== null
    ) {

        oldLayoutParent.insertBefore(
            treeElement,
            oldPreviewLayout,
        );
    }


    oldPreviewLayout.remove();
}


const discoveryCard =
    findDiscoveryCard();


if (
    discoveryCard === null
) {

    throw new Error(
        'Discovered Structure card was not found.',
    );
}


let discoveryPreviewShell =
    document.getElementById(
        'structureDiscoveryPreviewShell',
    );


if (
    discoveryPreviewShell === null
) {

    const discoveryCardParent =
        discoveryCard.parentElement;


    if (
        discoveryCardParent === null
    ) {

        throw new Error(
            'Discovered Structure card parent was not found.',
        );
    }


    discoveryPreviewShell =
        document.createElement(
            'div',
        );


    discoveryPreviewShell.id =
        'structureDiscoveryPreviewShell';


    discoveryPreviewShell.className =
        'structure-discovery-preview-shell';


    /**
     * Put the shell exactly where the original
     * Discovered Structure card was.
     */
    discoveryCardParent.insertBefore(
        discoveryPreviewShell,
        discoveryCard,
    );


    /**
     * Left side:
     * existing complete discovery card.
     */
    discoveryPreviewShell.append(
        discoveryCard,
    );
}


/**
 * Right side:
 * page preview.
 */
discoveryPreviewShell.append(
    previewPanel,
);


    previewTitle =
        document.getElementById(
            'previewTitle',
        );

    previewUrl =
        document.getElementById(
            'previewUrl',
        );

    previewImage =
        document.getElementById(
            'previewImage',
        );

    previewPlaceholder =
        document.getElementById(
            'previewPlaceholder',
        );

    previewLoading =
        document.getElementById(
            'previewLoading',
        );

    previewError =
        document.getElementById(
            'previewError',
        );
}


function setPreviewState(
    {
        placeholder = false,
        loading = false,
        error = false,
        image = false,
    },
) {

    ensurePreviewUi();


    previewPlaceholder.hidden =
        !placeholder;

    previewLoading.hidden =
        !loading;

    previewError.hidden =
        !error;

    previewImage.hidden =
        !image;
}


function resetPreview() {

    previewRequestSequence +=
        1;

    activePreviewNodeId =
        null;


    for (
        const objectUrl
        of previewCache.values()
    ) {

        URL.revokeObjectURL(
            objectUrl,
        );
    }


    previewCache.clear();


    ensurePreviewUi();


    previewTitle.textContent =
        'Select a page';

    previewUrl.textContent =
        '';

    previewImage.removeAttribute(
        'src',
    );


    setPreviewState({
        placeholder:
            true,
    });
}


async function readPreviewError(
    response,
) {

    try {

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

            const body =
                await response.json();


            if (
                body
                && typeof body.error
                    === 'string'
            ) {

                return body.error;
            }
        }


        const text =
            await response.text();


        return text.trim()
            || `Preview failed with HTTP ${response.status}.`;

    } catch {

        return `Preview failed with HTTP ${response.status}.`;
    }
}


function showPreviewImage(
    node,
    objectUrl,
) {

    ensurePreviewUi();


    previewTitle.textContent =
        node.label;

    previewUrl.textContent =
        node.url;


    previewImage.src =
        objectUrl;


    setPreviewState({
        image:
            true,
    });
}


function showPreviewError(
    node,
    message,
) {

    ensurePreviewUi();


    previewTitle.textContent =
        node?.label
        ?? 'Preview unavailable';

    previewUrl.textContent =
        node?.url
        ?? '';

    previewError.textContent =
        message
        || 'Preview unavailable.';


    setPreviewState({
        error:
            true,
    });
}


async function previewNode(
    node,
) {

    if (
        !node
        || typeof node.url
            !== 'string'
        || node.url.length === 0
    ) {

        showPreviewError(
            node,
            'This structure node does not have a previewable URL.',
        );

        return;
    }


    ensurePreviewUi();


    activePreviewNodeId =
        node.id;


    previewTitle.textContent =
        node.label;

    previewUrl.textContent =
        node.url;


    setPreviewState({
        loading:
            true,
    });


    renderTree();


    const cachedObjectUrl =
        previewCache.get(
            node.url,
        );


    if (
        cachedObjectUrl
    ) {

        showPreviewImage(
            node,
            cachedObjectUrl,
        );

        return;
    }


    const requestSequence =
        ++previewRequestSequence;


    try {

        const response =
            await fetch(
                '/api/structure/preview',
                {
                    method:
                        'POST',

                    headers: {
                        'content-type':
                            'application/json',
                    },

                    body:
                        JSON.stringify({
                            url:
                                node.url,
                        }),
                },
            );


        if (
            !response.ok
        ) {

            throw new Error(
                await readPreviewError(
                    response,
                ),
            );
        }


        const contentType =
            response.headers.get(
                'content-type',
            )
            ?? '';


        if (
            !contentType.includes(
                'image/png',
            )
        ) {

            throw new Error(
                'Preview endpoint did not return a PNG image.',
            );
        }


        const imageBlob =
            await response.blob();


        if (
            requestSequence
            !== previewRequestSequence
        ) {

            return;
        }


        const objectUrl =
            URL.createObjectURL(
                imageBlob,
            );


        previewCache.set(
            node.url,
            objectUrl,
        );


        showPreviewImage(
            node,
            objectUrl,
        );

    } catch (
        error
    ) {

        if (
            requestSequence
            !== previewRequestSequence
        ) {

            return;
        }


        showPreviewError(
            node,
            error instanceof Error
                ? error.message
                : 'Preview unavailable.',
        );
    }
}


function flattenTree(
    node,
) {

    return [
        node,

        ...(node.children ?? [])
            .flatMap(
                child =>
                    flattenTree(
                        child,
                    ),
            ),
    ];
}


function indexStructureTree() {

    if (
        structureTree === null
    ) {

        allNodes =
            [];


        nodeMap =
            new Map();


        return;
    }


    allNodes =
        flattenTree(
            structureTree.root,
        );


    nodeMap =
        new Map(
            allNodes.map(
                node => [
                    node.id,
                    node,
                ],
            ),
        );
}


function normalizeWebsiteInput(
    value,
) {

    const trimmed =
        value.trim();


    if (
        trimmed.length === 0
    ) {

        throw new Error(
            'Enter a website URL.',
        );
    }


    const candidate =
        /^[a-z][a-z\d+.-]*:\/\//iu
            .test(
                trimmed,
            )
            ? trimmed
            : `https://${trimmed}`;


    const parsed =
        new URL(
            candidate,
        );


    if (
        parsed.protocol !== 'http:'
        && parsed.protocol !== 'https:'
    ) {

        throw new Error(
            'Only HTTP(S) URLs are supported.',
        );
    }


    return parsed.href;
}


function getScrapeableDescendants(
    node,
) {

    const targets =
        [];


    function visit(
        current,
    ) {

        if (
            current.scrapeable
            && current.url
        ) {

            targets.push(
                current,
            );
        }


        for (
            const child
            of current.children ?? []
        ) {

            visit(
                child,
            );
        }
    }


    visit(
        node,
    );


    return targets;
}


function hasSelectedDescendant(
    node,
) {

    for (
        const child
        of node.children ?? []
    ) {

        if (
            selectedNodeIds.has(
                child.id,
            )
        ) {

            return true;
        }


        if (
            hasSelectedDescendant(
                child,
            )
        ) {

            return true;
        }
    }


    return false;
}


function renderTree() {

    treeElement.innerHTML =
        '';


    if (
        structureTree === null
    ) {

        const message =
            document.createElement(
                'div',
            );


        message.className =
            'empty-selection';


        message.innerHTML = `
            <strong>
                No structure discovered yet
            </strong>

            <p>
                Enter a website URL and click Discover.
            </p>
        `;


        treeElement.append(
            message,
        );


        nodeCountElement.textContent =
            '0 nodes';


        return;
    }


    treeElement.append(
        createNodeElement(
            structureTree.root,
        ),
    );


    nodeCountElement.textContent =
        `${allNodes.length} nodes`;
}


function createNodeElement(
    node,
) {

    const wrapper =
        document.createElement(
            'div',
        );


    wrapper.className =
        'tree-node';


    const row =
        document.createElement(
            'div',
        );


    row.className =
        'node-row';


    if (
        node.id
        === activePreviewNodeId
    ) {

        row.classList.add(
            'structure-preview-active',
        );
    }


    const childrenList =
        node.children ?? [];


    const hasChildren =
        childrenList.length > 0;


    const toggle =
        document.createElement(
            'button',
        );


    toggle.type =
        'button';


    toggle.className =
        hasChildren
            ? 'node-toggle'
            : 'node-toggle placeholder';


    toggle.textContent =
        collapsedNodeIds.has(
            node.id,
        )
            ? '›'
            : '⌄';


    if (
        hasChildren
    ) {

        toggle.addEventListener(
            'click',
            event => {

                event.stopPropagation();


                if (
                    collapsedNodeIds.has(
                        node.id,
                    )
                ) {

                    collapsedNodeIds.delete(
                        node.id,
                    );

                } else {

                    collapsedNodeIds.add(
                        node.id,
                    );
                }


                renderTree();
            },
        );
    }


    row.append(
        toggle,
    );


    const checkbox =
        document.createElement(
            'input',
        );


    checkbox.type =
        'checkbox';


    checkbox.className =
        'node-checkbox';


    checkbox.disabled =
        !node.scrapeable
        || !node.url;


    checkbox.checked =
        selectedNodeIds.has(
            node.id,
        );


    checkbox.indeterminate =
        !checkbox.checked
        && hasSelectedDescendant(
            node,
        );


    checkbox.addEventListener(
        'click',
        event => {

            event.stopPropagation();
        },
    );


    checkbox.addEventListener(
        'change',
        () => {

            if (
                checkbox.checked
            ) {

                selectedNodeIds.add(
                    node.id,
                );

            } else {

                selectedNodeIds.delete(
                    node.id,
                );
            }


            refresh();
        },
    );


    row.append(
        checkbox,
    );


    const content =
        document.createElement(
            'div',
        );


    content.className =
        'node-content';


    if (
        node.url
    ) {

        content.dataset.previewable =
            'true';


        content.addEventListener(
            'click',
            event => {

                event.stopPropagation();

                activateStructureNode(
                    node,
                );
            },
        );
    }


    const titleRow =
        document.createElement(
            'div',
        );


    titleRow.className =
        'node-title-row';


    const label =
        document.createElement(
            'span',
        );


    label.className =
        'node-label';


    label.textContent =
        node.label;


    titleRow.append(
        label,
    );


    if (
        !node.scrapeable
    ) {

        const badge =
            document.createElement(
                'span',
            );


        badge.className =
            'structure-only';


        badge.textContent =
            'STRUCTURE';


        titleRow.append(
            badge,
        );
    }


    content.append(
        titleRow,
    );


    const meta =
        document.createElement(
            'div',
        );


    meta.className =
        'node-meta';


    if (
        node.url
    ) {

        const url =
            document.createElement(
                'span',
            );


        url.className =
            'node-url';


        url.textContent =
            node.url;


        meta.append(
            url,
        );
    }


    const confidence =
        document.createElement(
            'span',
        );


    confidence.className =
        'confidence';


    confidence.textContent =
        `${Math.round(
            node.confidence * 100,
        )}% confidence`;


    meta.append(
        confidence,
    );


    content.append(
        meta,
    );


    row.append(
        content,
    );


    if (
        hasChildren
    ) {

        const branchButton =
            document.createElement(
                'button',
            );


        branchButton.type =
            'button';


        branchButton.className =
            'branch-button';


        branchButton.textContent =
            'Select branch';


        branchButton.addEventListener(
            'click',
            event => {

                event.stopPropagation();


                const descendants =
                    getScrapeableDescendants(
                        node,
                    );


                const branchIsFullySelected =
                    descendants.length > 0
                    && descendants.every(
                        target =>
                            selectedNodeIds.has(
                                target.id,
                            ),
                    );


                for (
                    const target
                    of descendants
                ) {

                    if (
                        branchIsFullySelected
                    ) {

                        selectedNodeIds.delete(
                            target.id,
                        );

                    } else {

                        selectedNodeIds.add(
                            target.id,
                        );
                    }
                }


                refresh();
            },
        );


        row.append(
            branchButton,
        );
    }


    wrapper.append(
        row,
    );


    if (
        hasChildren
    ) {

        const children =
            document.createElement(
                'div',
            );


        children.className =
            collapsedNodeIds.has(
                node.id,
            )
                ? 'node-children hidden'
                : 'node-children';


        for (
            const child
            of childrenList
        ) {

            children.append(
                createNodeElement(
                    child,
                ),
            );
        }


        wrapper.append(
            children,
        );
    }


    return wrapper;
}


function getSelectedTargets() {

    return [
        ...selectedNodeIds,
    ]
        .map(
            id =>
                nodeMap.get(
                    id,
                ),
        )
        .filter(
            node =>
                node
                && node.scrapeable
                && node.url,
        )
        .map(
            node => ({

                nodeId:
                    node.id,

                label:
                    node.label,

                url:
                    node.url,
            }),
        );
}

/**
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
        '\u0000',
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

function getActiveSuggestionEdits() {

    if (
        activeAnalysisNode === null
    ) {

        return new Map();
    }


    const existing =
        targetAnalysisEdits.get(
            activeAnalysisNode.url,
        );


    if (
        existing !== undefined
    ) {

        return existing;
    }


    const edits =
        new Map();


    targetAnalysisEdits.set(
        activeAnalysisNode.url,
        edits,
    );


    return edits;
}

function initializeSuggestionEdits(
    node,
    result,
) {

    if (
        targetAnalysisEdits.has(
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


    const edits =
        new Map();


    for (
        const suggestion
        of suggestions
    ) {

        const identity =
            getSuggestionIdentity(
                suggestion,
            );


        edits.set(
            identity,
            {
                /**
                 * AI recommendation becomes the initial
                 * editable user title.
                 *
                 * If AI is unavailable, use the
                 * deterministic technical field name.
                 */
                userDesiredTitle:
                    (
                        typeof suggestion.aiRecommendation
                            === 'string'
                        && suggestion.aiRecommendation
                            .trim()
                            .length > 0
                    )
                        ? suggestion.aiRecommendation.trim()
                        : suggestion.fieldName,

                description:
                    (
                        typeof suggestion.description
                            === 'string'
                    )
                        ? suggestion.description
                        : '',
            },
        );
    }


    targetAnalysisEdits.set(
        node.url,
        edits,
    );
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


        style.textContent = `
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

            .scrape-plan-ai-column {
    width: 23%;
}

.scrape-plan-title-column {
    width: 27%;
}

.scrape-plan-description-column {
    width: auto;
}

.scrape-plan-ai-recommendation {
    display: block;
    font-weight: 700;
    line-height: 1.4;
    color: #1d2d46;
    word-break: break-word;
}

.scrape-plan-ai-confidence {
    display: block;
    margin-top: 4px;
    font-size: 10px;
    color: #8a97a9;
}

.scrape-plan-ai-unavailable {
    color: #a36c16;
    font-style: italic;
    font-weight: 600;
}

.scrape-plan-title-input,
.scrape-plan-description-input {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #d8e1ec;
    border-radius: 7px;
    background: #ffffff;
    color: #24344d;
    font: inherit;
    outline: none;
}

.scrape-plan-title-input {
    min-height: 34px;
    padding: 7px 9px;
}

.scrape-plan-description-input {
    min-height: 58px;
    padding: 8px 9px;
    line-height: 1.4;
    resize: vertical;
}

.scrape-plan-title-input:focus,
.scrape-plan-description-input:focus {
    border-color: #7b9bc4;
    box-shadow:
        0 0 0 2px
        rgba(31, 79, 142, 0.08);
}


.scrape-plan-table {
    min-width: 1300px;
}

.scrape-plan-ai-column {
    width: 20%;
}

.scrape-plan-title-column {
    width: 20%;
}

.scrape-plan-values-column {
    width: 27%;
}

.scrape-plan-description-column {
    width: 29%;
}

.scrape-plan-values-cell {
    vertical-align: top;
}

.scrape-plan-values-list {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.scrape-plan-detected-value {
    padding: 6px 8px;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    background: #f8fafc;
    color: #334155;
    font-size: 11px;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    word-break: break-word;
}

.scrape-plan-values-coverage {
    margin-top: 6px;
    font-size: 10px;
    color: #8491a4;
}

.scrape-plan-values-empty {
    font-size: 11px;
    color: #94a3b8;
    font-style: italic;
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

            @media (max-width: 1350px) {

    .scrape-plan-table {
        min-width: 760px;
    }

    .scrape-plan-ai-column {
        width: 190px;
    }

    .scrape-plan-title-column {
        width: 210px;
    }

    .scrape-plan-description-column {
        width: 280px;
    }
}
        `;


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


    panel.innerHTML = `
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
    `;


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
            `Analyzing ${activeAnalysisNode.label}... `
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


    table.innerHTML = `
    <thead>
        <tr>
            <th class="scrape-plan-select-column">
                USE
            </th>

            <th class="scrape-plan-ai-column">
                AI RECOMMENDATION
            </th>

            <th class="scrape-plan-title-column">
                USER DESIRED TITLE
            </th>

            <th class="scrape-plan-values-column">
                DETECTED RECORD VALUES
            </th>

            <th class="scrape-plan-description-column">
                DESCRIPTION
            </th>
        </tr>
    </thead>
`;

    const tbody =
        document.createElement(
            'tbody',
        );


    const selection =
        getActiveSuggestionSelection();

    const edits =
        getActiveSuggestionEdits();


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


const edit =
    edits.get(
        suggestionIdentity,
    )
    ?? {
        userDesiredTitle:
            (
                typeof suggestion.aiRecommendation
                    === 'string'
                && suggestion.aiRecommendation
                    .trim()
                    .length > 0
            )
                ? suggestion.aiRecommendation.trim()
                : suggestion.fieldName,

        description:
            typeof suggestion.description
                === 'string'
                ? suggestion.description
                : '',
    };


edits.set(
    suggestionIdentity,
    edit,
);


/**
 * AI Recommendation
 */
const aiCell =
    document.createElement(
        'td',
    );


const aiRecommendation =
    document.createElement(
        'span',
    );


if (
    typeof suggestion.aiRecommendation
        === 'string'
    && suggestion.aiRecommendation
        .trim()
        .length > 0
) {

    aiRecommendation.className =
        'scrape-plan-ai-recommendation';


    aiRecommendation.textContent =
        suggestion.aiRecommendation;


    /**
     * Keep technical evidence available without
     * exposing the old columns in the main UI.
     */
    aiRecommendation.title =
        [
            `Field: ${suggestion.fieldName}`,
            `Sample: ${suggestion.sampleValue}`,
            `Type: ${suggestion.type}`,
            `Source: ${suggestion.source}`,
            `Path: ${suggestion.path}`,
        ].join(
            '\n',
        );


    aiCell.append(
        aiRecommendation,
    );


    if (
        typeof suggestion.aiConfidence
            === 'number'
    ) {

        const confidence =
            document.createElement(
                'span',
            );


        confidence.className =
            'scrape-plan-ai-confidence';


        confidence.textContent =
            `${Math.round(
                suggestion.aiConfidence * 100,
            )}% AI confidence`;


        aiCell.append(
            confidence,
        );
    }

} else {

    aiRecommendation.className =
        'scrape-plan-ai-unavailable';


    aiRecommendation.textContent =
        'AI recommendation unavailable';


    aiCell.append(
        aiRecommendation,
    );
}


/**
 * User Desired Title
 */
const titleCell =
    document.createElement(
        'td',
    );


const titleInput =
    document.createElement(
        'input',
    );


titleInput.type =
    'text';


titleInput.className =
    'scrape-plan-title-input';


titleInput.value =
    edit.userDesiredTitle;


titleInput.maxLength =
    120;


titleInput.placeholder =
    'Enter desired column title';


titleInput.addEventListener(
    'input',
    () => {

        edit.userDesiredTitle =
            titleInput.value;


        clearScrapeSubmissionStatus();

        updateScrapeButtonState();
    },
);


titleCell.append(
    titleInput,
);

/**
 * Detected Record Values
 */
const valuesCell =
    document.createElement(
        'td',
    );


valuesCell.className =
    'scrape-plan-values-cell';


const representativeValues =
    Array.isArray(
        suggestion.representativeValues,
    )
    && suggestion.representativeValues.length > 0
        ? suggestion.representativeValues
        : (
            typeof suggestion.sampleValue === 'string'
            && suggestion.sampleValue.trim().length > 0
                ? [
                    suggestion.sampleValue,
                ]
                : []
        );


const valuesList =
    document.createElement(
        'div',
    );


valuesList.className =
    'scrape-plan-values-list';


for (
    const value
    of representativeValues.slice(
        0,
        3,
    )
) {

    const valueElement =
        document.createElement(
            'div',
        );


    valueElement.className =
        'scrape-plan-detected-value';


    let visibleValue =
        String(
            value,
        );


    try {

        const parsed =
            new URL(
                visibleValue,
            );


        if (
            parsed.protocol === 'http:'
            || parsed.protocol === 'https:'
        ) {

            visibleValue =
                parsed.origin
                + parsed.pathname;
        }

    } catch {

        // Normal non-URL value.
    }


    valueElement.textContent =
        visibleValue;


    valueElement.title =
        String(
            value,
        );


    valuesList.append(
        valueElement,
    );
}


if (
    representativeValues.length === 0
) {

    const empty =
        document.createElement(
            'span',
        );


    empty.className =
        'scrape-plan-values-empty';


    empty.textContent =
        'No sample captured';


    valuesList.append(
        empty,
    );
}


valuesCell.append(
    valuesList,
);


if (
    typeof suggestion.recordCoverage
        === 'number'
) {

    const coverage =
        document.createElement(
            'div',
        );


    coverage.className =
        'scrape-plan-values-coverage';


    coverage.textContent =
        `Seen in ${
            Math.round(
                suggestion.recordCoverage
                * 100,
            )
        }% of detected records`;


    valuesCell.append(
        coverage,
    );
}

/**
 * Editable Description
 */
const descriptionCell =
    document.createElement(
        'td',
    );


const descriptionInput =
    document.createElement(
        'textarea',
    );


descriptionInput.className =
    'scrape-plan-description-input';


descriptionInput.value =
    edit.description;


descriptionInput.maxLength =
    500;


descriptionInput.placeholder =
    'Describe what this field represents';


descriptionInput.addEventListener(
    'input',
    () => {

        edit.description =
            descriptionInput.value;


        clearScrapeSubmissionStatus();
    },
);


descriptionCell.append(
    descriptionInput,
);


    row.append(
    selectionCell,
    aiCell,
    titleCell,
    valuesCell,
    descriptionCell,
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


    const semanticStatus =
    activeAnalysisResult
        ?.semanticStatus;


const semanticSummary =
    semanticStatus === 'SUCCESS'
        ? ' · AI recommendations ready'
        : semanticStatus === 'FAILED'
            ? ' · AI unavailable — deterministic fields preserved'
            : '';


scrapePlanSummaryElement.textContent =
    `${suggestions.length} useful field(s) detected`
    + ` · ${selection.size} selected`
    + semanticSummary;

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
        `Target analysis failed with HTTP ${response.status}.`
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

        initializeSuggestionEdits(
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
        
        initializeSuggestionEdits(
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

    targetAnalysisEdits.clear();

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
                ? ` ${kind}`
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


function renderSelectedTargets() {

    const targets =
        getSelectedTargets();


    selectedTargetsElement.innerHTML =
        '';


    selectedCountElement.textContent =
        String(
            targets.length,
        );


    emptySelectionElement.style.display =
        targets.length === 0
            ? ''
            : 'none';


    selectedTargetsElement.style.display =
        targets.length === 0
            ? 'none'
            : 'block';

    updateScrapeButtonState();


    for (
        const target
        of targets
    ) {

        const card =
            document.createElement(
                'div',
            );


        card.className =
            'target-card';


        const content =
            document.createElement(
                'div',
            );


        content.className =
            'target-content';


        const label =
            document.createElement(
                'strong',
            );


        label.className =
            'target-label';


        label.textContent =
            target.label;


        const url =
            document.createElement(
                'span',
            );


        url.className =
            'target-url';


        url.textContent =
            target.url;


        content.append(
            label,
            url,
        );


        const remove =
            document.createElement(
                'button',
            );


        remove.type =
            'button';


        remove.className =
            'remove-target';


        remove.textContent =
            '×';


        remove.addEventListener(
            'click',
            () => {

                selectedNodeIds.delete(
                    target.nodeId,
                );


                refresh();
            },
        );


        card.append(
            content,
            remove,
        );


        selectedTargetsElement.append(
            card,
        );
    }
}


function refresh() {

    renderTree();
    renderSelectedTargets();
}


function setDiscoveryLoading(
    loading,
) {

    discoverButton.disabled =
        loading;


    websiteInput.disabled =
        loading;


    discoverButton.textContent =
        loading
            ? 'Discovering...'
            : 'Discover';
}


async function discoverWebsite(
    url,
) {

    setDiscoveryLoading(
        true,
    );


    resetPreview();
    resetScrapePlanAnalysis();


    discoveryStatus.textContent =
        'Rendering website and discovering structure...';


    try {

        const response =
            await fetch(
                '/api/structure/discover',
                {
                    method:
                        'POST',

                    headers: {
                        'content-type':
                            'application/json',
                    },

                    body:
                        JSON.stringify({
                            url,
                        }),
                },
            );


        const result =
            await response.json();


        if (
            !response.ok
        ) {

            throw new Error(
                result.error
                ?? 'Structure discovery failed.',
            );
        }


        structureTree =
            result;


        selectedNodeIds.clear();
        collapsedNodeIds.clear();
        clearScrapeSubmissionStatus();

        indexStructureTree();


        let hostname =
            structureTree.startUrl;


        try {

            hostname =
                new URL(
                    structureTree.startUrl,
                )
                    .hostname;

        } catch {

            // Keep the returned URL as display fallback.
        }


        websiteValue.textContent =
            hostname;


        discoveryStatus.textContent =
            `Discovered ${allNodes.length} structure node(s).`;


        refresh();

    } catch (
        error
    ) {

        structureTree =
            null;


        selectedNodeIds.clear();
        collapsedNodeIds.clear();
        clearScrapeSubmissionStatus();

        indexStructureTree();


        websiteValue.textContent =
            'Discovery failed';


        discoveryStatus.textContent =
            error instanceof Error
                ? error.message
                : 'Structure discovery failed.';


        refresh();

    } finally {

        setDiscoveryLoading(
            false,
        );
    }
}


discoverForm.addEventListener(
    'submit',
    event => {

        event.preventDefault();


        try {

            const url =
                normalizeWebsiteInput(
                    websiteInput.value,
                );


            websiteInput.value =
                url;


            void discoverWebsite(
                url,
            );

        } catch (
            error
        ) {

            discoveryStatus.textContent =
                error instanceof Error
                    ? error.message
                    : 'Enter a valid website URL.';
        }
    },
);


clearButton.addEventListener(
    'click',
    () => {

        selectedNodeIds.clear();

        refresh();
    },
);

scrapeButton.addEventListener(
    'click',
    async () => {

        const targets =
            getSelectedTargets();


        if (
            targets.length === 0
        ) {

            setScrapeSubmissionStatus(
                'Select at least one page to scrape.',
                'error',
            );


            return;
        }


        let requestedFields;


        try {

            requestedFields =
                getRequestedFieldsForSubmission();

        } catch (
            error
        ) {

            setScrapeSubmissionStatus(
                error instanceof Error
                    ? error.message
                    : 'Check the detected scrape-plan fields.',
                'error',
            );


            return;
        }


        console.log(
            'SelectedTarget[]',
            targets,
        );


        console.log(
            'RequestedField[]',
            requestedFields,
        );


        setScrapeSubmissionLoading(
            true,
        );


        setScrapeSubmissionStatus(
            `Submitting ${targets.length} target(s) to the scraper...`,
        );


        try {

            const response =
                await fetch(
                    '/api/structure/scrape-selected',
                    {
                        method:
                            'POST',

                        headers: {
                            'content-type':
                                'application/json',
                        },

                        body:
                            JSON.stringify({
                                targets,
                                requestedFields,
                            }),
                    },
                );


            let result;


            try {

                result =
                    await response.json();

            } catch {

                throw new Error(
                    'Scraper returned an invalid response.',
                );
            }


            if (
                !response.ok
            ) {

                throw new Error(
                    result.error
                    ?? 'Unable to submit scrape jobs.',
                );
            }


            const submitted =
                Array.isArray(
                    result.submitted,
                )
                    ? result.submitted
                    : [];


            const failed =
                Array.isArray(
                    result.failed,
                )
                    ? result.failed
                    : [];


            console.log(
                'Scrape submission',
                result,
            );


            if (
                submitted.length > 0
                && failed.length === 0
            ) {

                const duplicateCount =
                    submitted.filter(
                        item =>
                            item.duplicate,
                    )
                        .length;


                const newJobCount =
                    submitted.length
                    - duplicateCount;


                let message =
                    `${submitted.length} target(s) accepted by the scraper.`;


                if (
                    duplicateCount > 0
                ) {

                    message +=
                        ` ${newJobCount} new, `
                        + `${duplicateCount} already queued/handled.`;
                }


                setScrapeSubmissionStatus(
                    message,
                    'success',
                );


                return;
            }


            if (
                submitted.length > 0
                && failed.length > 0
            ) {

                setScrapeSubmissionStatus(
                    `${submitted.length} target(s) accepted; `
                    + `${failed.length} target(s) failed to submit.`,
                    'warning',
                );


                console.warn(
                    'Failed scrape targets',
                    failed,
                );


                return;
            }


            if (
                failed.length > 0
            ) {

                const firstError =
                    failed[0]
                        ?.error;


                setScrapeSubmissionStatus(
                    `${failed.length} target(s) failed to submit.`
                    + (
                        firstError
                            ? ` ${firstError}`
                            : ''
                    ),
                    'error',
                );


                console.error(
                    'Failed scrape targets',
                    failed,
                );


                return;
            }


            setScrapeSubmissionStatus(
                'The scraper accepted the request but returned no jobs.',
                'warning',
            );

        } catch (
            error
        ) {

            console.error(
                'Scrape submission failed:',
                error,
            );


            setScrapeSubmissionStatus(
                error instanceof Error
                    ? error.message
                    : 'Unable to submit scrape jobs.',
                'error',
            );

        } finally {

            setScrapeSubmissionLoading(
                false,
            );
        }
    },
);


ensurePreviewUi();
ensureScrapePlanUi();
indexStructureTree();
renderScrapePlanAnalysis();
refresh();