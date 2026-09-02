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
 * Requested Fields UI state
 * -----------------------------------------
 *
 * No implicit scrape fields are added.
 *
 * The user explicitly defines every field
 * submitted to RequestedField[].
 */
let requestedFieldSequence =
    1;


const requestedFieldRows = [
    {
        id:
            requestedFieldSequence++,

        name:
            '',

        type:
            'string',

        required:
            true,
    },
];


let scrapeSubmissionInFlight =
    false;


let fieldsPanelElement =
    null;


let fieldsRowsElement =
    null;


let fieldsStatusElement =
    null;


let addFieldButtonElement =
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

                void previewNode(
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
 * Fields to Extract
 * -----------------------------------------
 */

function ensureRequestedFieldsUi() {

    if (
        fieldsPanelElement !== null
    ) {

        return;
    }


    const style =
        document.createElement(
            'style',
        );


    style.id =
        'structure-scrape-fields-styles';


    style.textContent = `
    .scrape-fields-panel {
        margin: 18px 12px 0;
        padding: 18px;
        border: 1px solid #dbe4ef;
        border-radius: 12px;
        background: #ffffff;
    }

    .scrape-fields-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 16px;
    }

    .scrape-fields-title {
        margin: 0;
        font-size: 14px;
        font-weight: 700;
        color: #17233c;
    }

    .scrape-fields-description {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.5;
        color: #7b8aa0;
    }

    .scrape-fields-list {
        display: grid;
        gap: 10px;
    }

    .scrape-field-row {
        display: grid;
        grid-template-columns:
            minmax(0, 1fr)
            120px
            auto
            34px;
        align-items: center;
        gap: 10px;
    }

    .scrape-field-input,
    .scrape-field-type {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        border: 1px solid #d6dfeb;
        border-radius: 8px;
        background: #f8fafc;
        color: #17233c;
        padding: 9px 10px;
        font: inherit;
        font-size: 12px;
        outline: none;
        transition:
            border-color 0.15s ease,
            background 0.15s ease,
            box-shadow 0.15s ease;
    }

    .scrape-field-input:hover,
    .scrape-field-type:hover {
        border-color: #bcc9d9;
        background: #ffffff;
    }

    .scrape-field-input:focus,
    .scrape-field-type:focus {
        border-color: #7c9dcd;
        background: #ffffff;
        box-shadow: 0 0 0 3px rgba(76, 111, 160, 0.08);
    }

    .scrape-field-required {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
        font-size: 12px;
        color: #66758a;
    }

    .scrape-field-required input {
        margin: 0;
        accent-color: #1e4b86;
    }

    .scrape-field-remove {
        width: 34px;
        height: 34px;
        border: 1px solid #dbe4ef;
        border-radius: 8px;
        cursor: pointer;
        background: #ffffff;
        color: #8795a8;
        font-size: 18px;
        line-height: 1;
    }

    .scrape-field-remove:hover:not(:disabled) {
        border-color: #f1b9b9;
        background: #fff7f7;
        color: #d34b4b;
    }

    .scrape-field-remove:disabled {
        opacity: 0.35;
        cursor: default;
    }

    .scrape-fields-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 12px;
    }

    .scrape-add-field {
        border: 1px solid #d6dfeb;
        border-radius: 8px;
        background: #ffffff;
        color: #42526a;
        padding: 7px 11px;
        cursor: pointer;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
    }

    .scrape-add-field:hover {
        background: #f7f9fc;
        border-color: #bcc9d9;
    }

    .scrape-fields-status {
        min-height: 18px;
        margin-top: 12px;
        padding-top: 2px;
        font-size: 12px;
        line-height: 1.5;
        color: #7b8aa0;
    }

    .scrape-fields-status.success {
        color: #23845d;
    }

    .scrape-fields-status.warning {
        color: #a36c16;
    }

    .scrape-fields-status.error {
        color: #c24747;
    }

    @media (max-width: 720px) {
        .scrape-field-row {
            grid-template-columns:
                minmax(0, 1fr)
                105px
                34px;
        }

        .scrape-field-required {
            grid-column: 1 / 3;
        }
    }
`;


    document.head.append(
        style,
    );


    const panel =
        document.createElement(
            'section',
        );


    panel.className =
        'scrape-fields-panel';


    const header =
        document.createElement(
            'div',
        );


    header.className =
        'scrape-fields-header';


    const headingWrapper =
        document.createElement(
            'div',
        );


    const title =
        document.createElement(
            'h3',
        );


    title.className =
        'scrape-fields-title';


    title.textContent =
        'Fields to Extract';


    const description =
        document.createElement(
            'p',
        );


    description.className =
        'scrape-fields-description';


    description.textContent =
        'Define the exact fields the selected pages should return.';


    headingWrapper.append(
        title,
        description,
    );


    header.append(
        headingWrapper,
    );


    fieldsRowsElement =
        document.createElement(
            'div',
        );


    fieldsRowsElement.className =
        'scrape-fields-list';


    const footer =
        document.createElement(
            'div',
        );


    footer.className =
        'scrape-fields-footer';


    addFieldButtonElement =
        document.createElement(
            'button',
        );


    addFieldButtonElement.type =
        'button';


    addFieldButtonElement.className =
        'scrape-add-field';


    addFieldButtonElement.textContent =
        '+ Add Field';


    addFieldButtonElement.addEventListener(
        'click',
        () => {

            requestedFieldRows.push({
                id:
                    requestedFieldSequence++,

                name:
                    '',

                type:
                    'string',

                required:
                    true,
            });


            renderRequestedFields();
        },
    );


    footer.append(
        addFieldButtonElement,
    );


    fieldsStatusElement =
        document.createElement(
            'div',
        );


    fieldsStatusElement.className =
        'scrape-fields-status';


    panel.append(
        header,
        fieldsRowsElement,
        footer,
        fieldsStatusElement,
    );


    /**
     * Place the fields directly after Selected
     * Targets without requiring HTML changes.
     */
    selectedTargetsElement.after(
        panel,
    );


    fieldsPanelElement =
        panel;


    renderRequestedFields();
}


function renderRequestedFields() {

    if (
        fieldsRowsElement === null
    ) {

        return;
    }


    fieldsRowsElement.innerHTML =
        '';


    for (
        const field
        of requestedFieldRows
    ) {

        const row =
            document.createElement(
                'div',
            );


        row.className =
            'scrape-field-row';


        const nameInput =
            document.createElement(
                'input',
            );


        nameInput.type =
            'text';


        nameInput.className =
            'scrape-field-input';


        nameInput.placeholder =
            'Field name';


        nameInput.value =
            field.name;


        nameInput.autocomplete =
            'off';


        nameInput.addEventListener(
            'input',
            () => {

                field.name =
                    nameInput.value;


                clearScrapeSubmissionStatus();

                updateScrapeButtonState();
            },
        );


        const typeSelect =
            document.createElement(
                'select',
            );


        typeSelect.className =
            'scrape-field-type';


        for (
            const type
            of [
                'string',
                'number',
                'boolean',
                'array',
            ]
        ) {

            const option =
                document.createElement(
                    'option',
                );


            option.value =
                type;


            option.textContent =
                type;


            option.selected =
                field.type === type;


            typeSelect.append(
                option,
            );
        }


        typeSelect.addEventListener(
            'change',
            () => {

                field.type =
                    typeSelect.value;


                clearScrapeSubmissionStatus();

                updateScrapeButtonState();
            },
        );


        const requiredLabel =
            document.createElement(
                'label',
            );


        requiredLabel.className =
            'scrape-field-required';


        const requiredInput =
            document.createElement(
                'input',
            );


        requiredInput.type =
            'checkbox';


        requiredInput.checked =
            field.required;


        requiredInput.addEventListener(
            'change',
            () => {

                field.required =
                    requiredInput.checked;


                clearScrapeSubmissionStatus();
            },
        );


        const requiredText =
            document.createElement(
                'span',
            );


        requiredText.textContent =
            'Required';


        requiredLabel.append(
            requiredInput,
            requiredText,
        );


        const removeButton =
            document.createElement(
                'button',
            );


        removeButton.type =
            'button';


        removeButton.className =
            'scrape-field-remove';


        removeButton.textContent =
            '×';


        removeButton.title =
            'Remove field';


        removeButton.disabled =
            requestedFieldRows.length
            === 1;


        removeButton.addEventListener(
            'click',
            () => {

                if (
                    requestedFieldRows.length
                    === 1
                ) {

                    return;
                }


                const index =
                    requestedFieldRows
                        .findIndex(
                            candidate =>
                                candidate.id
                                === field.id,
                        );


                if (
                    index >= 0
                ) {

                    requestedFieldRows.splice(
                        index,
                        1,
                    );
                }


                clearScrapeSubmissionStatus();

                renderRequestedFields();
            },
        );


        row.append(
            nameInput,
            typeSelect,
            requiredLabel,
            removeButton,
        );


        fieldsRowsElement.append(
            row,
        );
    }


    updateScrapeButtonState();
}


function getRequestedFieldsForSubmission() {

    if (
        requestedFieldRows.length
        === 0
    ) {

        throw new Error(
            'Add at least one field to extract.',
        );
    }


    const seenNames =
        new Set();


    return requestedFieldRows.map(
        (
            field,
            index,
        ) => {

            const name =
                field.name.trim();


            if (
                name.length === 0
            ) {

                throw new Error(
                    `Field ${index + 1} needs a name.`,
                );
            }


            const normalizedName =
                name.toLowerCase();


            if (
                seenNames.has(
                    normalizedName,
                )
            ) {

                throw new Error(
                    `Duplicate field name: ${name}`,
                );
            }


            seenNames.add(
                normalizedName,
            );


            return {
                name,

                type:
                    field.type,

                required:
                    field.required,
            };
        },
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
        || targets.length === 0
        || !requestedFieldsAreValid();
}


function setScrapeSubmissionStatus(
    message,
    kind = '',
) {

    if (
        fieldsStatusElement === null
    ) {

        return;
    }


    fieldsStatusElement.textContent =
        message;


    fieldsStatusElement.className =
        'scrape-fields-status'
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


    if (
        addFieldButtonElement
        !== null
    ) {

        addFieldButtonElement.disabled =
            loading;
    }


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
                    : 'Check the requested fields.',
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


ensureRequestedFieldsUi();
ensurePreviewUi();
indexStructureTree();
refresh();