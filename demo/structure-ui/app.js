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


const developerDiagnosticsEnabled =
    new URLSearchParams(
        window.location.search,
    )
        .get(
            'debug',
        )
    === '1';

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


/**
 * -----------------------------------------
 * Three-step user workspace + color accents
 * -----------------------------------------
 */
let activeWorkspaceTab =
    'discover';

const workspaceTabButtons =
    new Map();

const workspaceTabPanels =
    new Map();

const NODE_ACCENT_PALETTE = [
    { solid: '#2563eb', soft: 'rgba(37, 99, 235, 0.09)', border: 'rgba(37, 99, 235, 0.24)' },
    { solid: '#7c3aed', soft: 'rgba(124, 58, 237, 0.09)', border: 'rgba(124, 58, 237, 0.24)' },
    { solid: '#0891b2', soft: 'rgba(8, 145, 178, 0.09)', border: 'rgba(8, 145, 178, 0.24)' },
    { solid: '#059669', soft: 'rgba(5, 150, 105, 0.09)', border: 'rgba(5, 150, 105, 0.24)' },
    { solid: '#d97706', soft: 'rgba(217, 119, 6, 0.09)', border: 'rgba(217, 119, 6, 0.24)' },
    { solid: '#db2777', soft: 'rgba(219, 39, 119, 0.09)', border: 'rgba(219, 39, 119, 0.24)' },
];

function hashStableText(
    value,
) {
    let hash = 0;

    for (
        let index = 0;
        index < value.length;
        index += 1
    ) {
        hash =
            ((hash * 31) + value.charCodeAt(index)) >>> 0;
    }

    return hash;
}

function getNodeAccent(
    node,
) {
    const identity =
        node?.url ?? node?.id ?? '';

    return NODE_ACCENT_PALETTE[
        hashStableText(identity) % NODE_ACCENT_PALETTE.length
    ];
}

function applyPreviewAccent(
    node,
) {
    if (previewPanel === null) {
        return;
    }

    const accent =
        getNodeAccent(node);

    previewPanel.style.setProperty('--preview-accent', accent.solid);
    previewPanel.style.setProperty('--preview-accent-soft', accent.soft);
    previewPanel.style.setProperty('--preview-accent-border', accent.border);
}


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


let activeBrowserHandoff =
    null;

let browserHandoffPanel =
    null;

let browserHandoffState =
    null;

let browserHandoffMessage =
    null;

let browserHandoffResumeButton =
    null;

let browserHandoffCancelButton =
    null;

let browserHandoffInFlight =
    false;

let pendingBrowserCheckUrl =
    null;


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
                --preview-accent: #2563eb;
                --preview-accent-soft: rgba(37, 99, 235, 0.09);
                --preview-accent-border: rgba(37, 99, 235, 0.24);

                position: sticky;
                top: 18px;

                width: 100%;
                min-width: 0;

                display: flex;
                flex-direction: column;

                overflow: hidden;

                border: 1px solid var(--preview-accent-border);
                border-radius: 16px;

                background: #ffffff;

                box-shadow:
                    0 14px 36px
                    rgba(15, 23, 42, 0.08);
            }

            .structure-preview-header {
                padding: 14px 16px 12px;
                border-top: 3px solid var(--preview-accent);
                border-bottom: 1px solid #edf1f5;
                background:
                    linear-gradient(
                        180deg,
                        var(--preview-accent-soft) 0%,
                        #ffffff 78%
                    );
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
                        var(--preview-accent-soft) 0%,
                        #f4f7fb 100%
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

            .node-row {
                border-left: 3px solid transparent;
                transition: background 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
            }

            .node-row.structure-preview-active {
                border-left-color: var(--node-accent);
                border-radius: 8px;
                background: var(--node-accent-soft);
                box-shadow: inset 0 0 0 1px var(--node-accent-border);
            }

            .node-color-dot {
                width: 8px;
                height: 8px;
                flex: 0 0 8px;
                border-radius: 999px;
                box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.9);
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

    applyPreviewAccent(
        node,
    );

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

    applyPreviewAccent(
        node,
    );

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

    const nodeAccent =
        getNodeAccent(node);

    row.style.setProperty('--node-accent', nodeAccent.solid);
    row.style.setProperty('--node-accent-soft', nodeAccent.soft);
    row.style.setProperty('--node-accent-border', nodeAccent.border);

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


    const colorDot =
        document.createElement(
            'span',
        );

    colorDot.className =
        'node-color-dot';

    colorDot.style.background =
        nodeAccent.solid;

    titleRow.append(
        colorDot,
    );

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
                    typeof suggestion.description === 'string'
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

            .scrape-plan-ready-state strong { display: block; margin-bottom: 6px; font-size: 14px; color: #17233c; }
            .scrape-plan-ready-state p { max-width: 620px; margin: 0 auto 14px; }
            .scrape-plan-analyze-button {
                border: 0;
                border-radius: 9px;
                padding: 9px 14px;
                background: #245fd6;
                color: #ffffff;
                font: inherit;
                font-weight: 700;
                cursor: pointer;
                box-shadow: 0 7px 18px rgba(36, 95, 214, 0.2);
            }
            .scrape-plan-analyze-button:hover { transform: translateY(-1px); }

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


.scrape-plan-table { min-width: 1300px; }
.scrape-plan-ai-column { width: 20%; }
.scrape-plan-title-column { width: 20%; }
.scrape-plan-values-column { width: 27%; }
.scrape-plan-description-column { width: 29%; }
.scrape-plan-values-cell { vertical-align: top; }
.scrape-plan-values-list { display: flex; flex-direction: column; gap: 5px; }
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
.scrape-plan-values-coverage { margin-top: 6px; font-size: 10px; color: #8491a4; }
.scrape-plan-values-empty { font-size: 11px; color: #94a3b8; font-style: italic; }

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

    .scrape-plan-table {
        min-width: 1300px;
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


    if (
        activeAnalysisResult === null
    ) {
        scrapePlanBodyElement.className =
            'scrape-plan-analysis-state scrape-plan-ready-state';
        scrapePlanBodyElement.innerHTML = '';

        const readyTitle = document.createElement('strong');
        readyTitle.textContent = 'Page selected — ready to analyze';

        const readyText = document.createElement('p');
        readyText.textContent =
            'Previewing a page does not call semantic AI. Run analysis only when you want field recommendations.';

        const analyzeButton = document.createElement('button');
        analyzeButton.type = 'button';
        analyzeButton.className = 'scrape-plan-analyze-button';
        analyzeButton.textContent = 'Analyze Scrapable Data';
        analyzeButton.addEventListener('click', () => {
            if (activeAnalysisNode !== null) {
                void analyzeNode(activeAnalysisNode);
            }
        });

        scrapePlanBodyElement.append(readyTitle, readyText, analyzeButton);
        scrapePlanSummaryElement.textContent = 'Ready · no AI call made yet';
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
const valuesCell = document.createElement('td');
valuesCell.className = 'scrape-plan-values-cell';

const representativeValues =
    Array.isArray(suggestion.representativeValues)
    && suggestion.representativeValues.length > 0
        ? suggestion.representativeValues
        : (
            typeof suggestion.sampleValue === 'string'
            && suggestion.sampleValue.trim().length > 0
                ? [suggestion.sampleValue]
                : []
        );

const valuesList = document.createElement('div');
valuesList.className = 'scrape-plan-values-list';

for (const value of representativeValues.slice(0, 3)) {
    const valueElement = document.createElement('div');
    valueElement.className = 'scrape-plan-detected-value';

    let visibleValue = String(value);

    try {
        const parsed = new URL(visibleValue);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            visibleValue = parsed.origin + parsed.pathname;
        }
    } catch {
        // Normal non-URL value.
    }

    valueElement.textContent = visibleValue;
    valueElement.title = String(value);
    valuesList.append(valueElement);
}

if (representativeValues.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'scrape-plan-values-empty';
    empty.textContent = 'No sample captured';
    valuesList.append(empty);
}

valuesCell.append(valuesList);

if (typeof suggestion.recordCoverage === 'number') {
    const coverage = document.createElement('div');
    coverage.className = 'scrape-plan-values-coverage';
    coverage.textContent =
        `Seen in ${Math.round(suggestion.recordCoverage * 100)}% of detected records`;
    valuesCell.append(coverage);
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
        : semanticStatus === 'PARTIAL'
            ? ' · AI partially available — deterministic fallback preserved'
            : semanticStatus === 'FAILED'
                ? ' · AI unavailable — deterministic fields preserved'
                : '';


scrapePlanSummaryElement.textContent =
    `${suggestions.length} useful field(s) detected`
    + ` · ${selection.size} selected`
    + semanticSummary;

    updateScrapeButtonState();
}


function getActiveAnalysisBrowserSessionId() {

    const sessionId =
        activeBrowserHandoff
            ?.sessionId;


    const decision =
        activeBrowserHandoff
            ?.evaluation
            ?.decision;


    return (
        decision === 'ALLOW'
        && typeof sessionId === 'string'
        && sessionId.length > 0
    )
        ? sessionId
        : undefined;
}


function getTargetAnalysisCacheKey(
    url,
) {

    return (
        `${getActiveAnalysisBrowserSessionId() ?? 'NO_SESSION'}::${url}`
    );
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
            getTargetAnalysisCacheKey(
                node.url,
            ),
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

                            ...(
                                getActiveAnalysisBrowserSessionId() === undefined
                                    ? {}
                                    : {
                                        sessionId:
                                            getActiveAnalysisBrowserSessionId(),
                                    }
                            ),

                            ...(developerDiagnosticsEnabled
                                ? {
                                    debug:
                                        true,
                                }
                                : {}),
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
            getTargetAnalysisCacheKey(
                node.url,
            ),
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


function primeAnalysisNode(
    node,
) {
    targetAnalysisRequestSequence += 1;
    activeAnalysisNode = node;
    targetAnalysisError = '';
    targetAnalysisInFlight = false;

    const cachedResult = targetAnalysisCache.get(node.url);

    if (cachedResult !== undefined) {
        activeAnalysisResult = cachedResult;
        initializeSuggestionSelection(node, cachedResult);
        initializeSuggestionEdits(node, cachedResult);
    } else {
        activeAnalysisResult = null;
    }

    renderScrapePlanAnalysis();
}

function createWorkspaceTabButton(
    key,
    number,
    title,
    subtitle,
) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'agentic-workspace-tab';
    button.dataset.workspaceTab = key;
    button.innerHTML = `
        <span class="agentic-workspace-tab-number">${number}</span>
        <span class="agentic-workspace-tab-copy">
            <strong>${title}</strong>
            <small>${subtitle}</small>
        </span>
        <span class="agentic-workspace-tab-badge" data-workspace-badge="${key}">—</span>
    `;
    button.addEventListener('click', () => showWorkspaceTab(key));
    workspaceTabButtons.set(key, button);
    return button;
}

function showWorkspaceTab(
    key,
) {
    if (!workspaceTabPanels.has(key)) {
        return;
    }

    activeWorkspaceTab = key;

    for (const [tabKey, panel] of workspaceTabPanels) {
        panel.hidden = tabKey !== key;
    }

    for (const [tabKey, button] of workspaceTabButtons) {
        const active = tabKey === key;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
    }

    syncWorkspaceStatus();
}

function syncWorkspaceStatus() {
    const shell = document.getElementById('agenticStructureWorkspace');
    if (shell === null) {
        return;
    }

    const discoverBadge = shell.querySelector('[data-workspace-badge="discover"]');
    if (discoverBadge !== null) {
        discoverBadge.textContent = String(allNodes.length);
    }

    const planBadge = shell.querySelector('[data-workspace-badge="plan"]');
    if (planBadge !== null) {
        planBadge.textContent = String(selectedNodeIds.size);
    }

    const dataBadge = shell.querySelector('[data-workspace-badge="data"]');
    if (dataBadge !== null) {
        const suggestionCount =
            Array.isArray(activeAnalysisResult?.suggestions)
                ? activeAnalysisResult.suggestions.length
                : 0;

        dataBadge.textContent =
            targetAnalysisInFlight
                ? '…'
                : suggestionCount > 0
                    ? String(suggestionCount)
                    : activeAnalysisNode !== null
                        ? 'Ready'
                        : '—';
    }
}

function ensureWorkspaceUi() {
    if (document.getElementById('agenticStructureWorkspace') !== null) {
        syncWorkspaceStatus();
        return;
    }

    ensurePreviewUi();
    ensureScrapePlanUi();

    const discoveryShell = document.getElementById('structureDiscoveryPreviewShell');
    const scrapePlanCard = findScrapePlanCard();
    const dataPreview = document.getElementById('scrapePlanLivePreview');

    if (discoveryShell === null || scrapePlanCard === null || dataPreview === null) {
        return;
    }

    const host = scrapePlanCard.parentElement;
    if (host === null) {
        return;
    }

    if (document.getElementById('agentic-workspace-styles') === null) {
        const style = document.createElement('style');
        style.id = 'agentic-workspace-styles';
        style.textContent = `
            .agentic-workspace-shell {
                width: min(1500px, calc(100vw - 28px));
                position: relative;
                left: 50%;
                transform: translateX(-50%);
                display: grid;
                grid-template-columns: 220px minmax(0, 1fr);
                gap: 18px;
                align-items: start;
                margin: 18px 0 28px;
            }

            .agentic-workspace-nav {
                position: sticky;
                top: 18px;
                display: flex;
                flex-direction: column;
                gap: 8px;
                padding: 12px;
                border: 1px solid rgba(148, 163, 184, 0.16);
                border-radius: 18px;
                background: linear-gradient(180deg, #0c1a31 0%, #112543 100%);
                box-shadow: 0 18px 45px rgba(15, 23, 42, 0.14);
            }

            .agentic-workspace-nav-header { padding: 8px 10px 12px; color: #ffffff; }
            .agentic-workspace-nav-header strong { display: block; font-size: 13px; }
            .agentic-workspace-nav-header small { display: block; margin-top: 3px; color: #91a4c2; font-size: 10px; line-height: 1.4; }

            .agentic-workspace-tab {
                width: 100%;
                display: grid;
                grid-template-columns: 30px minmax(0, 1fr) auto;
                align-items: center;
                gap: 9px;
                padding: 10px;
                border: 1px solid transparent;
                border-radius: 11px;
                background: transparent;
                color: #dbe7f8;
                text-align: left;
                cursor: pointer;
                transition: 160ms ease;
            }

            .agentic-workspace-tab:hover { background: rgba(255, 255, 255, 0.06); }
            .agentic-workspace-tab.active {
                border-color: rgba(96, 165, 250, 0.26);
                background: linear-gradient(135deg, rgba(37, 99, 235, 0.34), rgba(124, 58, 237, 0.18));
                box-shadow: inset 3px 0 0 #60a5fa;
            }

            .agentic-workspace-tab-number {
                width: 28px;
                height: 28px;
                display: inline-grid;
                place-items: center;
                border-radius: 9px;
                background: rgba(255, 255, 255, 0.08);
                color: #bfdbfe;
                font-size: 11px;
                font-weight: 800;
            }

            .agentic-workspace-tab-copy strong, .agentic-workspace-tab-copy small { display: block; }
            .agentic-workspace-tab-copy strong { color: #ffffff; font-size: 11px; line-height: 1.25; }
            .agentic-workspace-tab-copy small { margin-top: 2px; color: #91a4c2; font-size: 9px; line-height: 1.25; }
            .agentic-workspace-tab-badge { min-width: 24px; padding: 3px 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.09); color: #bfdbfe; text-align: center; font-size: 9px; font-weight: 800; }
            .agentic-workspace-content { min-width: 0; }
            .agentic-workspace-panel[hidden] { display: none !important; }
            .agentic-workspace-panel { animation: agenticWorkspaceIn 180ms ease; }

            @keyframes agenticWorkspaceIn {
                from { opacity: 0; transform: translateY(5px); }
                to { opacity: 1; transform: translateY(0); }
            }

            .agentic-workspace-shell .structure-discovery-preview-shell {
                width: 100%;
                left: auto;
                transform: none;
                grid-template-columns: minmax(0, 1fr) minmax(360px, 430px);
                gap: 16px;
            }

            .agentic-workspace-shell .scrape-plan-live-preview {
                margin: 0;
                border-radius: 16px;
                box-shadow: 0 14px 36px rgba(15, 23, 42, 0.07);
            }

            @media (max-width: 1050px) {
                .agentic-workspace-shell { width: 100%; left: auto; transform: none; grid-template-columns: 1fr; }
                .agentic-workspace-nav { position: relative; top: auto; display: grid; grid-template-columns: repeat(3, 1fr); }
                .agentic-workspace-nav-header { display: none; }
                .agentic-workspace-shell .structure-discovery-preview-shell { grid-template-columns: 1fr; }
            }

            @media (max-width: 680px) {
                .agentic-workspace-nav { grid-template-columns: 1fr; }
            }
        `;
        document.head.append(style);
    }

    const shell = document.createElement('section');
    shell.id = 'agenticStructureWorkspace';
    shell.className = 'agentic-workspace-shell';

    const nav = document.createElement('aside');
    nav.className = 'agentic-workspace-nav';

    const navHeader = document.createElement('div');
    navHeader.className = 'agentic-workspace-nav-header';
    navHeader.innerHTML = `<strong>Scraping Workspace</strong><small>Discover → plan → review data</small>`;

    nav.append(
        navHeader,
        createWorkspaceTabButton('discover', '01', 'Discovered Structure', 'Page preview included'),
        createWorkspaceTabButton('plan', '02', 'Scrape Plan', 'Targets and scrape actions'),
        createWorkspaceTabButton('data', '03', 'Scrapable Data Preview', 'Fields, values and descriptions'),
    );

    const content = document.createElement('main');
    content.className = 'agentic-workspace-content';

    const discoverPanel = document.createElement('section');
    const planPanel = document.createElement('section');
    const dataPanel = document.createElement('section');
    discoverPanel.className = planPanel.className = dataPanel.className = 'agentic-workspace-panel';

    workspaceTabPanels.set('discover', discoverPanel);
    workspaceTabPanels.set('plan', planPanel);
    workspaceTabPanels.set('data', dataPanel);

    host.insertBefore(shell, scrapePlanCard);
    dataPanel.append(dataPreview);
    planPanel.append(scrapePlanCard);
    discoverPanel.append(discoveryShell);
    content.append(discoverPanel, planPanel, dataPanel);
    shell.append(nav, content);

    showWorkspaceTab(activeWorkspaceTab);
}


function activateStructureNode(
    node,
) {
    /**
     * A simple click only selects and previews the page.
     * AI analysis is explicit in the Scrapable Data tab.
     */
    primeAnalysisNode(node);
    void previewNode(node);
    syncWorkspaceStatus();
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

    if (document.getElementById('agenticStructureWorkspace') !== null) {
        showWorkspaceTab('discover');
    }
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

    syncWorkspaceStatus();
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


function ensureBrowserHandoffUi() {

    if (
        browserHandoffPanel
        !== null
    ) {

        return;
    }


    if (
        document.getElementById(
            'browserHandoffStyles',
        ) === null
    ) {

        const style =
            document.createElement(
                'style',
            );


        style.id =
            'browserHandoffStyles';


        style.textContent = `
            .browser-handoff-panel {
                margin: 14px 0;
                padding: 14px;
                border: 1px solid #f4c66a;
                border-radius: 12px;
                background: linear-gradient(180deg, #fffaf0 0%, #fffdf8 100%);
                box-shadow: 0 8px 24px rgba(120, 78, 0, 0.08);
            }

            .browser-handoff-panel[hidden] {
                display: none !important;
            }

            .browser-handoff-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
            }

            .browser-handoff-header strong {
                color: #7a4d00;
                font-size: 13px;
            }

            .browser-handoff-state {
                padding: 4px 8px;
                border-radius: 999px;
                background: #fff0c8;
                color: #8a5b00;
                font-size: 9px;
                font-weight: 800;
                letter-spacing: 0.04em;
            }

            .browser-handoff-message {
                margin: 8px 0 12px;
                color: #6d5b3b;
                font-size: 11px;
                line-height: 1.5;
            }

            .browser-handoff-actions {
                display: flex;
                gap: 8px;
                flex-wrap: wrap;
            }

            .browser-handoff-actions button {
                min-height: 34px;
                padding: 7px 11px;
                border-radius: 8px;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
            }

            .browser-handoff-resume {
                border: 1px solid #2563eb;
                background: #2563eb;
                color: #ffffff;
            }

            .browser-handoff-cancel {
                border: 1px solid #d6dde8;
                background: #ffffff;
                color: #516078;
            }

            .browser-handoff-actions button:disabled {
                cursor: default;
                opacity: 0.6;
            }
        `;


        document.head.append(
            style,
        );
    }


    browserHandoffPanel =
        document.createElement(
            'div',
        );


    browserHandoffPanel.id =
        'browserHandoffPanel';

    browserHandoffPanel.className =
        'browser-handoff-panel';

    browserHandoffPanel.hidden =
        true;


    browserHandoffPanel.innerHTML = `
        <div class="browser-handoff-header">
            <strong>
                Human browser action required
            </strong>

            <span
                id="browserHandoffState"
                class="browser-handoff-state"
            >
                WAITING
            </span>
        </div>

        <div
            id="browserHandoffMessage"
            class="browser-handoff-message"
        >
            Complete the required action in the opened browser.
        </div>

        <div class="browser-handoff-actions">
            <button
                id="browserHandoffResumeButton"
                type="button"
                class="browser-handoff-resume"
            >
                I've Completed Verification
            </button>

            <button
                id="browserHandoffCancelButton"
                type="button"
                class="browser-handoff-cancel"
            >
                Cancel
            </button>
        </div>
    `;


    /**
 * Mount the browser-action panel beside the visible
 * Structure Tree instead of beside the original form.
 *
 * The production dashboard can move/reorganize the form,
 * while treeElement always represents the visible
 * Discovered Structure workspace.
 */
const browserHandoffHost =
    treeElement.parentElement;


if (
    browserHandoffHost !== null
) {

    browserHandoffHost.insertBefore(
        browserHandoffPanel,
        treeElement,
    );

} else {

    /**
     * Defensive fallback for the basic demo layout.
     */
    discoverForm.insertAdjacentElement(
        'afterend',
        browserHandoffPanel,
    );
}


    browserHandoffState =
        document.getElementById(
            'browserHandoffState',
        );

    browserHandoffMessage =
        document.getElementById(
            'browserHandoffMessage',
        );

    browserHandoffResumeButton =
        document.getElementById(
            'browserHandoffResumeButton',
        );

    browserHandoffCancelButton =
        document.getElementById(
            'browserHandoffCancelButton',
        );


    browserHandoffResumeButton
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
        );


    browserHandoffCancelButton
        .addEventListener(
            'click',
            () => {

                void closeBrowserHandoff();
            },
        );
}


function setBrowserHandoffBusy(
    busy,
) {

    browserHandoffInFlight =
        busy;


    if (
        browserHandoffResumeButton
        !== null
    ) {

        browserHandoffResumeButton.disabled =
            busy;
    }


    if (
        browserHandoffCancelButton
        !== null
    ) {

        browserHandoffCancelButton.disabled =
            busy;
    }
}


function showBrowserHandoff(
    result,
) {

    ensureBrowserHandoffUi();


    activeBrowserHandoff = {
        sessionId:
            result.sessionId,

        pageState:
            result.pageState,

        evaluation:
            result.evaluation,
    };


    browserHandoffPanel.hidden =
        false;


    browserHandoffState.textContent =
        result.pageState
        ?? 'USER ACTION';


    browserHandoffMessage.textContent =
        result.evaluation?.message
        ?? 'Complete the required action manually in the opened browser, then continue.';


    browserHandoffResumeButton.hidden =
        false;

    browserHandoffResumeButton.textContent =
        'I\'ve Completed Verification';

    browserHandoffCancelButton.textContent =
        'Cancel';
}


async function closeBrowserHandoff() {

    const current =
        activeBrowserHandoff;


    activeBrowserHandoff =
        null;

    pendingBrowserCheckUrl =
        null;


    if (
        browserHandoffPanel
        !== null
    ) {

        browserHandoffPanel.hidden =
            true;
    }


    if (
        current?.sessionId
    ) {

        try {

            await fetch(
                `/api/browser-session/${encodeURIComponent(current.sessionId)}`,
                {
                    method:
                        'DELETE',
                },
            );

        } catch {

            // Best-effort cleanup only.
        }
    }
}


function showBrowserCheckRequired(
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
) {

    ensureBrowserHandoffUi();

    pendingBrowserCheckUrl =
        null;

    setBrowserHandoffBusy(
        true,
    );


    browserHandoffPanel.hidden =
        false;

    browserHandoffState.textContent =
        'OPENING';

    browserHandoffMessage.textContent =
        'Opening a user-visible browser. Complete only the action requested by the website.';


    try {

        const response =
            await fetch(
                '/api/browser-session/start',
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
                ?? 'Unable to start interactive browser session.',
            );
        }


        if (
            typeof result.sessionId
                !== 'string'
        ) {

            throw new Error(
                'Interactive browser did not return a session id.',
            );
        }


        if (
            result.evaluation?.decision
                === 'USER_ACTION_REQUIRED'
        ) {

            showBrowserHandoff(
                result,
            );


            discoveryStatus.textContent =
                'Complete the required action in the opened browser, then click “I\'ve Completed Verification”.';


            return;
        }


        if (
            result.evaluation?.decision
                === 'ALLOW'
        ) {

            showBrowserHandoff(
                result,
            );


            browserHandoffState.textContent =
                'READY';

            browserHandoffMessage.textContent =
                'The interactive browser already reached usable content. The verified session is preserved.';

            browserHandoffResumeButton.hidden =
                true;

            browserHandoffCancelButton.textContent =
                'Close Browser';


            discoveryStatus.textContent =
                'Interactive browser reached usable content. Continuing structure discovery in the same user-opened session...';


            await discoverWebsite(
                url,
                result.sessionId,
            );


            return;
        }


        await closeBrowserHandoff();


        throw new Error(
            result.evaluation?.message
            ?? 'The interactive browser cannot safely continue this page.',
        );

    } catch (
        error
    ) {

        activeBrowserHandoff =
            null;

        browserHandoffState.textContent =
            'FAILED';

        browserHandoffMessage.textContent =
            error instanceof Error
                ? error.message
                : 'Unable to start interactive browser session.';


        throw error;

    } finally {

        setBrowserHandoffBusy(
            false,
        );
    }
}


async function resumeBrowserHandoff() {

    if (
        activeBrowserHandoff === null
        || browserHandoffInFlight
    ) {

        return;
    }


    setBrowserHandoffBusy(
        true,
    );


    browserHandoffState.textContent =
        'CHECKING';

    browserHandoffMessage.textContent =
        'Checking the exact browser page without refreshing or navigating it...';


    try {

        const response =
            await fetch(
                `/api/browser-session/${encodeURIComponent(activeBrowserHandoff.sessionId)}/resume`,
                {
                    method:
                        'POST',
                },
            );


        const result =
            await response.json();


        if (
            !response.ok
        ) {

            throw new Error(
                result.error
                ?? 'Unable to resume browser session.',
            );
        }


        if (
            result.evaluation?.decision
                === 'USER_ACTION_REQUIRED'
        ) {

            showBrowserHandoff(
                result,
            );


            discoveryStatus.textContent =
                'The website still requires manual action in the opened browser.';


            return;
        }


        if (
            result.evaluation?.decision
                === 'ALLOW'
        ) {

            activeBrowserHandoff = {
                sessionId:
                    result.sessionId,

                pageState:
                    result.pageState,

                evaluation:
                    result.evaluation,
            };


            browserHandoffState.textContent =
                'VERIFIED';

            browserHandoffMessage.textContent =
                'Verification is complete. Agentic Loop kept the exact same browser page, context, cookies and session alive.';

            browserHandoffResumeButton.hidden =
                true;

            browserHandoffCancelButton.textContent =
                'Close Browser';


            discoveryStatus.textContent =
                'Verification complete. Continuing structure discovery in the same browser session...';


            await discoverWebsite(
                normalizeWebsiteInput(
                    websiteInput.value,
                ),
                result.sessionId,
            );


            return;
        }


        throw new Error(
            result.evaluation?.message
            ?? 'The page did not become usable after manual action.',
        );

    } catch (
        error
    ) {

        browserHandoffState.textContent =
            'ERROR';

        browserHandoffMessage.textContent =
            error instanceof Error
                ? error.message
                : 'Unable to resume browser session.';


        discoveryStatus.textContent =
            browserHandoffMessage.textContent;

    } finally {

        setBrowserHandoffBusy(
            false,
        );
    }
}


async function discoverWebsite(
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

                            ...(
                                browserSessionId === null
                                    ? {}
                                    : {
                                        sessionId:
                                            browserSessionId,
                                    }
                            ),
                        }),
                },
            );


        const result =
            await response.json();


        if (
            !response.ok
        ) {

            if (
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
            ) {

                structureTree =
                    null;

                selectedNodeIds.clear();
                collapsedNodeIds.clear();
                clearScrapeSubmissionStatus();

                indexStructureTree();


                websiteValue.textContent =
                    'Verification required';


                discoveryStatus.textContent =
                    'Opening an interactive browser for the required manual action...';


                refresh();


                await startBrowserHandoff(
                    url,
                );


                return;
            }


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
ensureWorkspaceUi();
indexStructureTree();
renderScrapePlanAnalysis();
refresh();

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

    const exactUiStyle = document.createElement('style');
    exactUiStyle.id = 'exact-reference-ui-v2';
    exactUiStyle.textContent = "\n/* ==========================================================\n   AGENTIC LOOP \u2014 STRUCTURE DISCOVERY PRODUCTION DASHBOARD\n   Visual target: supplied Structure Discovery concept.\n   This file intentionally overrides the original demo CSS.\n   ========================================================== */\n\n:root {\n    --ui-bg: #f7f9fc;\n    --ui-card: #ffffff;\n    --ui-text: #101c33;\n    --ui-muted: #6f7f98;\n    --ui-border: #dde5f0;\n    --ui-border-soft: #edf1f6;\n    --ui-blue: #2563eb;\n    --ui-blue-2: #3b82f6;\n    --ui-navy: #061a34;\n    --ui-navy-2: #092446;\n    --ui-green: #16a34a;\n    --ui-purple: #8b3fd1;\n    --ui-orange: #f59e0b;\n    --ui-red: #ef4444;\n    --ui-shadow: 0 10px 30px rgba(15, 23, 42, 0.055);\n    --ui-radius: 12px;\n}\n\nhtml,\nbody {\n    min-width: 1180px;\n    min-height: 100%;\n    background: var(--ui-bg) !important;\n}\n\nbody {\n    margin: 0 !important;\n    overflow-x: auto;\n    color: var(--ui-text);\n}\n\nbutton,\ninput,\ntextarea {\n    font: inherit;\n}\n\n/* Original layout becomes a neutral host. */\n.page {\n    width: 100% !important;\n    max-width: none !important;\n    margin: 0 !important;\n    padding: 0 !important;\n}\n\n.page-header {\n    display: none !important;\n}\n\nbody.exact-dashboard-ready > .page {\n    display: none !important;\n}\n\n/* ==========================================================\n   APP SHELL\n   ========================================================== */\n\n.exact-app {\n    min-height: 100vh;\n    display: grid;\n    grid-template-columns: 82px minmax(0, 1fr);\n    background:\n        radial-gradient(circle at 78% -20%, rgba(59, 130, 246, 0.06), transparent 34%),\n        var(--ui-bg);\n}\n\n.exact-sidebar {\n    position: fixed;\n    z-index: 50;\n    inset: 0 auto 0 0;\n    width: 82px;\n    display: flex;\n    flex-direction: column;\n    align-items: stretch;\n    background:\n        linear-gradient(180deg, #061a34 0%, #05172d 68%, #071b35 100%);\n    border-right: 1px solid rgba(255, 255, 255, 0.055);\n    box-shadow: 6px 0 26px rgba(8, 24, 47, 0.08);\n}\n\n.exact-brand {\n    height: 78px;\n    display: grid;\n    place-items: center;\n}\n\n.exact-brand-mark {\n    width: 32px;\n    height: 32px;\n    display: grid;\n    place-items: center;\n    border-radius: 10px;\n    color: #fff;\n    font-size: 15px;\n    font-weight: 900;\n    background:\n        linear-gradient(145deg, #4c8dff 0%, #1e5fea 55%, #7439d5 100%);\n    border: 1px solid rgba(255,255,255,.18);\n    box-shadow:\n        inset 0 0 0 5px rgba(255,255,255,.05),\n        0 8px 18px rgba(37, 99, 235, .26);\n}\n\n.exact-nav {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 4px 8px 12px;\n}\n\n.exact-nav-spacer {\n    flex: 1;\n}\n\n.exact-nav-button {\n    width: 66px;\n    min-height: 58px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 5px;\n    padding: 7px 4px;\n    border: 0;\n    border-radius: 9px;\n    cursor: pointer;\n    background: transparent;\n    color: #d9e6f7;\n    transition: 140ms ease;\n}\n\n.exact-nav-button:hover {\n    background: rgba(255,255,255,.065);\n}\n\n.exact-nav-button.active {\n    color: #fff;\n    background:\n        linear-gradient(145deg, rgba(45, 96, 220, .92), rgba(50, 79, 174, .84));\n    box-shadow:\n        inset 0 0 0 1px rgba(115, 160, 255, .28),\n        0 6px 15px rgba(24, 74, 182, .22);\n}\n\n.exact-nav-icon {\n    width: 24px;\n    height: 24px;\n    display: grid;\n    place-items: center;\n    font-size: 17px;\n    line-height: 1;\n}\n\n.exact-nav-label {\n    max-width: 60px;\n    font-size: 9px;\n    line-height: 1.15;\n    text-align: center;\n    white-space: nowrap;\n}\n\n/* ==========================================================\n   MAIN\n   ========================================================== */\n\n.exact-main {\n    grid-column: 2;\n    min-width: 0;\n    padding: 0 14px 12px;\n}\n\n.exact-topbar {\n    min-height: 76px;\n    display: grid;\n    grid-template-columns: 250px minmax(380px, 1fr) auto auto auto;\n    align-items: center;\n    gap: 14px;\n    padding: 10px 4px 10px 0;\n}\n\n.exact-title-block h1 {\n    margin: 0;\n    font-size: 15px;\n    font-weight: 780;\n    letter-spacing: -.015em;\n    color: #10203a;\n}\n\n.exact-title-block p {\n    margin: 4px 0 0;\n    font-size: 10px;\n    color: #7d8ca2;\n}\n\n.exact-target-bar {\n    height: 40px;\n    min-width: 0;\n    display: grid;\n    grid-template-columns: auto minmax(0, 1fr) auto;\n    align-items: center;\n    gap: 8px;\n    padding: 0 9px 0 12px;\n    border: 1px solid #dce4ef;\n    border-radius: 8px;\n    background: #fff;\n    box-shadow: 0 2px 6px rgba(15, 23, 42, .025);\n}\n\n.exact-target-label {\n    font-size: 10px;\n    font-weight: 800;\n    white-space: nowrap;\n    color: #263754;\n}\n\n.exact-target-input {\n    min-width: 0;\n    width: 100%;\n    border: 0;\n    outline: 0;\n    background: transparent;\n    color: #1760d5;\n    font-size: 10px;\n}\n\n.exact-target-go {\n    width: 24px;\n    height: 24px;\n    display: grid;\n    place-items: center;\n    padding: 0;\n    border: 0;\n    border-radius: 6px;\n    cursor: pointer;\n    background: transparent;\n    color: #1760d5;\n    font-size: 15px;\n}\n\n.exact-stat {\n    min-width: 116px;\n    height: 42px;\n    display: grid;\n    grid-template-columns: 28px auto;\n    grid-template-rows: 1fr 1fr;\n    align-items: center;\n    column-gap: 8px;\n    padding: 3px 12px;\n    border-left: 1px solid #e4e9f1;\n}\n\n.exact-stat-icon {\n    grid-row: 1 / 3;\n    width: 24px;\n    height: 24px;\n    display: grid;\n    place-items: center;\n    border-radius: 8px;\n    font-size: 11px;\n    font-weight: 900;\n}\n\n.exact-stat.green .exact-stat-icon {\n    color: #13934a;\n    background: #eaf9ef;\n}\n\n.exact-stat.purple .exact-stat-icon {\n    color: #8845cf;\n    background: #f5ecfc;\n}\n\n.exact-stat-label {\n    align-self: end;\n    font-size: 8px;\n    white-space: nowrap;\n    color: #74839a;\n}\n\n.exact-stat-value {\n    align-self: start;\n    margin-top: -1px;\n    font-size: 11px;\n    font-weight: 800;\n    color: #10223d;\n}\n\n.exact-reanalyze {\n    height: 38px;\n    min-width: 150px;\n    padding: 0 16px;\n    border: 0;\n    border-radius: 7px;\n    cursor: pointer;\n    background: linear-gradient(135deg, #3478ee, #1e5fd8);\n    box-shadow: 0 7px 16px rgba(37, 99, 235, .16);\n    color: #fff;\n    font-size: 9px;\n    font-weight: 750;\n}\n\n.exact-reanalyze:disabled {\n    cursor: default;\n    opacity: .55;\n}\n\n/* ==========================================================\n   WORKBENCH\n   ========================================================== */\n\n.exact-workbench {\n    display: grid;\n    grid-template-columns:\n        minmax(665px, 1.12fr)\n        minmax(580px, .96fr);\n    gap: 14px;\n    align-items: stretch;\n}\n\n.exact-left-workbench,\n.exact-data-host {\n    min-width: 0;\n}\n\n/* Existing discovery+preview shell becomes the two left columns. */\n.exact-left-workbench .structure-discovery-preview-shell {\n    width: 100% !important;\n    height: 838px;\n    position: static !important;\n    left: auto !important;\n    transform: none !important;\n    display: grid !important;\n    grid-template-columns:\n        minmax(305px, .78fr)\n        minmax(390px, 1.04fr) !important;\n    gap: 14px !important;\n    align-items: stretch !important;\n}\n\n.exact-left-workbench .structure-discovery-preview-shell > * {\n    min-width: 0 !important;\n}\n\n/* ==========================================================\n   CARDS\n   ========================================================== */\n\n.exact-left-workbench .structure-section,\n.exact-left-workbench .structure-preview-panel,\n.exact-data-host .scrape-plan-live-preview {\n    margin: 0 !important;\n    height: 838px;\n    border: 1px solid #dde5ef !important;\n    border-radius: 11px !important;\n    background: #fff !important;\n    box-shadow: var(--ui-shadow) !important;\n    overflow: hidden !important;\n}\n\n.exact-left-workbench .structure-section {\n    display: flex;\n    flex-direction: column;\n}\n\n.exact-left-workbench .structure-section > .section-header {\n    min-height: 54px;\n    padding: 12px 13px !important;\n    border-bottom: 1px solid #edf1f6 !important;\n}\n\n.exact-left-workbench .structure-section .section-header h2 {\n    font-size: 13px !important;\n    font-weight: 780 !important;\n    color: #132039 !important;\n}\n\n.exact-left-workbench .structure-section .section-header p {\n    display: none !important;\n}\n\n.exact-left-workbench .node-count {\n    min-width: 0 !important;\n    padding: 4px 7px !important;\n    border-radius: 6px !important;\n    font-size: 9px !important;\n    background: #f3f6fa !important;\n}\n\n.exact-left-workbench .discover-form {\n    display: none !important;\n}\n\n.exact-left-workbench .discovery-status {\n    order: 5;\n    min-height: 40px;\n    margin-top: auto;\n    padding: 12px 13px !important;\n    border-top: 1px solid #edf1f6;\n    background: #fbfcfe;\n    font-size: 9px !important;\n    color: #77869b !important;\n}\n\n.exact-structure-legend {\n    display: flex;\n    align-items: center;\n    gap: 12px;\n    padding: 0 13px 10px;\n    border-bottom: 1px solid #f1f4f8;\n    font-size: 8px;\n    color: #687991;\n}\n\n.exact-legend-item {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n    white-space: nowrap;\n}\n\n.exact-legend-dot {\n    width: 7px;\n    height: 7px;\n    border-radius: 999px;\n}\n\n.exact-legend-dot.page { background: #98a6b9; }\n.exact-legend-dot.branch { background: #208cf0; }\n.exact-legend-dot.target { background: #8b3fd1; }\n.exact-legend-dot.preview { background: #21aa68; }\n.exact-legend-dot.selected { background: #f4a51c; }\n\n.exact-left-workbench .structure-tree {\n    flex: 1;\n    min-height: 0;\n    padding: 4px 9px 12px !important;\n    overflow: auto !important;\n}\n\n.exact-left-workbench .tree-node {\n    min-width: 0;\n}\n\n.exact-left-workbench .node-row {\n    min-height: 34px !important;\n    gap: 4px !important;\n    padding: 3px 5px !important;\n    border-radius: 6px !important;\n    border: 1px solid transparent !important;\n    border-left: 2px solid transparent !important;\n}\n\n.exact-left-workbench .node-row:hover {\n    background: #f8fafc !important;\n}\n\n.exact-left-workbench .node-row.structure-preview-active {\n    border-color: var(--node-accent-border, rgba(139, 63, 209, .28)) !important;\n    border-left-color: var(--node-accent, #8b3fd1) !important;\n    background: var(--node-accent-soft, rgba(139, 63, 209, .07)) !important;\n}\n\n.exact-left-workbench .node-toggle {\n    width: 18px !important;\n    height: 18px !important;\n    flex-basis: 18px !important;\n    font-size: 13px !important;\n}\n\n.exact-left-workbench .node-checkbox {\n    width: 12px !important;\n    height: 12px !important;\n}\n\n.exact-left-workbench .node-color-dot {\n    width: 7px !important;\n    height: 7px !important;\n    flex-basis: 7px !important;\n    box-shadow: none !important;\n}\n\n.exact-left-workbench .node-content {\n    padding: 2px 1px !important;\n}\n\n.exact-left-workbench .node-label {\n    font-size: 9px !important;\n    font-weight: 650 !important;\n    color: #18304f !important;\n}\n\n.exact-left-workbench .node-meta {\n    gap: 6px !important;\n    margin-top: 1px !important;\n}\n\n.exact-left-workbench .node-url {\n    max-width: 180px !important;\n    font-size: 7px !important;\n}\n\n.exact-left-workbench .confidence {\n    font-size: 7px !important;\n}\n\n.exact-left-workbench .branch-button {\n    padding: 3px 5px !important;\n    font-size: 7px !important;\n}\n\n.exact-left-workbench .node-children {\n    margin-left: 17px !important;\n    padding-left: 8px !important;\n}\n\n/* ==========================================================\n   PAGE PREVIEW\n   ========================================================== */\n\n.exact-left-workbench .structure-preview-panel {\n    --preview-accent: #8b3fd1;\n    --preview-accent-soft: rgba(139, 63, 209, .065);\n    --preview-accent-border: rgba(139, 63, 209, .28);\n    position: relative !important;\n    top: auto !important;\n    display: flex !important;\n    flex-direction: column !important;\n}\n\n.exact-left-workbench .structure-preview-header {\n    min-height: 54px;\n    padding: 12px 13px 10px !important;\n    border-top: 0 !important;\n    border-bottom: 1px solid #edf1f6 !important;\n    background: #fff !important;\n}\n\n.exact-preview-heading-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n}\n\n.exact-preview-title-wrap {\n    display: flex;\n    align-items: center;\n    gap: 7px;\n}\n\n.exact-preview-dot {\n    width: 12px;\n    height: 12px;\n    flex: 0 0 12px;\n    border-radius: 999px;\n    background: var(--preview-accent);\n}\n\n.exact-preview-heading {\n    font-size: 13px;\n    font-weight: 780;\n    color: #132039;\n}\n\n.exact-live-toggle {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    color: #718099;\n    font-size: 8px;\n}\n\n.exact-switch {\n    position: relative;\n    width: 34px;\n    height: 18px;\n    border: 0;\n    border-radius: 999px;\n    padding: 0;\n    cursor: pointer;\n    background: #cbd5e1;\n    transition: 140ms ease;\n}\n\n.exact-switch::after {\n    content: \"\";\n    position: absolute;\n    width: 14px;\n    height: 14px;\n    left: 2px;\n    top: 2px;\n    border-radius: 50%;\n    background: #fff;\n    box-shadow: 0 1px 4px rgba(15,23,42,.24);\n    transition: 140ms ease;\n}\n\n.exact-switch.on {\n    background: #4d7de6;\n}\n\n.exact-switch.on::after {\n    transform: translateX(16px);\n}\n\n.exact-left-workbench .structure-preview-eyebrow {\n    display: none !important;\n}\n\n.exact-left-workbench .structure-preview-title {\n    margin-top: 9px !important;\n    padding: 7px 9px;\n    border: 1px solid var(--preview-accent-border);\n    border-radius: 6px;\n    background: var(--preview-accent-soft);\n    color: #50238b !important;\n    font-size: 9px !important;\n    font-weight: 700;\n}\n\n.exact-left-workbench .structure-preview-url {\n    margin-top: 5px !important;\n    font-size: 7px !important;\n}\n\n.exact-left-workbench .structure-preview-frame {\n    flex: 1;\n    min-height: 0 !important;\n    height: auto !important;\n    padding: 10px !important;\n    overflow: auto !important;\n    align-items: flex-start !important;\n    background:\n        linear-gradient(180deg, var(--preview-accent-soft), #f8fafc 34%, #f8fafc) !important;\n}\n\n.exact-left-workbench .structure-preview-image {\n    width: 100% !important;\n    max-width: 100% !important;\n    height: auto !important;\n    max-height: none !important;\n    object-fit: contain !important;\n    border: 1px solid var(--preview-accent-border) !important;\n    border-radius: 7px !important;\n    box-shadow: 0 6px 18px rgba(15,23,42,.08) !important;\n}\n\n.exact-left-workbench .structure-preview-state {\n    padding: 34px 18px !important;\n    font-size: 9px !important;\n}\n\n.exact-preview-footer {\n    min-height: 116px;\n    display: grid;\n    grid-template-columns: repeat(3, 1fr);\n    gap: 6px;\n    align-items: center;\n    padding: 12px 14px 10px;\n    border-top: 1px solid #e9edf4;\n    background: #fff;\n}\n\n.exact-preview-metric {\n    min-width: 0;\n    text-align: center;\n}\n\n.exact-preview-metric small {\n    display: block;\n    margin-bottom: 7px;\n    color: #7b8ba1;\n    font-size: 7px;\n}\n\n.exact-preview-metric strong {\n    display: block;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n    color: #192943;\n    font-size: 9px;\n}\n\n.exact-preview-metric strong.good {\n    color: #14914b;\n}\n\n.exact-change-selection {\n    grid-column: 1 / -1;\n    justify-self: center;\n    min-width: 184px;\n    height: 34px;\n    border: 1px solid #a7c4f7;\n    border-radius: 6px;\n    cursor: pointer;\n    background: #fff;\n    color: #1762d6;\n    font-size: 9px;\n    font-weight: 700;\n}\n\n/* ==========================================================\n   SCRAPABLE DATA PREVIEW\n   ========================================================== */\n\n.exact-data-host .scrape-plan-live-preview {\n    position: relative;\n    display: flex !important;\n    flex-direction: column !important;\n    padding: 0 !important;\n}\n\n.exact-data-host .scrape-plan-preview-header {\n    min-height: 54px;\n    display: flex !important;\n    align-items: center !important;\n    justify-content: space-between !important;\n    padding: 0 13px !important;\n    margin: 0 !important;\n    border-bottom: 1px solid #e7ecf3 !important;\n}\n\n.exact-data-host .scrape-plan-preview-eyebrow {\n    margin: 0 !important;\n    color: #17233b !important;\n    font-size: 9px !important;\n    font-weight: 850 !important;\n    letter-spacing: .06em !important;\n}\n\n.exact-data-host .scrape-plan-preview-eyebrow::before {\n    content: \"\u2723\";\n    margin-right: 7px;\n    color: #2e72e8;\n    font-size: 13px;\n}\n\n.exact-data-host .scrape-plan-preview-target {\n    display: none !important;\n}\n\n.exact-data-count {\n    margin-left: auto;\n    color: #263a59;\n    font-size: 9px;\n    font-weight: 650;\n}\n\n.exact-data-host #scrapePlanBody {\n    flex: 1;\n    min-height: 0;\n}\n\n.exact-data-host .scrape-plan-table-wrap {\n    overflow: auto !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n}\n\n.exact-data-host .scrape-plan-table {\n    width: 100% !important;\n    min-width: 850px !important;\n    border-collapse: separate !important;\n    border-spacing: 0 !important;\n    table-layout: fixed !important;\n}\n\n.exact-data-host .scrape-plan-table th {\n    position: sticky;\n    z-index: 4;\n    top: 0;\n    padding: 9px 9px !important;\n    border-bottom: 1px solid #dfe6ef !important;\n    background: #f8fafc !important;\n    color: #6f8098 !important;\n    font-size: 7px !important;\n    font-weight: 850 !important;\n    letter-spacing: .035em !important;\n    white-space: normal;\n}\n\n.exact-data-host .scrape-plan-table th:nth-child(1) { width: 44px !important; }\n.exact-data-host .scrape-plan-table th:nth-child(2) { width: 134px !important; }\n.exact-data-host .scrape-plan-table th:nth-child(3) { width: 142px !important; }\n.exact-data-host .scrape-plan-table th:nth-child(4) { width: 184px !important; }\n.exact-data-host .scrape-plan-table th:nth-child(5) { width: 150px !important; }\n\n.exact-data-host .scrape-plan-table td {\n    position: relative;\n    padding: 10px 9px !important;\n    border-bottom: 1px solid #e8edf4 !important;\n    background: #fff !important;\n    vertical-align: top !important;\n    color: #31435e !important;\n    font-size: 8px !important;\n}\n\n.exact-data-host .scrape-plan-table tbody tr {\n    --row-accent: #8b3fd1;\n}\n\n.exact-data-host .scrape-plan-table tbody tr td:first-child::before {\n    content: \"\";\n    position: absolute;\n    inset: 0 auto 0 0;\n    width: 3px;\n    background: var(--row-accent);\n}\n\n.exact-data-host .scrape-plan-field-checkbox {\n    width: 13px !important;\n    height: 13px !important;\n    accent-color: var(--row-accent) !important;\n}\n\n.exact-data-host .scrape-plan-ai-recommendation {\n    font-size: 8px !important;\n    font-weight: 780 !important;\n    line-height: 1.35 !important;\n    color: #182941 !important;\n}\n\n.exact-data-host .scrape-plan-ai-confidence {\n    margin-top: 4px !important;\n    font-size: 7px !important;\n    color: #7a899e !important;\n}\n\n.exact-data-host .scrape-plan-title-input,\n.exact-data-host .scrape-plan-description-input {\n    width: 100% !important;\n    border: 1px solid #d9e2ee !important;\n    border-radius: 6px !important;\n    background: #fff !important;\n    color: #243750 !important;\n    font-size: 8px !important;\n    box-shadow: none !important;\n}\n\n.exact-data-host .scrape-plan-title-input {\n    min-height: 30px !important;\n    padding: 6px 7px !important;\n}\n\n.exact-data-host .scrape-plan-description-input {\n    min-height: 48px !important;\n    padding: 7px !important;\n}\n\n.exact-data-host .scrape-plan-values-list {\n    gap: 4px !important;\n}\n\n.exact-data-host .scrape-plan-detected-value {\n    padding: 4px 6px !important;\n    border: 0 !important;\n    border-radius: 4px !important;\n    background: transparent !important;\n    color: #31435e !important;\n    font-size: 7px !important;\n    line-height: 1.4 !important;\n}\n\n.exact-data-host .scrape-plan-detected-value::before {\n    content: \"\u2022\";\n    margin-right: 5px;\n    color: #54657c;\n}\n\n.exact-data-host .scrape-plan-values-coverage {\n    margin-top: 4px !important;\n    font-size: 6.5px !important;\n    color: #8492a5 !important;\n}\n\n.exact-data-host .scrape-plan-preview-footer {\n    min-height: 30px;\n    margin: 0 !important;\n    padding: 7px 13px !important;\n    border-top: 1px solid #e9edf4;\n    background: #fff;\n    font-size: 8px !important;\n}\n\n.exact-data-host .scrape-plan-status {\n    min-height: 0 !important;\n    margin: 0 !important;\n    padding: 0 13px !important;\n    font-size: 8px !important;\n}\n\n.exact-data-actions {\n    min-height: 58px;\n    display: grid;\n    grid-template-columns: 1fr 1.12fr 1.2fr;\n    gap: 10px;\n    padding: 9px 0 0;\n    background: var(--ui-bg);\n}\n\n.exact-action {\n    height: 38px;\n    border-radius: 6px;\n    cursor: pointer;\n    font-size: 9px;\n    font-weight: 750;\n}\n\n.exact-action.clear {\n    border: 1px solid #ff6666;\n    background: #fff;\n    color: #e03333;\n}\n\n.exact-action.export {\n    border: 1px solid #8fb4f5;\n    background: #fff;\n    color: #2564d5;\n}\n\n.exact-action.scrape {\n    border: 1px solid #2464d7;\n    background: linear-gradient(135deg, #3379ee, #1f5ed4);\n    color: #fff;\n    box-shadow: 0 7px 15px rgba(37,99,235,.15);\n}\n\n.exact-action:disabled {\n    cursor: default;\n    opacity: .5;\n}\n\n/* Explicit semantic-analysis gate. */\n.exact-analysis-gate {\n    position: absolute;\n    z-index: 12;\n    inset: 54px 0 0;\n    display: grid;\n    place-items: center;\n    padding: 22px;\n    background:\n        linear-gradient(180deg, rgba(248,250,252,.97), rgba(255,255,255,.985));\n}\n\n.exact-analysis-gate[hidden] {\n    display: none !important;\n}\n\n.exact-analysis-card {\n    width: min(390px, 90%);\n    padding: 24px;\n    border: 1px solid #dfe7f2;\n    border-radius: 12px;\n    background: #fff;\n    box-shadow: 0 16px 38px rgba(15,23,42,.07);\n    text-align: center;\n}\n\n.exact-analysis-icon {\n    width: 42px;\n    height: 42px;\n    display: grid;\n    place-items: center;\n    margin: 0 auto 12px;\n    border-radius: 12px;\n    background: #eef5ff;\n    color: #286adf;\n    font-size: 19px;\n}\n\n.exact-analysis-card strong {\n    display: block;\n    font-size: 12px;\n    color: #172944;\n}\n\n.exact-analysis-card p {\n    margin: 7px auto 16px;\n    max-width: 320px;\n    color: #718198;\n    font-size: 9px;\n    line-height: 1.55;\n}\n\n.exact-analyze-button {\n    height: 36px;\n    padding: 0 18px;\n    border: 0;\n    border-radius: 7px;\n    cursor: pointer;\n    background: linear-gradient(135deg, #3379ee, #1f5ed4);\n    color: #fff;\n    font-size: 9px;\n    font-weight: 750;\n}\n\n/* ==========================================================\n   BOTTOM FLOW\n   ========================================================== */\n\n.exact-bottom {\n    display: grid;\n    grid-template-columns: minmax(0, 1fr) 300px;\n    gap: 14px;\n    margin-top: 14px;\n}\n\n.exact-flow-card,\n.exact-ai-card {\n    min-height: 72px;\n    border: 1px solid #dbe4f0;\n    border-radius: 9px;\n    background: #fff;\n}\n\n.exact-flow-card {\n    display: grid;\n    grid-template-columns: 130px repeat(4, 1fr);\n    align-items: center;\n    padding: 7px 14px;\n    background:\n        linear-gradient(90deg, rgba(240,246,255,.88), rgba(255,255,255,.95));\n}\n\n.exact-how {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    font-size: 9px;\n    font-weight: 800;\n    color: #263a59;\n}\n\n.exact-flow-step {\n    position: relative;\n    min-width: 0;\n    display: grid;\n    grid-template-columns: 28px minmax(0, 1fr);\n    gap: 8px;\n    align-items: center;\n    padding: 0 14px;\n}\n\n.exact-flow-step:not(:last-child)::after {\n    content: \"\u203a\";\n    position: absolute;\n    right: -2px;\n    color: #a7b4c7;\n    font-size: 18px;\n}\n\n.exact-flow-number {\n    width: 27px;\n    height: 27px;\n    display: grid;\n    place-items: center;\n    border-radius: 50%;\n    border: 1px solid #d9e6fb;\n    background: #f6f9fe;\n    color: #1764dc;\n    font-size: 9px;\n    font-weight: 800;\n}\n\n.exact-flow-copy strong {\n    display: block;\n    color: #2963cb;\n    font-size: 8px;\n}\n\n.exact-flow-copy span {\n    display: block;\n    margin-top: 3px;\n    color: #7d8ca2;\n    font-size: 7px;\n    line-height: 1.35;\n}\n\n.exact-ai-card {\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    padding: 10px 16px;\n    border-color: #cdebd8;\n    background: linear-gradient(135deg, #f4fff7, #fbfffc);\n}\n\n.exact-ai-card small {\n    color: #2c9a59;\n    font-size: 8px;\n}\n\n.exact-ai-model {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    margin-top: 8px;\n    color: #2d5f43;\n    font-size: 8px;\n}\n\n.exact-ai-dot {\n    width: 26px;\n    height: 26px;\n    display: grid;\n    place-items: center;\n    border-radius: 50%;\n    background: #dcf7e6;\n    color: #209653;\n}\n\n/* ==========================================================\n   SCRAPE PLAN DRAWER\n   ========================================================== */\n\n.exact-drawer-backdrop {\n    position: fixed;\n    z-index: 80;\n    inset: 0;\n    display: none;\n    background: rgba(5, 17, 35, .26);\n    backdrop-filter: blur(2px);\n}\n\n.exact-drawer-backdrop.open {\n    display: block;\n}\n\n.exact-plan-drawer {\n    position: fixed;\n    z-index: 81;\n    top: 12px;\n    bottom: 12px;\n    left: 94px;\n    width: min(520px, calc(100vw - 118px));\n    display: flex;\n    flex-direction: column;\n    transform: translateX(-115%);\n    transition: transform 180ms ease;\n    border: 1px solid #dce5f0;\n    border-radius: 12px;\n    background: #fff;\n    box-shadow: 0 24px 60px rgba(15,23,42,.20);\n    overflow: hidden;\n}\n\n.exact-plan-drawer.open {\n    transform: translateX(0);\n}\n\n.exact-drawer-head {\n    min-height: 56px;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    padding: 0 14px;\n    border-bottom: 1px solid #e7ecf3;\n}\n\n.exact-drawer-head strong {\n    font-size: 12px;\n}\n\n.exact-drawer-close {\n    width: 30px;\n    height: 30px;\n    border: 1px solid #dbe3ed;\n    border-radius: 7px;\n    cursor: pointer;\n    background: #fff;\n    color: #67768b;\n}\n\n.exact-plan-drawer .selection-section {\n    flex: 1;\n    min-height: 0;\n    margin: 0 !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    overflow: auto !important;\n}\n\n/* ==========================================================\n   TOAST\n   ========================================================== */\n\n.exact-toast {\n    position: fixed;\n    z-index: 120;\n    right: 18px;\n    bottom: 18px;\n    max-width: 320px;\n    padding: 10px 13px;\n    border: 1px solid #dce5f0;\n    border-radius: 8px;\n    background: #fff;\n    box-shadow: 0 14px 36px rgba(15,23,42,.16);\n    color: #40516a;\n    font-size: 9px;\n    opacity: 0;\n    transform: translateY(8px);\n    pointer-events: none;\n    transition: 150ms ease;\n}\n\n.exact-toast.show {\n    opacity: 1;\n    transform: translateY(0);\n}\n\n/* ==========================================================\n   RESPONSIVE\n   ========================================================== */\n\n@media (max-width: 1320px) {\n    .exact-topbar {\n        grid-template-columns: 220px minmax(330px, 1fr) auto auto;\n    }\n\n    .exact-stat:nth-of-type(2) {\n        display: none;\n    }\n\n    .exact-workbench {\n        grid-template-columns: minmax(620px, 1fr) minmax(520px, .9fr);\n    }\n\n    .exact-left-workbench .structure-discovery-preview-shell {\n        grid-template-columns: minmax(280px, .72fr) minmax(360px, 1fr) !important;\n    }\n}\n\n\n/* ==========================================================\n   EXACT UI V2 \u2014 REFERENCE SCREEN MATCH\n   ========================================================== */\n\nhtml,\nbody {\n    min-width: 0 !important;\n    width: 100% !important;\n    height: 100% !important;\n    overflow: hidden !important;\n}\n\nbody {\n    background: #f7f9fc !important;\n}\n\n/* The older experiment is completely hidden after its children\n   are moved into the commercial dashboard. */\n.agentic-workspace-shell,\n.agentic-workspace-nav {\n    display: none !important;\n}\n\n.exact-app {\n    width: 100vw !important;\n    height: 100vh !important;\n    min-height: 0 !important;\n    grid-template-columns: clamp(68px, 5.35vw, 82px) minmax(0, 1fr) !important;\n    overflow: hidden !important;\n}\n\n.exact-sidebar {\n    width: clamp(68px, 5.35vw, 82px) !important;\n}\n\n.exact-main {\n    min-width: 0 !important;\n    min-height: 0 !important;\n    height: 100vh !important;\n    display: grid !important;\n    grid-template-rows:\n        clamp(62px, 7.2vh, 76px)\n        minmax(0, 1fr)\n        clamp(64px, 7.4vh, 76px) !important;\n    gap: clamp(8px, 1.15vh, 12px) !important;\n    padding:\n        0\n        clamp(8px, 1vw, 14px)\n        clamp(8px, 1vh, 12px) !important;\n    overflow: hidden !important;\n}\n\n/* TOP BAR \u2014 exactly one compact commercial row */\n.exact-topbar {\n    min-height: 0 !important;\n    height: 100% !important;\n    display: grid !important;\n    grid-template-columns:\n        minmax(190px, 255px)\n        minmax(250px, 1fr)\n        minmax(105px, 130px)\n        minmax(105px, 130px)\n        minmax(138px, 165px) !important;\n    align-items: center !important;\n    gap: clamp(8px, .9vw, 14px) !important;\n    padding: 0 2px !important;\n}\n\n.exact-title-block h1 {\n    font-size: clamp(14px, 1.08vw, 17px) !important;\n}\n\n.exact-title-block p {\n    font-size: clamp(8px, .67vw, 10px) !important;\n}\n\n.exact-target-bar {\n    height: clamp(36px, 4.1vh, 40px) !important;\n    grid-template-columns: auto minmax(0, 1fr) !important;\n    gap: 9px !important;\n    padding: 0 12px !important;\n}\n\n.exact-target-title {\n    min-width: 0;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n    color: #1760d5;\n    font-size: clamp(9px, .72vw, 11px);\n    font-weight: 650;\n}\n\n.exact-target-input,\n.exact-target-go {\n    display: none !important;\n}\n\n.exact-stat {\n    min-width: 0 !important;\n    width: 100% !important;\n    padding: 3px 8px !important;\n}\n\n.exact-stat-label {\n    font-size: clamp(7px, .58vw, 9px) !important;\n}\n\n.exact-stat-value {\n    font-size: clamp(10px, .75vw, 12px) !important;\n}\n\n.exact-reanalyze {\n    min-width: 0 !important;\n    width: 100% !important;\n    height: clamp(34px, 4vh, 38px) !important;\n    padding: 0 10px !important;\n    font-size: clamp(8px, .64vw, 10px) !important;\n}\n\n/* THREE-COLUMN WORKBENCH */\n.exact-workbench {\n    min-width: 0 !important;\n    min-height: 0 !important;\n    height: 100% !important;\n    display: grid !important;\n    grid-template-columns:\n        minmax(0, 1.18fr)\n        minmax(0, 1fr) !important;\n    gap: clamp(8px, .9vw, 14px) !important;\n    overflow: hidden !important;\n}\n\n.exact-left-workbench {\n    min-width: 0 !important;\n    min-height: 0 !important;\n    height: 100% !important;\n}\n\n.exact-left-workbench .structure-discovery-preview-shell {\n    width: 100% !important;\n    height: 100% !important;\n    min-height: 0 !important;\n    display: grid !important;\n    grid-template-columns:\n        minmax(0, .76fr)\n        minmax(0, 1fr) !important;\n    gap: clamp(8px, .9vw, 14px) !important;\n    position: static !important;\n    left: auto !important;\n    transform: none !important;\n    overflow: hidden !important;\n}\n\n.exact-left-workbench .structure-section,\n.exact-left-workbench .structure-preview-panel,\n.exact-data-host .scrape-plan-live-preview {\n    width: 100% !important;\n    height: 100% !important;\n    min-height: 0 !important;\n    max-height: none !important;\n    margin: 0 !important;\n}\n\n/* STRUCTURE TREE \u2014 titles only, never raw URLs */\n.exact-left-workbench .node-url,\n.exact-left-workbench .structure-preview-url,\n.exact-data-host .scrape-plan-preview-target-url {\n    display: none !important;\n}\n\n.exact-left-workbench .node-meta {\n    min-height: 0 !important;\n    margin-top: 1px !important;\n}\n\n.exact-left-workbench .structure-tree {\n    flex: 1 1 auto !important;\n    min-height: 0 !important;\n    overflow: auto !important;\n}\n\n.exact-left-workbench .structure-section > .section-header,\n.exact-left-workbench .structure-preview-header,\n.exact-data-host .scrape-plan-preview-header {\n    min-height: clamp(48px, 5.8vh, 56px) !important;\n}\n\n.exact-left-workbench .node-row {\n    min-height: clamp(29px, 3.6vh, 35px) !important;\n}\n\n.exact-left-workbench .node-label {\n    font-size: clamp(8px, .67vw, 10px) !important;\n}\n\n.exact-left-workbench .confidence {\n    font-size: clamp(6px, .5vw, 8px) !important;\n}\n\n/* PREVIEW */\n.exact-left-workbench .structure-preview-panel {\n    display: flex !important;\n    flex-direction: column !important;\n    overflow: hidden !important;\n}\n\n.exact-left-workbench .structure-preview-frame {\n    flex: 1 1 auto !important;\n    min-height: 0 !important;\n    height: auto !important;\n    overflow: auto !important;\n}\n\n.exact-preview-footer {\n    flex: 0 0 auto !important;\n    min-height: clamp(88px, 10.5vh, 112px) !important;\n    padding:\n        clamp(8px, 1vh, 12px)\n        clamp(8px, .9vw, 14px) !important;\n}\n\n.exact-preview-heading {\n    font-size: clamp(11px, .88vw, 13px) !important;\n}\n\n.exact-left-workbench .structure-preview-title {\n    font-size: clamp(8px, .66vw, 10px) !important;\n}\n\n/* DATA PREVIEW */\n.exact-data-host {\n    min-width: 0 !important;\n    min-height: 0 !important;\n    height: 100% !important;\n    display: grid !important;\n    grid-template-rows: minmax(0, 1fr) auto !important;\n    overflow: hidden !important;\n}\n\n.exact-data-host .scrape-plan-live-preview {\n    min-width: 0 !important;\n    min-height: 0 !important;\n    overflow: hidden !important;\n}\n\n.exact-data-host #scrapePlanBody {\n    min-height: 0 !important;\n    overflow: auto !important;\n}\n\n.exact-data-host .scrape-plan-table-wrap {\n    min-height: 0 !important;\n    height: 100% !important;\n    overflow: auto !important;\n}\n\n.exact-data-host .scrape-plan-table {\n    min-width: clamp(720px, 54vw, 900px) !important;\n}\n\n.exact-data-actions {\n    flex: 0 0 auto !important;\n    min-height: 0 !important;\n    height: clamp(46px, 5.5vh, 58px) !important;\n    align-items: end !important;\n    padding-top: clamp(6px, .8vh, 9px) !important;\n}\n\n.exact-action {\n    height: clamp(32px, 4vh, 38px) !important;\n}\n\n/* BOTTOM \u2014 like reference, always one clean row */\n.exact-bottom {\n    min-width: 0 !important;\n    min-height: 0 !important;\n    height: 100% !important;\n    margin: 0 !important;\n    grid-template-columns: minmax(0, 1fr) minmax(240px, 300px) !important;\n    gap: clamp(8px, .9vw, 14px) !important;\n}\n\n.exact-flow-card,\n.exact-ai-card {\n    min-height: 0 !important;\n    height: 100% !important;\n}\n\n.exact-flow-card {\n    grid-template-columns:\n        minmax(110px, 140px)\n        repeat(4, minmax(0, 1fr)) !important;\n    padding: 5px 12px !important;\n}\n\n.exact-flow-copy span {\n    font-size: clamp(6px, .48vw, 8px) !important;\n}\n\n.exact-flow-copy strong {\n    font-size: clamp(7px, .56vw, 9px) !important;\n}\n\n/* DISCOVER MODAL \u2014 URL is entered only when needed.\n   After discovery the product only displays titles. */\n.exact-discover-backdrop {\n    position: fixed;\n    z-index: 130;\n    inset: 0;\n    display: none;\n    place-items: center;\n    background: rgba(6, 20, 40, .38);\n    backdrop-filter: blur(3px);\n}\n\n.exact-discover-backdrop.open {\n    display: grid;\n}\n\n.exact-discover-modal {\n    width: min(460px, calc(100vw - 36px));\n    padding: 20px;\n    border: 1px solid #dce5f0;\n    border-radius: 12px;\n    background: #fff;\n    box-shadow: 0 28px 70px rgba(15, 23, 42, .22);\n}\n\n.exact-discover-modal h3 {\n    margin: 0;\n    color: #14243d;\n    font-size: 14px;\n}\n\n.exact-discover-modal p {\n    margin: 6px 0 14px;\n    color: #77869b;\n    font-size: 9px;\n    line-height: 1.5;\n}\n\n.exact-discover-input {\n    width: 100%;\n    height: 40px;\n    padding: 0 11px;\n    border: 1px solid #d5deea;\n    border-radius: 7px;\n    outline: none;\n    color: #263954;\n    font-size: 10px;\n}\n\n.exact-discover-input:focus {\n    border-color: #70a0ee;\n    box-shadow: 0 0 0 3px rgba(37, 99, 235, .09);\n}\n\n.exact-discover-actions {\n    display: flex;\n    justify-content: flex-end;\n    gap: 8px;\n    margin-top: 14px;\n}\n\n.exact-modal-button {\n    height: 34px;\n    padding: 0 14px;\n    border-radius: 6px;\n    cursor: pointer;\n    font-size: 9px;\n    font-weight: 750;\n}\n\n.exact-modal-button.cancel {\n    border: 1px solid #d8e0eb;\n    background: #fff;\n    color: #67768b;\n}\n\n.exact-modal-button.primary {\n    border: 1px solid #2464d7;\n    background: linear-gradient(135deg, #3379ee, #1f5ed4);\n    color: #fff;\n}\n\n/* Laptop compaction: preserve the three reference panels */\n@media (max-width: 1280px) {\n    .exact-topbar {\n        grid-template-columns:\n            minmax(175px, 220px)\n            minmax(210px, 1fr)\n            102px\n            102px\n            138px !important;\n        gap: 7px !important;\n    }\n\n    .exact-stat {\n        padding-left: 5px !important;\n        padding-right: 5px !important;\n    }\n\n    .exact-workbench {\n        grid-template-columns:\n            minmax(0, 1.16fr)\n            minmax(0, 1fr) !important;\n    }\n\n    .exact-left-workbench .structure-discovery-preview-shell {\n        grid-template-columns:\n            minmax(0, .70fr)\n            minmax(0, 1fr) !important;\n    }\n\n    .exact-sidebar {\n        width: 68px !important;\n    }\n\n    .exact-app {\n        grid-template-columns: 68px minmax(0, 1fr) !important;\n    }\n\n    .exact-nav-button {\n        width: 52px !important;\n        margin: 0 auto !important;\n    }\n\n    .exact-nav-label {\n        font-size: 8px !important;\n    }\n\n    .exact-structure-legend {\n        gap: 6px !important;\n        flex-wrap: wrap !important;\n    }\n}\n\n/* Very small displays: keep exact layout and allow only table internals\n   to scroll; do not collapse the three main panels. */\n@media (max-width: 1080px) {\n    .exact-app {\n        min-width: 1080px !important;\n    }\n}\n";
    document.head.append(exactUiStyle);

    if (
        developerDiagnosticsEnabled
    ) {
        const diagnosticsStyle =
            document.createElement(
                'style',
            );

        diagnosticsStyle.id =
            'agentic-loop-developer-diagnostics-style';

        diagnosticsStyle.textContent = `
            .developer-diagnostics-panel {
                position: fixed;
                z-index: 180;
                right: 14px;
                bottom: 14px;
                width: min(520px, calc(100vw - 110px));
                max-height: min(76vh, 760px);
                display: grid;
                grid-template-rows: auto minmax(0, 1fr) auto;
                overflow: hidden;
                border: 1px solid #233954;
                border-radius: 12px;
                background: #07182d;
                box-shadow: 0 24px 70px rgba(4, 17, 35, .34);
                color: #eaf2ff;
                font-size: 12px;
            }

            .developer-diagnostics-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 12px 14px;
                border-bottom: 1px solid rgba(255,255,255,.10);
                background: #0a203b;
            }

            .developer-diagnostics-head strong {
                font-size: 13px;
            }

            .developer-diagnostics-badge {
                padding: 3px 7px;
                border-radius: 999px;
                background: rgba(59,130,246,.18);
                color: #91bcff;
                font-size: 9px;
                font-weight: 800;
                letter-spacing: .04em;
                text-transform: uppercase;
            }

            .developer-diagnostics-body {
                min-height: 0;
                overflow: auto;
                padding: 12px 14px;
            }

            .developer-diagnostics-empty {
                margin: 0;
                color: #9fb0c7;
                line-height: 1.55;
            }

            .developer-diagnostics-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 7px;
                margin-bottom: 12px;
            }

            .developer-diagnostics-metric {
                padding: 8px 9px;
                border: 1px solid rgba(255,255,255,.08);
                border-radius: 8px;
                background: rgba(255,255,255,.035);
            }

            .developer-diagnostics-metric span {
                display: block;
                color: #8ea1ba;
                font-size: 9px;
            }

            .developer-diagnostics-metric strong {
                display: block;
                margin-top: 3px;
                overflow: hidden;
                color: #f6f9ff;
                font-size: 11px;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .developer-diagnostics-panel details {
                margin-top: 8px;
                border: 1px solid rgba(255,255,255,.08);
                border-radius: 8px;
                background: rgba(255,255,255,.025);
            }

            .developer-diagnostics-panel summary {
                padding: 8px 10px;
                cursor: pointer;
                color: #dce9fb;
                font-weight: 750;
            }

            .developer-diagnostics-records,
            .developer-diagnostics-fields,
            .developer-diagnostics-suppressed {
                padding: 0 9px 9px;
            }

            .developer-diagnostics-panel details details {
                background: rgba(255,255,255,.018);
            }

            .developer-diagnostics-kv {
                display: grid;
                grid-template-columns: minmax(110px, .8fr) minmax(0, 1.4fr);
                gap: 4px 8px;
                margin: 0;
                padding: 8px 10px;
                color: #c9d7ea;
                font-size: 10px;
            }

            .developer-diagnostics-kv dt {
                color: #8297b2;
            }

            .developer-diagnostics-kv dd {
                min-width: 0;
                margin: 0;
                overflow-wrap: anywhere;
                white-space: pre-wrap;
            }

            .developer-diagnostics-actions {
                display: flex;
                justify-content: flex-end;
                padding: 10px 12px;
                border-top: 1px solid rgba(255,255,255,.09);
                background: #081c34;
            }

            .developer-diagnostics-download {
                height: 32px;
                padding: 0 12px;
                border: 1px solid #3974cf;
                border-radius: 7px;
                cursor: pointer;
                background: #1656b8;
                color: #fff;
                font-size: 10px;
                font-weight: 750;
            }

            .developer-diagnostics-download:disabled {
                cursor: default;
                opacity: .45;
            }
        `;

        document.head.append(
            diagnosticsStyle,
        );
    }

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
                ?.recordAnalysis
                ?.recordCount,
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

        return 0;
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

        if (
            suggestions.length === 0
        ) {
            toast(
                'Analyze a page before exporting the plan.',
            );

            return;
        }

        const selection =
            getActiveSuggestionSelection();

        const edits =
            getActiveSuggestionEdits();

        const rows = [
            [
                'USER DESIRED TITLE',
                'DETECTED RECORD VALUES',
                'DESCRIPTION',
            ],
        ];

        for (
            const suggestion
            of suggestions
        ) {
            const identity =
                getSuggestionIdentity(
                    suggestion,
                );

            if (
                !selection.has(
                    identity,
                )
            ) {
                continue;
            }

            const edit =
                edits.get(
                    identity,
                );

            const values =
                (
                    Array.isArray(
                        suggestion.representativeValues,
                    )
                    && suggestion.representativeValues.length > 0
                )
                    ? suggestion.representativeValues
                    : (
                        suggestion.sampleValue
                            ? [
                                suggestion.sampleValue,
                            ]
                            : []
                    );

            rows.push([
                edit?.userDesiredTitle
                    ?? suggestion.aiRecommendation
                    ?? suggestion.fieldName,
                values.join(
                    ' | ',
                ),
                edit?.description
                    ?? suggestion.description
                    ?? '',
            ]);
        }

        if (
            rows.length === 1
        ) {
            toast(
                'Select at least one field to export.',
            );

            return;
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

        const blob =
            new Blob(
                [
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
            'scrape-plan.csv';

        document.body.append(
            link,
        );

        link.click();
        link.remove();

        URL.revokeObjectURL(
            objectUrl,
        );
    }

    function formatDiagnosticNumber(
        value,
    ) {
        return typeof value === 'number'
            && Number.isFinite(
                value,
            )
            ? value.toFixed(
                3,
            )
            : '—';
    }

    function appendDiagnosticMetric(
        grid,
        label,
        value,
    ) {
        const metric =
            document.createElement(
                'div',
            );

        metric.className =
            'developer-diagnostics-metric';

        const metricLabel =
            document.createElement(
                'span',
            );

        metricLabel.textContent =
            label;

        const metricValue =
            document.createElement(
                'strong',
            );

        metricValue.textContent =
            String(
                value,
            );

        metricValue.title =
            metricValue.textContent;

        metric.append(
            metricLabel,
            metricValue,
        );

        grid.append(
            metric,
        );
    }

    function appendDiagnosticKeyValues(
        parent,
        entries,
    ) {
        const list =
            document.createElement(
                'dl',
            );

        list.className =
            'developer-diagnostics-kv';

        for (
            const [
                label,
                value,
            ]
            of entries
        ) {
            const term =
                document.createElement(
                    'dt',
                );

            term.textContent =
                label;

            const description =
                document.createElement(
                    'dd',
                );

            description.textContent =
                Array.isArray(
                    value,
                )
                    ? value.join(
                        ' | ',
                    )
                    : String(
                        value
                        ?? '—',
                    );

            list.append(
                term,
                description,
            );
        }

        parent.append(
            list,
        );
    }

    function ensureDeveloperDiagnosticsPanel() {
        if (
            !developerDiagnosticsEnabled
        ) {
            return null;
        }

        const existing =
            document.getElementById(
                'developerDiagnosticsPanel',
            );

        if (
            existing !== null
        ) {
            return existing;
        }

        const panel =
            document.createElement(
                'aside',
            );

        panel.id =
            'developerDiagnosticsPanel';

        panel.className =
            'developer-diagnostics-panel';

        const head =
            document.createElement(
                'div',
            );

        head.className =
            'developer-diagnostics-head';

        const title =
            document.createElement(
                'strong',
            );

        title.textContent =
            'Developer Diagnostics';

        const badge =
            document.createElement(
                'span',
            );

        badge.className =
            'developer-diagnostics-badge';

        badge.textContent =
            'debug=1';

        head.append(
            title,
            badge,
        );

        const body =
            document.createElement(
                'div',
            );

        body.id =
            'developerDiagnosticsBody';

        body.className =
            'developer-diagnostics-body';

        const empty =
            document.createElement(
                'p',
            );

        empty.className =
            'developer-diagnostics-empty';

        empty.textContent =
            'Analyze a selected target to inspect deterministic record discovery evidence.';

        body.append(
            empty,
        );

        const actions =
            document.createElement(
                'div',
            );

        actions.className =
            'developer-diagnostics-actions';

        const download =
            document.createElement(
                'button',
            );

        download.id =
            'developerDiagnosticsDownload';

        download.className =
            'developer-diagnostics-download';

        download.type =
            'button';

        download.disabled =
            true;

        download.textContent =
            'Download Debug Records JSON';

        download.addEventListener(
            'click',
            () => {
                const recordAnalysis =
                    activeAnalysisResult
                        ?.recordAnalysis;

                const diagnostics =
                    activeAnalysisResult
                        ?.developerDiagnostics;

                if (
                    recordAnalysis === undefined
                    || diagnostics === undefined
                ) {
                    toast(
                        'No developer diagnostics are available yet.',
                    );

                    return;
                }

                const blob =
                    new Blob(
                        [
                            JSON.stringify(
                                {
                                    recordAnalysis,
                                    developerDiagnostics:
                                        diagnostics,
                                },
                                null,
                                2,
                            ),
                        ],
                        {
                            type:
                                'application/json;charset=utf-8',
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
                    'agentic-loop-record-discovery-debug.json';

                document.body.append(
                    link,
                );

                link.click();
                link.remove();

                URL.revokeObjectURL(
                    objectUrl,
                );
            },
        );

        actions.append(
            download,
        );

        panel.append(
            head,
            body,
            actions,
        );

        document.body.append(
            panel,
        );

        return panel;
    }

    function renderDeveloperDiagnostics() {
        if (
            !developerDiagnosticsEnabled
        ) {
            return;
        }

        ensureDeveloperDiagnosticsPanel();

        const body =
            document.getElementById(
                'developerDiagnosticsBody',
            );

        const download =
            document.getElementById(
                'developerDiagnosticsDownload',
            );

        if (
            body === null
            || download === null
        ) {
            return;
        }

        body.replaceChildren();

        const recordAnalysis =
            activeAnalysisResult
                ?.recordAnalysis;

        const diagnostics =
            activeAnalysisResult
                ?.developerDiagnostics;

        if (
            recordAnalysis === undefined
            || diagnostics === undefined
        ) {
            download.disabled =
                true;

            const empty =
                document.createElement(
                    'p',
                );

            empty.className =
                'developer-diagnostics-empty';

            empty.textContent =
                targetAnalysisInFlight
                    ? 'Record discovery diagnostics are being prepared…'
                    : 'Analyze a selected target to inspect deterministic record discovery evidence.';

            body.append(
                empty,
            );

            return;
        }

        download.disabled =
            false;

        const grid =
            document.createElement(
                'div',
            );

        grid.className =
            'developer-diagnostics-grid';

        appendDiagnosticMetric(
            grid,
            'Collection Detected',
            recordAnalysis.collectionDetected
                ? 'YES'
                : 'NO',
        );

        appendDiagnosticMetric(
            grid,
            'Records Detected',
            recordAnalysis.recordCount,
        );

        appendDiagnosticMetric(
            grid,
            'Schema Fields',
            recordAnalysis.schemaFieldCount,
        );

        appendDiagnosticMetric(
            grid,
            'Collection Quality',
            formatDiagnosticNumber(
                recordAnalysis.collectionScore,
            ),
        );

        appendDiagnosticMetric(
            grid,
            'Content Evidence',
            formatDiagnosticNumber(
                recordAnalysis.contentEvidenceRatio,
            ),
        );

        appendDiagnosticMetric(
            grid,
            'Structured Evidence',
            formatDiagnosticNumber(
                recordAnalysis.structuredEvidenceRatio,
            ),
        );

        appendDiagnosticMetric(
            grid,
            'Average Field Coverage',
            formatDiagnosticNumber(
                recordAnalysis.averageSchemaCoverage,
            ),
        );

        appendDiagnosticMetric(
            grid,
            'Representative Samples',
            recordAnalysis.representativeSampleCount,
        );

        appendDiagnosticMetric(
            grid,
            'Suppressed Collections',
            recordAnalysis.suppressedCollectionCount,
        );

        appendDiagnosticMetric(
            grid,
            'Selected Collection',
            recordAnalysis.selectedCollectionId
            ?? 'none',
        );

        body.append(
            grid,
        );

        const selected =
            diagnostics.selectedCollection;

        if (
            selected !== null
        ) {
            const selectedDetails =
                document.createElement(
                    'details',
                );

            const selectedSummary =
                document.createElement(
                    'summary',
                );

            selectedSummary.textContent =
                'Selected Collection';

            selectedDetails.append(
                selectedSummary,
            );

            appendDiagnosticKeyValues(
                selectedDetails,
                [
                    ['ID', selected.id],
                    ['Parent Path', selected.parentPath],
                    ['Records', selected.recordCount],
                    ['Schema Fields', selected.schemaFieldCount],
                    ['Quality', formatDiagnosticNumber(selected.quality)],
                    ['Confidence', formatDiagnosticNumber(selected.confidence)],
                ],
            );

            body.append(
                selectedDetails,
            );
        }

        const recordsDetails =
            document.createElement(
                'details',
            );

        const recordsSummary =
            document.createElement(
                'summary',
            );

        recordsSummary.textContent =
            `Detected Records (${diagnostics.records.length})`;

        recordsDetails.append(
            recordsSummary,
        );

        const recordsHost =
            document.createElement(
                'div',
            );

        recordsHost.className =
            'developer-diagnostics-records';

        for (
            const record
            of diagnostics.records
        ) {
            const recordDetails =
                document.createElement(
                    'details',
                );

            const recordSummary =
                document.createElement(
                    'summary',
                );

            recordSummary.textContent =
                `Record ${record.index + 1} — ${record.fieldCount} fields`;

            recordDetails.append(
                recordSummary,
            );

            appendDiagnosticKeyValues(
                recordDetails,
                [
                    ['Record ID', record.recordId],
                    ['Root Path', record.rootPath],
                    ['Confidence', formatDiagnosticNumber(record.confidence)],
                ],
            );

            for (
                const field
                of record.fields
            ) {
                const fieldDetails =
                    document.createElement(
                        'details',
                    );

                const fieldSummary =
                    document.createElement(
                        'summary',
                    );

                fieldSummary.textContent =
                    field.label
                    ?? field.technicalFieldKey;

                fieldDetails.append(
                    fieldSummary,
                );

                appendDiagnosticKeyValues(
                    fieldDetails,
                    [
                        ['Technical Key', field.technicalFieldKey],
                        ['Value', field.value],
                        ['Relative Path', field.relativePath],
                        ['Source', field.source],
                        ['Interaction', field.interaction ?? '—'],
                        ['Confidence', formatDiagnosticNumber(field.confidence)],
                    ],
                );

                recordDetails.append(
                    fieldDetails,
                );
            }

            recordsHost.append(
                recordDetails,
            );
        }

        recordsDetails.append(
            recordsHost,
        );

        body.append(
            recordsDetails,
        );

        const fieldsDetails =
            document.createElement(
                'details',
            );

        const fieldsSummary =
            document.createElement(
                'summary',
            );

        fieldsSummary.textContent =
            `Detected Schema Fields (${diagnostics.fields.length})`;

        fieldsDetails.append(
            fieldsSummary,
        );

        const fieldsHost =
            document.createElement(
                'div',
            );

        fieldsHost.className =
            'developer-diagnostics-fields';

        for (
            const field
            of diagnostics.fields
        ) {
            const fieldDetails =
                document.createElement(
                    'details',
                );

            const fieldSummary =
                document.createElement(
                    'summary',
                );

            fieldSummary.textContent =
                field.label
                ?? field.technicalFieldKey;

            fieldDetails.append(
                fieldSummary,
            );

            appendDiagnosticKeyValues(
                fieldDetails,
                [
                    ['Technical Key', field.technicalFieldKey],
                    ['Relative Path', field.relativePath],
                    ['Occurrence Count', field.occurrenceCount],
                    ['Coverage', formatDiagnosticNumber(field.coverage)],
                    ['Sources', field.sources],
                    ['Interactions', field.interactions],
                    ['Representative Values', field.representativeValues],
                ],
            );

            fieldsHost.append(
                fieldDetails,
            );
        }

        fieldsDetails.append(
            fieldsHost,
        );

        body.append(
            fieldsDetails,
        );

        const suppressedDetails =
            document.createElement(
                'details',
            );

        const suppressedSummary =
            document.createElement(
                'summary',
            );

        suppressedSummary.textContent =
            `Suppressed Collections (${diagnostics.suppressedCollections.length})`;

        suppressedDetails.append(
            suppressedSummary,
        );

        const suppressedHost =
            document.createElement(
                'div',
            );

        suppressedHost.className =
            'developer-diagnostics-suppressed';

        for (
            const collection
            of diagnostics.suppressedCollections
        ) {
            const details =
                document.createElement(
                    'details',
                );

            const summary =
                document.createElement(
                    'summary',
                );

            summary.textContent =
                collection.collectionId;

            details.append(
                summary,
            );

            appendDiagnosticKeyValues(
                details,
                [
                    ['Reason', collection.reason],
                    ['Retained Collection', collection.retainedCollectionId],
                    ['Records', collection.recordCount],
                    ['Schema Fields', collection.schemaFieldCount],
                    ['Quality', formatDiagnosticNumber(collection.quality)],
                ],
            );

            suppressedHost.append(
                details,
            );
        }

        suppressedDetails.append(
            suppressedHost,
        );

        body.append(
            suppressedDetails,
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

        const targetTitle =
            document.getElementById(
                'exactTargetTitle',
            );

        const commercialTitle =
            selectedPreviewNode
                ?.label
            ?? (
                Array.isArray(
                    allNodes,
                )
                && allNodes.length > 0
                    ? allNodes[0]
                        ?.label
                    : null
            )
            ?? (
                websiteValue
                    ?.textContent
                    ?.trim()
            )
            ?? 'No target selected';

        if (
            targetTitle !== null
        ) {
            targetTitle.textContent =
                commercialTitle
                && commercialTitle
                    !== 'Not discovered yet'
                    ? commercialTitle
                    : 'No target selected';

            targetTitle.title =
                targetTitle.textContent;
        }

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

        renderDeveloperDiagnostics();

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

    function createDiscoverModal() {
        const backdrop =
            document.createElement(
                'div',
            );

        backdrop.id =
            'exactDiscoverBackdrop';

        backdrop.className =
            'exact-discover-backdrop';

        backdrop.innerHTML = `
            <div
                class="exact-discover-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="exactDiscoverTitle"
            >
                <h3 id="exactDiscoverTitle">
                    Discover a website
                </h3>

                <p>
                    Enter a website URL once. After discovery,
                    the workspace shows clean page titles instead
                    of exposing raw URLs throughout the product.
                </p>

                <input
                    id="exactDiscoverInput"
                    class="exact-discover-input"
                    type="text"
                    placeholder="https://example.com"
                    autocomplete="off"
                >

                <div class="exact-discover-actions">
                    <button
                        id="exactDiscoverCancel"
                        class="exact-modal-button cancel"
                        type="button"
                    >
                        Cancel
                    </button>

                    <button
                        id="exactDiscoverSubmit"
                        class="exact-modal-button primary"
                        type="button"
                    >
                        Discover
                    </button>
                </div>
            </div>
        `;

        document.body.append(
            backdrop,
        );

        const input =
            backdrop.querySelector(
                '#exactDiscoverInput',
            );

        const realInput =
            document.getElementById(
                'websiteInput',
            );

        const close =
            () => {
                backdrop.classList.remove(
                    'open',
                );
            };

        const open =
            () => {
                if (
                    input !== null
                    && realInput !== null
                    && realInput.value.trim().length > 0
                ) {
                    input.value =
                        realInput.value;
                }

                backdrop.classList.add(
                    'open',
                );

                setTimeout(
                    () => {
                        input?.focus();
                        input?.select();
                    },
                    0,
                );
            };

        const submit =
            async () => {
                if (
                    input === null
                    || realInput === null
                ) {
                    return;
                }

                try {
                    const normalized =
                        normalizeWebsiteInput(
                            input.value,
                        );

                    realInput.value =
                        normalized;

                    close();

                    await discoverWebsite(
                        normalized,
                    );

                    selectedPreviewNode =
                        null;

                    setAnalysisGateReady(
                        null,
                    );

                    syncHeaderAndMetrics();

                } catch (
                    error
                ) {
                    toast(
                        error instanceof Error
                            ? error.message
                            : 'Enter a valid website URL.',
                    );
                }
            };

        backdrop
            .querySelector(
                '#exactDiscoverCancel',
            )
            ?.addEventListener(
                'click',
                close,
            );

        backdrop
            .querySelector(
                '#exactDiscoverSubmit',
            )
            ?.addEventListener(
                'click',
                () => {
                    void submit();
                },
            );

        backdrop.addEventListener(
            'click',
            event => {
                if (
                    event.target
                    === backdrop
                ) {
                    close();
                }
            },
        );

        input?.addEventListener(
            'keydown',
            event => {
                if (
                    event.key
                    === 'Enter'
                ) {
                    event.preventDefault();

                    void submit();
                }

                if (
                    event.key
                    === 'Escape'
                ) {
                    close();
                }
            },
        );

        return open;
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

                <strong
                    id="exactTargetTitle"
                    class="exact-target-title"
                >
                    No target selected
                </strong>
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
                title="Re-analyze target"
            >
                ⟳&nbsp;&nbsp;Re-analyze Target
            </button>
        `;

        main.append(
            topbar,
        );

        topbar
            .querySelector(
                '#exactReanalyze',
            )
            ?.addEventListener(
                'click',
                () => {
                    if (
                        selectedPreviewNode !== null
                    ) {
                        void previewNode(
                            selectedPreviewNode,
                        );

                        toast(
                            'Target preview refreshed.',
                        );

                        return;
                    }

                    toast(
                        'Select a target page first.',
                    );
                },
            );
    }


    function createSidebar(
        app,
        openPlanDrawer,
        openDiscover,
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
                openDiscover,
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
                ▣&nbsp;&nbsp;Export Plan (CSV)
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
                '#exactExportPlan',
            )
            ?.addEventListener(
                'click',
                exportPreviewCsv,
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

        const openDiscover =
            createDiscoverModal();

        createSidebar(
            app,
            openPlanDrawer,
            openDiscover,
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

        ensureDeveloperDiagnosticsPanel();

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
