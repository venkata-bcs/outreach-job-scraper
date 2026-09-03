import {
    createHash,
} from 'node:crypto';

import {
    load,
    type Cheerio,
    type CheerioAPI,
} from 'cheerio';

import type {
    Element,
} from 'domhandler';

import {
    parse as parseDomain,
} from 'tldts';

import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    NavigationEvidence,
} from '../core/contracts/structure/navigation-evidence.js';

import type {
    StructureNode,
} from '../core/contracts/structure/structure-node.js';

import type {
    StructureTree,
} from '../core/contracts/structure/structure-tree.js';

import type {
    DiscoveryCompleteness,
    DiscoveryTruncationReason,
} from '../core/contracts/structure/discovery-completeness.js';


export type SiteStructureDiscoveryOptions = {

    /**
     * Maximum hierarchy depth that browser-page
     * recursion may explore.
     *
     * Root page = depth 0.
     *
     * This is a safety limit, not an assumption
     * about website structure.
     */
    maxDepth?:
        number;

    /**
     * Maximum number of pages that may be rendered
     * during one structure-discovery run.
     *
     * The root page counts as one rendered page.
     */
    maxPages?:
        number;

    /**
     * Maximum total StructureNodes returned,
     * including the root.
     */
    maxNodes?:
        number;

        /**
     * Maximum number of retained URLs belonging
     * to the same structural URL family beneath
     * one parent node.
     *
     * This is only a discovery safety bound.
     *
     * It does not assume anything about the
     * website's domain or business semantics.
     */
    maxUrlFamilyMembersPerParent?:
        number;

    minConfidence?:
        number;
};


type ResolvedOptions = {

    maxDepth:
        number;

    maxPages:
        number;

    maxNodes:
        number;

    maxUrlFamilyMembersPerParent:
        number;

    minConfidence:
        number;
};


const DEFAULT_OPTIONS:
    ResolvedOptions = {

        /**
         * Safety defaults only.
         *
         * They can be changed by runtime policy
         * without changing discovery semantics.
         */
        maxDepth:
            4,

        maxPages:
            50,

        maxNodes:
            200,

        /**
         * Retain a representative sample from one
         * repeated structural URL family without
         * allowing it to monopolize discovery.
         *
         * Runtime policy may override this.
         */
        maxUrlFamilyMembersPerParent:
            8,

        minConfidence:
            0.45,
    };


type DiscoveryBudget = {

    nodeCount:
        number;

    scrapeableCount:
        number;

        /**
     * Number of retained members from each
     * structural URL family under each parent.
     *
     * Key =
     *
     * parent node identity
     * +
     * structural URL-family signature
     */
    urlFamilyCounts:
        Map<string, number>;

    stopped:
        boolean;

    /**
     * Tracking for why discovery stopped or was limited.
     *
     * Reasons are accumulated during discovery to build
     * completeness diagnostics.
     */
    truncationReasons:
        DiscoveryTruncationReason[];

    /**
     * Count of URLs suppressed by URL-family limiting.
     *
     * This is tracked to include in diagnostics without
     * maintaining a full list of suppressed URLs.
     */
    suppressedFamilyUrls:
        number;

    /**
     * Whether maxDepth was reached during traversal.
     *
     * Set to true if any page was skipped because
     * node.depth >= maxDepth.
     */
    depthLimitReached:
        boolean;

    /**
     * Whether maxPages was reached during traversal.
     *
     * Set to true if rendering was stopped due to
     * pageRenderCount >= maxPages.
     */
    pageLimitReached:
        boolean;

    /**
     * Whether maxNodes was reached during traversal.
     *
     * Set to true if node addition was stopped due to
     * nodeCount >= maxNodes.
     */
    nodeLimitReached:
        boolean;
};


type RegionKind =
    | 'SEMANTIC_NAVIGATION'
    | 'HEADER_FALLBACK'
    | 'MAIN_CONTENT';


/**
 * Discover generic navigable website structure
 * from an already-existing BrowserRenderer.
 *
 * IMPORTANT:
 *
 * This discoverer has no knowledge of:
 *
 * - ecommerce
 * - products
 * - categories
 * - brands
 * - articles
 * - documentation
 * - marketplaces
 * - specific websites
 * - specific URL routes
 * - framework-specific selectors
 *
 * It uses only generic rendered DOM/navigation
 * evidence.
 */
export class SiteStructureDiscoverer {

    private readonly renderer:
        BrowserRenderer;


    private readonly options:
        ResolvedOptions;


    constructor(
        renderer:
            BrowserRenderer,

        options:
            SiteStructureDiscoveryOptions = {},
    ) {

        this.renderer =
            renderer;


        this.options = {

            ...DEFAULT_OPTIONS,

            ...options,
        };


        this.validateOptions();
    }


    async discover(
        startUrl:
            string,
    ): Promise<StructureTree> {

        this.assertHttpUrl(
            startUrl,
        );


        /**
         * This is the real Agentic Loop browser
         * renderer.
         *
         * No mock HTML is used here.
         */
        const renderedPage =
            await this.renderer.render(
                startUrl,
                {
                    requireNormalContent:
                        true,
                },
            );


        const finalUrl =
            this.normalizeNavigableUrl(
                renderedPage.finalUrl,
                renderedPage.finalUrl,
            );


        if (
            finalUrl === null
        ) {

            throw new Error(
                'Rendered page did not produce a valid HTTP(S) final URL.',
            );
        }


        const $ =
            load(
                renderedPage.html,
            );


        const rootId =
            this.createNodeId(
                finalUrl,
            );


        const discoveredUrls =
            new Set<string>([
                finalUrl,
            ]);


        const budget:
            DiscoveryBudget = {

                nodeCount:
                    1,

                scrapeableCount:
                    1,

                urlFamilyCounts:
                    new Map(),

                stopped:
                    false,

                truncationReasons:
                    [],

                suppressedFamilyUrls:
                    0,

                depthLimitReached:
                    false,

                pageLimitReached:
                    false,

                nodeLimitReached:
                    false,
            };


        const children =
            this.discoverNavigationChildren(
                $,
                finalUrl,
                rootId,
                discoveredUrls,
                budget,
            );


        const root:
            StructureNode = {

                id:
                    rootId,

                /**
                 * "Home" is only the generic UI/root
                 * description.
                 *
                 * It is not inferred from website
                 * business semantics.
                 */
                label:
                    'Home',

                url:
                    finalUrl,

                scrapeable:
                    true,

                depth:
                    0,

                parentId:
                    null,

                evidence: [
                    {
                        type:
                            'PARENT_CHILD_LINK_RELATION',

                        score:
                            1,

                        detail:
                            'Root page supplied to website structure discovery.',
                    },
                ],

                confidence:
                    1,

                children,
            };

            await this.expandRecursively(
                root,
                finalUrl,
                discoveredUrls,
                budget,
            );

        /**
         * Build truncation reasons list based on what
         * was encountered during discovery.
         */
        if (
            budget.depthLimitReached
        ) {

            budget.truncationReasons.push(
                {
                    type:
                        'DEPTH_LIMIT_REACHED',

                    limit:
                        this.options.maxDepth,
                },
            );
        }


        if (
            budget.pageLimitReached
        ) {

            budget.truncationReasons.push(
                {
                    type:
                        'PAGE_RENDER_LIMIT_REACHED',

                    limit:
                        this.options.maxPages,
                },
            );
        }


        if (
            budget.nodeLimitReached
        ) {

            budget.truncationReasons.push(
                {
                    type:
                        'NODE_LIMIT_REACHED',

                    limit:
                        this.options.maxNodes,
                },
            );
        }


        if (
            budget.suppressedFamilyUrls > 0
        ) {

            budget.truncationReasons.push(
                {
                    type:
                        'URL_FAMILY_LIMIT_REACHED',

                    limit:
                        this.options
                            .maxUrlFamilyMembersPerParent,

                    suppressedCount:
                        budget.suppressedFamilyUrls,
                },
            );
        }


        /**
         * Build completeness diagnostics.
         *
         * If no truncation reasons were recorded, discovery
         * is complete. Otherwise, it was bounded by safety limits.
         */
        const completeness:
            DiscoveryCompleteness =
            budget.truncationReasons.length
            === 0
                ? {
                    status:
                        'COMPLETE',
                }
                : {
                    status:
                        'TRUNCATED',

                    reasons:
                        budget
                            .truncationReasons,
                };


        return {

            startUrl:
                finalUrl,

            root,

            nodeCount:
                budget.nodeCount,

            scrapeableCount:
                budget.scrapeableCount,

            completeness,
        };
    }

    private async expandRecursively(
    root:
        StructureNode,

    siteBoundaryUrl:
        string,

    discoveredUrls:
        Set<string>,

    budget:
        DiscoveryBudget,
): Promise<void> {

    /**
     * maxDepth = 0 means:
     *
     * - render the root page
     * - discover structure already exposed there
     * - do not recursively render child pages
     */
    if (
        this.options.maxDepth === 0
        || this.options.maxPages <= 1
        || budget.stopped
        || budget.nodeCount
            >= this.options.maxNodes
    ) {

        const hasRecursiveTarget =
            root.children.some(
                child =>
                    child.scrapeable
                    && child.url !== undefined,
            );


        if (
            hasRecursiveTarget
            && this.options.maxDepth === 0
        ) {

            budget.depthLimitReached =
                true;
        }


        if (
            hasRecursiveTarget
            && this.options.maxPages <= 1
        ) {

            budget.pageLimitReached =
                true;
        }


        if (
            hasRecursiveTarget
            && (
                budget.stopped
                || budget.nodeCount
                    >= this.options.maxNodes
            )
        ) {

            budget.nodeLimitReached =
                true;
        }


        return;
    }


    /**
     * discoveredUrls and visitedPageUrls serve
     * different purposes.
     *
     * discoveredUrls:
     *     Has this URL already become part of the
     *     discovered structure?
     *
     * visitedPageUrls:
     *     Has a browser-render attempt already been
     *     made for this URL?
     */
    const visitedPageUrls =
        new Set<string>([
            siteBoundaryUrl,
        ]);


    /**
     * Branch host affinity tracking.
     *
     * Each node at depth >= 1 has an associated branch host
     * that governs whether it can be recursively rendered.
     *
     * - Root's direct children (depth 1) establish their own
     *   branch host from their URL hostname.
     * - Descendants inherit their parent's branch host.
     *
     * Cross-host links can appear in the tree but cannot be
     * recursively expanded, preventing traversal from freely
     * migrating across sibling hosts under the same
     * registrable domain.
     */
    const rootHost =
        new URL(
            siteBoundaryUrl,
        ).hostname.toLowerCase();


    const branchHosts =
        new Map<string, string>();


    for (
        const child
        of root.children
    ) {

        let host =
            rootHost;


        if (
            child.url !== undefined
        ) {

            try {

                host =
                    new URL(
                        child.url,
                    ).hostname.toLowerCase();

            } catch {

                /**
                 * Invalid URL falls back to root host.
                 */
            }
        }


        branchHosts.set(
            child.id,
            host,
        );
    }


    /**
     * Breadth-first queue.
     *
     * Start with first-level nodes. Existing nested
     * DOM children are added only after their parent
     * reaches the front of the queue, preserving BFS.
     */
    const queue:
        StructureNode[] = [
            ...root.children,
        ];


    let queueIndex =
        0;


    /**
     * The root page was already rendered by
     * discover(), so it consumes page 1.
     *
     * This counter intentionally bounds renderer
     * calls, including failed child-page attempts.
     */
    let pageRenderCount =
        1;


    while (
        queueIndex
        < queue.length
    ) {

        if (
            budget.stopped
            || budget.nodeCount
                >= this.options.maxNodes
            || pageRenderCount
                >= this.options.maxPages
        ) {

            /**
             * Record which limits were reached
             * to build completeness diagnostics.
             */
            if (
                budget.nodeCount
                >= this.options.maxNodes
            ) {

                budget.nodeLimitReached =
                    true;
            }


            if (
                pageRenderCount
                >= this.options.maxPages
            ) {

                budget.pageLimitReached =
                    true;
            }


            break;
        }


        const node =
            queue[
                queueIndex
            ];


        queueIndex +=
            1;


        if (
            node === undefined
        ) {

            continue;
        }


        /**
         * A structural node may theoretically have
         * no URL while still owning useful children.
         *
         * Therefore inability to render this node
         * must not automatically discard descendants.
         */
        const nodeBranchHost =
            branchHosts.get(
                node.id,
            )
            ?? rootHost;


        let nodeHostMatchesBranch =
            false;


        if (
            node.url !== undefined
        ) {

            try {

                const nodeUrlHost =
                    new URL(
                        node.url,
                    ).hostname.toLowerCase();


                nodeHostMatchesBranch =
                    nodeUrlHost
                    === nodeBranchHost;

            } catch {

                /**
                 * Invalid URL cannot match branch host.
                 */
            }
        }


        const depthAllowsRender =
            node.depth
            <= this.options.maxDepth;


        /**
         * Reaching the configured recursive depth boundary means
         * discovery is bounded at this branch, even though the node
         * at the boundary itself is still allowed to render.
         *
         * This changes diagnostics only; rendering semantics remain
         * exactly the same as before.
         */
        if (
            node.scrapeable
            && node.url !== undefined
            && nodeHostMatchesBranch
            && node.depth
                > this.options.maxDepth
        ) {

            budget.depthLimitReached =
                true;
        }


        const canRenderNode =
            node.scrapeable
            && node.url !== undefined
            && depthAllowsRender
            && nodeHostMatchesBranch;


        if (
            canRenderNode
        ) {

            const requestedUrl =
                this.normalizeNavigableUrl(
                    node.url!,
                    node.url!,
                );


            /**
             * Re-check the original site boundary
             * before every browser render.
             *
             * This is deliberately independent from
             * the current page so recursion cannot
             * gradually migrate onto another site.
             */
            if (
                requestedUrl !== null
                && this.isSameSite(
                    siteBoundaryUrl,
                    requestedUrl,
                )
                && !visitedPageUrls.has(
                    requestedUrl,
                )
            ) {

                /**
                 * Mark before rendering so a failing
                 * page is not repeatedly attempted if
                 * encountered again.
                 */
                visitedPageUrls.add(
                    requestedUrl,
                );


                pageRenderCount +=
                    1;


                /**
                 * Record that the configured page-render boundary
                 * has been reached. The current render is still
                 * allowed; this only reports that discovery operated
                 * at its configured bound.
                 */
                if (
                    pageRenderCount
                    >= this.options.maxPages
                ) {

                    budget.pageLimitReached =
                        true;
                }


try {

    const renderedPage =
        await this.renderer.render(
            requestedUrl,
            {
                requireNormalContent:
                    true,
            },
        );


    const finalUrl =
        this.normalizeNavigableUrl(
            renderedPage.finalUrl,
            renderedPage.finalUrl,
        );


    /**
     * Critical redirect boundary.
     *
     * A same-site URL may redirect to
     * another origin/site. The browser
     * renderer may have followed that
     * redirect, but structure discovery
     * must never continue traversal from
     * the resulting external page.
     *
     * Additionally, redirects must respect branch
     * host affinity. A redirect to a sibling host
     * stops recursive traversal.
     */
    let finalUrlMatchesBranchHost =
        false;


    if (
        finalUrl !== null
    ) {

        try {

            const finalHost =
                new URL(
                    finalUrl,
                ).hostname.toLowerCase();


            finalUrlMatchesBranchHost =
                finalHost
                === nodeBranchHost;

        } catch {

            /**
             * Invalid URL cannot match branch host.
             */
        }
    }


    if (
        finalUrl !== null
        && this.isSameSite(
            siteBoundaryUrl,
            finalUrl,
        )
        && finalUrlMatchesBranchHost
    ) {

        const redirected =
            !this.urlsEqual(
                requestedUrl,
                finalUrl,
            );


        const finalUrlAlreadyVisited =
            redirected
            && visitedPageUrls.has(
                finalUrl,
            );


        const finalUrlAlreadyDiscovered =
            redirected
            && discoveredUrls.has(
                finalUrl,
            );


        visitedPageUrls.add(
            finalUrl,
        );


        discoveredUrls.add(
            finalUrl,
        );


        if (
            !finalUrlAlreadyVisited
            && !finalUrlAlreadyDiscovered
            && !budget.stopped
            && budget.nodeCount
                < this.options.maxNodes
        ) {

            const $ =
                load(
                    renderedPage.html,
                );


            const discoveredChildren =
                this.discoverRecursivePageChildren(
                    $,
                    node,
                    finalUrl,
                    discoveredUrls,
                    budget,
                    branchHosts,
                    nodeBranchHost,
                );


            if (
                discoveredChildren.length
                > 0
            ) {

                node.children = [

                    ...node.children,

                    ...discoveredChildren,
                ];
            }
        }
    }

} catch {

    /**
     * Child-page rendering is optional
     * enrichment of an already-discovered
     * structure node.
     *
     * A timeout/navigation/render failure
     * must not destroy the valid node or
     * abort discovery of sibling pages.
     *
     * Root rendering still fails normally
     * because it occurs outside this loop.
     */
}
            }
        }


        /**
         * Add children after processing this node.
         *
         * Because root siblings were already placed
         * in the queue first, this preserves
         * breadth-first traversal:
         *
         * A, B, C, A1, A2, B1...
         */
        queue.push(
            ...node.children,
        );
    }
}

            private discoverRecursivePageChildren(
                $:
                    CheerioAPI,

                parentNode:
                    StructureNode,

                pageUrl:
                    string,

                discoveredUrls:
                    Set<string>,

                budget:
                    DiscoveryBudget,

                branchHosts:
                    Map<string, string>,

                parentBranchHost:
                    string,
            ): StructureNode[] {

                /**
                 * Recursive page discovery is transactional.
                 *
                 * Candidates must not mutate the global URL
                 * registry or global node budget until their
                 * parent-child relationship has been accepted.
                 */
                const pageDiscoveredUrls =
                    new Set<string>(
                        discoveredUrls,
                    );


                const pageBudget:
                    DiscoveryBudget = {

                        nodeCount:
                            budget.nodeCount,

                        scrapeableCount:
                            budget.scrapeableCount,

                    /**
                     * Candidate discovery receives a copy.
                     *
                     * Therefore rejected parent relationships
                     * cannot permanently consume global
                     * URL-family capacity.
                     */
                    urlFamilyCounts:
                        new Map(
                            budget.urlFamilyCounts,
                    ),

                        stopped:
                            false,

                        truncationReasons:
                            [],

                        suppressedFamilyUrls:
                            0,

                        depthLimitReached:
                            budget.depthLimitReached,

                        pageLimitReached:
                            budget.pageLimitReached,

                        nodeLimitReached:
                            budget.nodeLimitReached,
                    };


                const candidateDepth =
                    parentNode.depth + 1;


                /**
                 * Main-content evidence is evaluated first.
                 *
                 * This is deliberate:
                 *
                 * If the same URL exists both in global
                 * navigation and inside meaningful page
                 * content, the stronger content relationship
                 * should win instead of whichever DOM region
                 * happened to be processed first.
                 */
                const mainContentCandidates =
                    this.discoverMainContentChildren(
                        $,
                        pageUrl,
                        parentNode.id,
                        candidateDepth,
                        pageDiscoveredUrls,
                        pageBudget,
                    );


                const navigationCandidates =
                    pageBudget.stopped
                        ? []
                        : this.discoverNavigationChildren(
                            $,
                            pageUrl,
                            parentNode.id,
                            pageDiscoveredUrls,
                            pageBudget,
                            candidateDepth,
                        );


                const candidates = [

                    ...mainContentCandidates,

                    ...navigationCandidates,
                ];


                const acceptedCandidates =
                    candidates.filter(
                        candidate =>
                            this.isStrongRecursiveRelationship(
                                parentNode,
                                candidate,
                            ),
                    );


                /**
                 * maxDepth bounds recursive page exploration, not the
                 * visibility of already-discovered structural nodes.
                 *
                 * If this rendered page produced accepted structural
                 * descendants beyond the configured recursive depth,
                 * those descendants may remain in the tree, but their
                 * pages cannot be recursively explored. That is direct
                 * evidence that discovery is depth-truncated.
                 */
                if (
                    candidateDepth
                    > this.options.maxDepth
                    && acceptedCandidates.length > 0
                ) {

                    pageBudget.depthLimitReached =
                        true;
                }


                /**
                 * Candidate discovery is transactional for URLs,
                 * node counts and family reservations, but diagnostic
                 * facts must survive the temporary page budget.
                 *
                 * Only diagnostic state is propagated here.
                 */
                budget.suppressedFamilyUrls +=
                    pageBudget.suppressedFamilyUrls;


                budget.depthLimitReached =
                    budget.depthLimitReached
                    || pageBudget.depthLimitReached;


                budget.pageLimitReached =
                    budget.pageLimitReached
                    || pageBudget.pageLimitReached;


                budget.nodeLimitReached =
                    budget.nodeLimitReached
                    || pageBudget.nodeLimitReached;


                return this.commitRecursiveCandidates(
                    acceptedCandidates,
                    discoveredUrls,
                    budget,
                    branchHosts,
                    parentBranchHost,
                );
            }

            private isStrongRecursiveRelationship(
                parentNode:
                    StructureNode,

                candidate:
                    StructureNode,
            ): boolean {

                if (
                    parentNode.url === undefined
                    || candidate.url === undefined
                ) {

                    return false;
                }


                const hasHeadingRelationship =
                    candidate.evidence.some(
                        evidence =>
                            evidence.type
                            === 'HEADING_LINK_GROUP',
                    );


                /**
                 * A heading-associated link inside principal
                 * page content is strong evidence that the
                 * destination is structurally related to the
                 * currently rendered page.
                 */
                if (
                    hasHeadingRelationship
                ) {

                    return true;
                }


                const hasSemanticNavigation =
                    candidate.evidence.some(
                        evidence =>
                            evidence.type
                            === 'SEMANTIC_NAVIGATION',
                    );


                /**
                 * Main-content repeated-card/group evidence
                 * currently carries score 0.3.
                 *
                 * Semantic navigation uses its own weaker
                 * repeated-group score, so this distinguishes
                 * meaningful content groups without knowing
                 * anything about the website's business domain.
                 */
                const hasStrongRepeatedContentRelationship =
                    !hasSemanticNavigation
                    && candidate.evidence.some(
                        evidence =>
                            evidence.type
                                === 'REPEATED_NAVIGATION_GROUP'
                            && evidence.score
                                >= 0.3,
                    );


                if (
                    hasStrongRepeatedContentRelationship
                ) {

                    return true;
                }


                /**
                 * Navigation-only candidates require structural
                 * URL locality before being interpreted as
                 * descendants of the current page.
                 *
                 * Being linked from <nav> alone is NOT enough.
                 */
                if (
                    this.hasHierarchicalUrlRelationship(
                        parentNode.url,
                        candidate.url,
                    )
                ) {

                    const hasSupportingStructure =
                        candidate.evidence.some(
                            evidence =>
                                evidence.type
                                    === 'SEMANTIC_NAVIGATION'
                                || evidence.type
                                    === 'LIST_NESTING'
                                || evidence.type
                                    === 'ARIA_RELATION'
                                || evidence.type
                                    === 'PARENT_CHILD_LINK_RELATION'
                                || evidence.type
                                    === 'REPEATED_NAVIGATION_GROUP',
                        );


                    return hasSupportingStructure;
                }


                return false;
            }


            private hasHierarchicalUrlRelationship(
                parentUrl:
                    string,

                candidateUrl:
                    string,
            ): boolean {

                let parent:
                    URL;

                let candidate:
                    URL;


                try {

                    parent =
                        new URL(
                            parentUrl,
                        );


                    candidate =
                        new URL(
                            candidateUrl,
                        );

                } catch {

                    return false;
                }


                /**
                 * URL hierarchy evidence is intentionally
                 * conservative across hosts.
                 *
                 * Cross-host relationships can still be accepted
                 * through strong main-content evidence, but path
                 * ancestry itself is only meaningful when both
                 * URLs use the same hostname.
                 */
                if (
                    parent.hostname.toLowerCase()
                    !== candidate.hostname.toLowerCase()
                ) {

                    return false;
                }


                const parentSegments =
                    this.getPathSegments(
                        parent.pathname,
                    );


                const candidateSegments =
                    this.getPathSegments(
                        candidate.pathname,
                    );


                /**
                 * Root pages provide no useful path ancestry.
                 *
                 * Without this rule:
                 *
                 * /
                 *
                 * would appear to be the parent of every URL
                 * on the hostname.
                 */
                if (
                    parentSegments.length === 0
                ) {

                    return false;
                }


                const parentEndsWithSlash =
                    parent.pathname.endsWith(
                        '/',
                    );


                const parentLastSegment =
                    parentSegments[
                        parentSegments.length - 1
                    ];


                /**
                 * A filename-like final component is treated as
                 * a page inside its containing path.
                 *
                 * Example:
                 *
                 * /section/index.html
                 * /section/details.html
                 *
                 * This uses only URL shape, never route names.
                 */
                const parentLooksFileLike =
                    !parentEndsWithSlash
                    && parentLastSegment !== undefined
                    && parentLastSegment.includes(
                        '.',
                    );


                const parentBaseSegments =
                    parentLooksFileLike
                        ? parentSegments.slice(
                            0,
                            -1,
                        )
                        : parentSegments;


                if (
                    parentBaseSegments.length === 0
                ) {

                    return false;
                }


                if (
                    candidateSegments.length
                    < parentBaseSegments.length
                ) {

                    return false;
                }


                for (
                    let index = 0;
                    index < parentBaseSegments.length;
                    index += 1
                ) {

                    if (
                        parentBaseSegments[
                            index
                        ]
                        !== candidateSegments[
                            index
                        ]
                    ) {

                        return false;
                    }
                }


                /**
                 * Identical path with only a different query
                 * string is not treated as hierarchy evidence.
                 */
                if (
                    parent.pathname
                    === candidate.pathname
                ) {

                    return false;
                }


                return true;
            }

            private getPathSegments(
                pathname:
                    string,
            ): string[] {

                return pathname
                    .split(
                        '/',
                    )
                    .filter(
                        segment =>
                            segment.length > 0,
                    )
                    .map(
                        segment => {

                            try {

                                return decodeURIComponent(
                                    segment,
                                );

                            } catch {

                                return segment;
                            }
                        },
                    );
            }

            private commitRecursiveCandidates(
                candidates:
                    readonly StructureNode[],

                discoveredUrls:
                    Set<string>,

                budget:
                    DiscoveryBudget,

                branchHosts:
                    Map<string, string>,

                parentBranchHost:
                    string,
            ): StructureNode[] {

                const committed:
                    StructureNode[] = [];


                for (
                    const candidate
                    of candidates
                ) {

                    if (
                        budget.stopped
                    ) {

                        break;
                    }


                    const committedCandidate =
                        this.commitRecursiveCandidate(
                            candidate,
                            discoveredUrls,
                            budget,
                            branchHosts,
                            parentBranchHost,
                        );


                    if (
                        committedCandidate !== null
                    ) {

                        committed.push(
                            committedCandidate,
                        );
                    }
                }


                return committed;
            }

            private commitRecursiveCandidate(
                candidate:
                    StructureNode,

                discoveredUrls:
                    Set<string>,

                budget:
                    DiscoveryBudget,

                branchHosts:
                    Map<string, string>,

                parentBranchHost:
                    string,
            ): StructureNode | null {

                if (
                    budget.stopped
                ) {

                    return null;
                }


                if (
                    candidate.url !== undefined
                    && discoveredUrls.has(
                        candidate.url,
                    )
                ) {

                    return null;
                }


                if (
                    budget.nodeCount
                    >= this.options.maxNodes
                ) {

                    budget.nodeLimitReached =
                        true;


                    budget.stopped =
                        true;


                    return null;
                }


                if (
                    candidate.url !== undefined
                ) {

                    if (
                        !this.tryReserveUrlFamily(
                            candidate.parentId,
                            candidate.url,
                            budget,
                        )
                    ) {

                        return null;
                    }


                    discoveredUrls.add(
                        candidate.url,
                    );
                }


                /**
                 * Record this node's branch host.
                 *
                 * Children inherit their parent's branch host,
                 * ensuring recursive traversal remains host-affine.
                 */
                branchHosts.set(
                    candidate.id,
                    parentBranchHost,
                );


                budget.nodeCount +=
                    1;


                if (
                    candidate.scrapeable
                    && candidate.url !== undefined
                ) {

                    budget.scrapeableCount +=
                        1;
                }


                const committedChildren:
                    StructureNode[] = [];


                for (
                    const child
                    of candidate.children
                ) {

                    const committedChild =
                        this.commitRecursiveCandidate(
                            child,
                            discoveredUrls,
                            budget,
                            branchHosts,
                            parentBranchHost,
                        );


                    if (
                        committedChild !== null
                    ) {

                        committedChildren.push(
                            committedChild,
                        );
                    }


                    if (
                        budget.stopped
                    ) {

                        break;
                    }
                }


                candidate.children =
                    committedChildren;


                return candidate;
            }

private discoverNavigationChildren(
    $:
        CheerioAPI,

    pageUrl:
        string,

    parentId:
        string,

    discoveredUrls:
        Set<string>,

    budget:
        DiscoveryBudget,

    depth:
        number = 1,
): StructureNode[] {

        const children:
            StructureNode[] = [];


        /**
         * Prefer explicit semantic navigation
         * regions when the page provides them.
         *
         * Nested navigation regions are ignored here
         * because their parent navigation region will
         * already be traversed.
         *
         * Footer navigation is intentionally excluded
         * from this primary structure pass because it
         * frequently contains legal/social/support
         * utility navigation rather than the page's
         * principal navigational hierarchy.
         *
         * "footer" is generic semantic HTML evidence,
         * not a website-specific selector.
         */
        const semanticRegions =
            $(
                'nav, [role="navigation"]',
            )
                .filter(
                    (
                        _,
                        element,
                    ) => {

                        const candidate =
                            $(
                                element,
                            );


                        if (
                            candidate
                                .parents(
                                    'footer',
                                )
                                .length > 0
                        ) {

                            return false;
                        }


                        return (
                            candidate
                                .parents(
                                    'nav, [role="navigation"]',
                                )
                                .length === 0
                        );
                    },
                );


if (
    semanticRegions.length > 0
) {

    semanticRegions.each(
        (
            _,
            region,
        ) => {

            if (
                budget.stopped
            ) {

                return false;
            }


children.push(
    ...this.extractRegion(
        $,
        $(
            region,
        ),
        pageUrl,
        parentId,
        depth,
        'SEMANTIC_NAVIGATION',
        discoveredUrls,
        budget,
    ),
);


            return undefined;
        },
    );


    /**
     * Semantic navigation is strong evidence,
     * but merely having a <nav> element does
     * not prove that it contains useful site
     * structure.
     *
     * Only stop discovery when it actually
     * produced usable navigation nodes.
     */
    if (
        children.length > 0
        || budget.stopped
    ) {

        return children;
    }
}


        /**
         * Generic fallback:
         *
         * Some websites do not use <nav> or
         * role="navigation", but still expose their
         * principal links in <header>.
         *
         * We use this only when semantic navigation
         * was absent.
         */
        const headerRegions =
            $(
                'header',
            )
                .filter(
                    (
                        _,
                        element,
                    ) =>
                        $(
                            element,
                        )
                            .parents(
                                'footer',
                            )
                            .length === 0,
                );


        headerRegions.each(
            (
                _,
                region,
            ) => {

                if (
                    budget.stopped
                ) {

                    return false;
                }
                


                children.push(
                    ...this.extractRegion(
                        $,
                        $(
                            region,
                        ),
                        pageUrl,
                        parentId,
                        depth,
                        'HEADER_FALLBACK',
                        discoveredUrls,
                        budget,
                    ),
                );


                return undefined;
            },
        );
        


        /**
 * A header is only structural evidence.
 *
 * If it actually produced useful navigation
 * nodes, keep them.
 *
 * If it produced nothing, continue into the
 * generic main-content discovery pass.
 */
if (
    children.length > 0
    || budget.stopped
) {

    return children;
}


children.push(
    ...this.discoverMainContentChildren(
        $,
        pageUrl,
        parentId,
        depth,
        discoveredUrls,
        budget,
    ),
);


return children;
    }

    private discoverMainContentChildren(
    $:
        CheerioAPI,

    pageUrl:
        string,

    parentId:
        string,

    depth:
        number,

    discoveredUrls:
        Set<string>,

    budget:
        DiscoveryBudget,
): StructureNode[] {

    const nodes:
        StructureNode[] = [];


    /**
     * Prefer semantic main-content containers.
     *
     * If the website does not use <main> or
     * role="main", fall back to <body>.
     */
    let contentRegions =
        $(
            'main, [role="main"]',
        )
            .filter(
                (
                    _,
                    element,
                ) =>
                    $(
                        element,
                    )
                        .parents(
                            'main, [role="main"]',
                        )
                        .length === 0,
            );


    if (
        contentRegions.length === 0
    ) {

        contentRegions =
            $(
                'body',
            );
    }


    contentRegions.each(
        (
            _,
            regionElement,
        ) => {

            if (
                budget.stopped
            ) {

                return false;
            }


            const region =
                $(
                    regionElement,
                );


            /**
             * Inspect real links in the principal
             * content area.
             *
             * Links already belonging to nav/header/
             * footer regions are excluded because
             * those regions have their own discovery
             * passes.
             */
            const anchors =
                region
                    .find(
                        'a[href]',
                    )
                    .filter(
                        (
                            __,
                            anchorElement,
                        ) => {

                            const anchor =
                                $(
                                    anchorElement,
                                );


                            return (
                                anchor
                                    .parents(
                                        'nav, [role="navigation"], header, footer',
                                    )
                                    .length === 0
                            );
                        },
                    );


            anchors.each(
                (
                    __,
                    anchorElement,
                ) => {

                    if (
                        budget.stopped
                    ) {

                        return false;
                    }


                    const anchor =
                        $(
                            anchorElement,
                        );


                    const additionalEvidence =
                        this.createMainContentEvidence(
                            $,
                            anchor,
                            region,
                        );


                    /**
                     * Merely existing inside main
                     * content is not enough.
                     *
                     * Require additional structural
                     * evidence so ordinary inline
                     * hyperlinks do not flood the
                     * structure tree.
                     */
                    if (
                        additionalEvidence.length
                        === 0
                    ) {

                        return undefined;
                    }


                    const node =
                        this.createNodeFromAnchor(
                            $,
                            anchor,
                            pageUrl,
                            parentId,
                            depth,
                            'MAIN_CONTENT',
                            false,
                            anchors.length,
                            discoveredUrls,
                            budget,
                            additionalEvidence,
                        );


                    if (
                        node !== null
                    ) {

                        nodes.push(
                            node,
                        );
                    }


                    return undefined;
                },
            );


            return undefined;
        },
    );


    return nodes;
}

private createMainContentEvidence(
    $:
        CheerioAPI,

    anchor:
        Cheerio<Element>,

    contentRegion:
        Cheerio<Element>,
): NavigationEvidence[] {

    const evidence:
        NavigationEvidence[] = [];


    /**
     * Heading-associated links are strong generic
     * structural evidence.
     *
     * Examples:
     *
     * <a><h2>...</h2></a>
     *
     * <h2><a>...</a></h2>
     */
    if (
        anchor
            .find(
                'h1, h2, h3, h4, h5, h6, [role="heading"]',
            )
            .length > 0
        || anchor
            .parents(
                'h1, h2, h3, h4, h5, h6, [role="heading"]',
            )
            .length > 0
    ) {

        evidence.push({

            type:
                'HEADING_LINK_GROUP',

            score:
                0.3,

            detail:
                'Link is structurally associated with a heading.',
        });
    }


    /**
     * Lists can represent generic content/navigation
     * groupings outside a traditional <nav>.
     */
    if (
        anchor
            .parents(
                'ul, ol, [role="list"]',
            )
            .length > 0
    ) {

        evidence.push({

            type:
                'LIST_NESTING',

            score:
                0.2,

            detail:
                'Link participates in a structured content list.',
        });
    }


    /**
     * Repeated sibling structures can represent
     * cards, tiles, resource groups or other
     * navigable collections.
     */
    if (
        this.hasRepeatedSiblingLinkStructure(
            $,
            anchor,
            contentRegion,
        )
    ) {

        evidence.push({

            type:
                'REPEATED_NAVIGATION_GROUP',

            score:
                0.3,

            detail:
                'Link belongs to a repeated sibling link structure.',
        });
    }


    if (
        anchor.is(
            '[aria-expanded], [aria-controls], [role="menuitem"]',
        )
        || anchor
            .parents(
                '[role="menu"], [role="menubar"], [role="group"]',
            )
            .length > 0
    ) {

        evidence.push({

            type:
                'ARIA_RELATION',

            score:
                0.1,

            detail:
                'ARIA structure supports a navigational relationship.',
        });
    }


    return evidence;
}


private hasRepeatedSiblingLinkStructure(
    $:
        CheerioAPI,

    anchor:
        Cheerio<Element>,

    contentRegion:
        Cheerio<Element>,
): boolean {

    const boundary =
        contentRegion.get(
            0,
        );


    let current =
        anchor;


    /**
     * Search only a bounded number of ancestors.
     *
     * This is a performance/safety bound.
     * It is NOT a website hierarchy-depth rule.
     */
    for (
        let level = 0;
        level < 6;
        level += 1
    ) {

        const currentElement =
            current.get(
                0,
            );


        if (
            currentElement === undefined
            || currentElement === boundary
        ) {

            return false;
        }


        const parent =
            current.parent();


        const parentElement =
            parent.get(
                0,
            );


        if (
            parentElement === undefined
        ) {

            return false;
        }


        const siblings =
            parent.children();


        if (
            siblings.length >= 2
        ) {

            let linkBearingSiblingCount =
                0;


            siblings.each(
                (
                    _,
                    siblingElement,
                ) => {

                    const sibling =
                        $(
                            siblingElement,
                        );


                    const hasLink =
                        sibling.is(
                            'a[href]',
                        )
                        || sibling
                            .find(
                                'a[href]',
                            )
                            .length > 0;


                    if (
                        hasLink
                    ) {

                        linkBearingSiblingCount +=
                            1;
                    }
                },
            );


            if (
                linkBearingSiblingCount >= 2
            ) {

                return true;
            }
        }


        current =
            parent;
    }


    return false;
}

    private extractRegion(
        $:
            CheerioAPI,

        region:
            Cheerio<Element>,

        pageUrl:
            string,

        parentId:
            string,

        depth:
            number,

        regionKind:
            RegionKind,

        discoveredUrls:
            Set<string>,

        budget:
            DiscoveryBudget,
    ): StructureNode[] {

        const nodes:
            StructureNode[] = [];


        const anchorCount =
            region.find(
                'a[href]',
            ).length;


        /**
         * Find only top-level lists for this region.
         *
         * Nested lists will be recursively traversed
         * by processList().
         */
        const rootLists =
            region
                .find(
                    'ul, ol',
                )
                .filter(
                    (
                        _,
                        list,
                    ) =>
                        !this.hasListAncestorBefore(
                            $,
                            list,
                            region.get(
                                0,
                            ),
                        ),
                );


        if (
            rootLists.length > 0
        ) {

            rootLists.each(
                (
                    _,
                    list,
                ) => {

                    if (
                        budget.stopped
                    ) {

                        return false;
                    }


                    nodes.push(
                        ...this.processList(
                            $,
                            $(
                                list,
                            ),
                            pageUrl,
                            parentId,
                            depth,
                            regionKind,
                            anchorCount,
                            discoveredUrls,
                            budget,
                        ),
                    );


                    return undefined;
                },
            );


            return nodes;
        }


        /**
         * Not every website represents navigation as
         * lists.
         *
         * When a navigation/header region has no list
         * structure, treat its links as a flat first
         * level.
         */
        region
            .find(
                'a[href]',
            )
            .each(
                (
                    _,
                    anchor,
                ) => {

                    if (
                        budget.stopped
                    ) {

                        return false;
                    }


                    const node =
                        this.createNodeFromAnchor(
                            $,
                            $(
                                anchor,
                            ),
                            pageUrl,
                            parentId,
                            depth,
                            regionKind,
                            false,
                            anchorCount,
                            discoveredUrls,
                            budget,
                        );


                    if (
                        node !== null
                    ) {

                        nodes.push(
                            node,
                        );
                    }


                    return undefined;
                },
            );


        return nodes;
    }


    private processList(
        $:
            CheerioAPI,

        list:
            Cheerio<Element>,

        pageUrl:
            string,

        parentId:
            string,

        depth:
            number,

        regionKind:
            RegionKind,

        anchorCount:
            number,

        discoveredUrls:
            Set<string>,

        budget:
            DiscoveryBudget,
    ): StructureNode[] {

        const nodes:
            StructureNode[] = [];


        list
            .children(
                'li',
            )
            .each(
                (
                    _,
                    listItemElement,
                ) => {

                    if (
                        budget.stopped
                    ) {

                        return false;
                    }


                    const listItem =
                        $(
                            listItemElement,
                        );


                    const primaryAnchor =
                        this.findPrimaryAnchor(
                            $,
                            listItem,
                        );


                    const nestedLists =
                        this.findDirectNestedLists(
                            $,
                            listItem,
                        );


                    /**
                     * If the list item has no navigable
                     * anchor, continue through its nested
                     * structure using the existing parent.
                     *
                     * This prevents generic structural
                     * wrappers from destroying hierarchy.
                     */
                    if (
                        primaryAnchor.length === 0
                    ) {

                        nestedLists.each(
                            (
                                __,
                                nestedList,
                            ) => {

                                nodes.push(
                                    ...this.processList(
                                        $,
                                        $(
                                            nestedList,
                                        ),
                                        pageUrl,
                                        parentId,
                                        depth,
                                        regionKind,
                                        anchorCount,
                                        discoveredUrls,
                                        budget,
                                    ),
                                );
                            },
                        );


                        return undefined;
                    }


                    const node =
                        this.createNodeFromAnchor(
                            $,
                            primaryAnchor,
                            pageUrl,
                            parentId,
                            depth,
                            regionKind,
                            true,
                            anchorCount,
                            discoveredUrls,
                            budget,
                        );


                    /**
                     * Duplicate or rejected anchors should
                     * not prevent valid descendants from
                     * being inspected.
                     */
                    if (
                        node === null
                    ) {

                        nestedLists.each(
                            (
                                __,
                                nestedList,
                            ) => {

                                nodes.push(
                                    ...this.processList(
                                        $,
                                        $(
                                            nestedList,
                                        ),
                                        pageUrl,
                                        parentId,
                                        depth,
                                        regionKind,
                                        anchorCount,
                                        discoveredUrls,
                                        budget,
                                    ),
                                );
                            },
                        );


                        return undefined;
                    }


                    const childNodes:
                        StructureNode[] = [];


                    nestedLists.each(
                        (
                            __,
                            nestedList,
                        ) => {

                            childNodes.push(
                                ...this.processList(
                                    $,
                                    $(
                                        nestedList,
                                    ),
                                    pageUrl,
                                    node.id,
                                    depth + 1,
                                    regionKind,
                                    anchorCount,
                                    discoveredUrls,
                                    budget,
                                ),
                            );
                        },
                    );


                    node.children =
                        childNodes;


                    nodes.push(
                        node,
                    );


                    return undefined;
                },
            );


        return nodes;
    }


    private createNodeFromAnchor(
        $:
            CheerioAPI,

        anchor:
            Cheerio<Element>,

        pageUrl:
            string,

        parentId:
            string,

        depth:
            number,

        regionKind:
            RegionKind,

        nestedInList:
            boolean,

        anchorCount:
            number,

        discoveredUrls:
            Set<string>,

        budget:
            DiscoveryBudget,
         
        additionalEvidence:
            readonly NavigationEvidence[] = [],
    ): StructureNode | null {

        if (
            budget.stopped
        ) {

            return null;
        }


        const rawHref =
            anchor.attr(
                'href',
            );


        if (
            rawHref === undefined
        ) {

            return null;
        }


        const normalizedUrl =
            this.normalizeNavigableUrl(
                rawHref,
                pageUrl,
            );


        if (
            normalizedUrl === null
        ) {

            return null;
        }


        if (
            !this.isSameSite(
                pageUrl,
                normalizedUrl,
            )
        ) {

            return null;
        }


        /**
         * Do not create the home/root URL again as one
         * of its own children.
         */
        if (
            this.urlsEqual(
                pageUrl,
                normalizedUrl,
            )
        ) {

            return null;
        }


        if (
            discoveredUrls.has(
                normalizedUrl,
            )
        ) {

            return null;
        }


        const label =
            this.extractAnchorLabel(
                anchor,
            );


        if (
            label.length === 0
        ) {

            return null;
        }


        const evidence = [

    ...this.createEvidence(
        anchor,
        regionKind,
        nestedInList,
        anchorCount,
    ),

    ...additionalEvidence,
];


        const confidence =
            Math.min(
                1,
                evidence.reduce(
                    (
                        total,
                        signal,
                    ) =>
                        total
                        + signal.score,
                    0,
                ),
            );


        if (
            confidence
            < this.options.minConfidence
        ) {

            return null;
        }


        if (
            budget.nodeCount
            >= this.options.maxNodes
        ) {

            budget.nodeLimitReached =
                true;


            budget.stopped =
                true;


            return null;
        }


        /**
         * Prevent one parameterized URL family from
         * consuming the complete structure budget.
         *
         * Rejection here does NOT mean that the URL
         * is invalid.
         *
         * It only means this parent has already retained
         * enough representative URLs from that same
         * structural family.
         */
        if (
            !this.tryReserveUrlFamily(
                parentId,
                normalizedUrl,
                budget,
            )
        ) {

            return null;
        }


        discoveredUrls.add(
            normalizedUrl,
        );


        budget.nodeCount +=
            1;


        budget.scrapeableCount +=
            1;


        return {

            id:
                this.createNodeId(
                    normalizedUrl,
                ),

            label,

            url:
                normalizedUrl,

            scrapeable:
                true,

            depth,

            parentId,

            evidence,

            confidence,

            children:
                [],
        };
    }


    private createEvidence(
        anchor:
            Cheerio<Element>,

        regionKind:
            RegionKind,

        nestedInList:
            boolean,

        anchorCount:
            number,
    ): NavigationEvidence[] {

        const evidence:
            NavigationEvidence[] = [];


        if (
    regionKind
    === 'SEMANTIC_NAVIGATION'
) {

    evidence.push({

        type:
            'SEMANTIC_NAVIGATION',

        score:
            0.45,

        detail:
            'Link discovered inside semantic navigation.',
    });

} else if (
    regionKind
    === 'HEADER_FALLBACK'
) {

    evidence.push({

        type:
            'PARENT_CHILD_LINK_RELATION',

        score:
            0.25,

        detail:
            'Link discovered inside the page header fallback region.',
    });

} else {

    /**
     * Main-content presence by itself is weak.
     *
     * Heading/list/repetition/ARIA evidence must
     * provide the stronger structural support.
     */
    evidence.push({

        type:
            'PARENT_CHILD_LINK_RELATION',

        score:
            0.1,

        detail:
            'Link discovered inside the principal page content.',
    });
}

        if (
            nestedInList
        ) {

            evidence.push({

                type:
                    'LIST_NESTING',

                score:
                    0.2,

                detail:
                    'Link participates in nested list navigation.',
            });
        }


        if (
            anchor.is(
                '[aria-expanded], [aria-controls], [role="menuitem"]',
            )
            || anchor
                .parents(
                    '[role="menu"], [role="menubar"]',
                )
                .length > 0
        ) {

            evidence.push({

                type:
                    'ARIA_RELATION',

                score:
                    0.1,

                detail:
                    'ARIA menu/navigation relationship detected.',
            });
        }


        evidence.push({

            type:
                'URL_RELATION',

            score:
                0.15,

            detail:
                'Navigable same-site HTTP(S) URL.',
        });


        if (
            anchorCount >= 2
            && regionKind
                !== 'MAIN_CONTENT'
        ) {

            evidence.push({

                type:
                    'REPEATED_NAVIGATION_GROUP',

                score:
                    regionKind
                    === 'SEMANTIC_NAVIGATION'
                        ? 0.1
                        : 0.25,

                detail:
                    'Link belongs to a repeated navigation group.',
            });
        }


        return evidence;
    }


    private findPrimaryAnchor(
        $:
            CheerioAPI,

        listItem:
            Cheerio<Element>,
    ): Cheerio<Element> {

        const listItemElement =
            listItem.get(
                0,
            );


        return listItem
            .find(
                'a[href]',
            )
            .filter(
                (
                    _,
                    anchor,
                ) =>
                    !this.hasListAncestorBefore(
                        $,
                        anchor,
                        listItemElement,
                    ),
            )
            .first();
    }


    private findDirectNestedLists(
        $:
            CheerioAPI,

        listItem:
            Cheerio<Element>,
    ): Cheerio<Element> {

        const listItemElement =
            listItem.get(
                0,
            );


        return listItem
            .find(
                'ul, ol',
            )
            .filter(
                (
                    _,
                    list,
                ) =>
                    !this.hasListAncestorBefore(
                        $,
                        list,
                        listItemElement,
                    ),
            );
    }


    /**
     * Determine whether a node has another list
     * ancestor before reaching the supplied boundary.
     *
     * This allows arbitrary wrapper div/span elements
     * without assuming a particular framework.
     */
    private hasListAncestorBefore(
        $:
            CheerioAPI,

        element:
            Element,

        boundary:
            Element | undefined,
    ): boolean {

        let current =
            $(
                element,
            ).parent();


        while (
            current.length > 0
        ) {

            const currentElement =
                current.get(
                    0,
                );


            if (
                currentElement === undefined
                || currentElement === boundary
            ) {

                return false;
            }


            if (
                current.is(
                    'ul, ol',
                )
            ) {

                return true;
            }


            current =
                current.parent();
        }


        return false;
    }


    private extractAnchorLabel(
    anchor:
        Cheerio<Element>,
): string {

    /**
     * Prefer heading text contained by a linked
     * card/tile.
     */
    const descendantHeading =
        anchor
            .find(
                'h1, h2, h3, h4, h5, h6, [role="heading"]',
            )
            .first();


    const descendantHeadingText =
        this.normalizeWhitespace(
            descendantHeading.text(),
        );


    if (
        descendantHeadingText.length > 0
    ) {

        return this.boundLabel(
            descendantHeadingText,
        );
    }


    /**
     * Also support:
     *
     * <h2>
     *     <a href="...">...</a>
     * </h2>
     */
    const parentHeading =
        anchor
            .parents(
                'h1, h2, h3, h4, h5, h6, [role="heading"]',
            )
            .first();


    const parentHeadingText =
        this.normalizeWhitespace(
            parentHeading.text(),
        );


    if (
        parentHeadingText.length > 0
    ) {

        return this.boundLabel(
            parentHeadingText,
        );
    }


    const ariaLabel =
        this.normalizeWhitespace(
            anchor.attr(
                'aria-label',
            )
            ?? '',
        );


    if (
        ariaLabel.length > 0
    ) {

        return this.boundLabel(
            ariaLabel,
        );
    }


    const title =
        this.normalizeWhitespace(
            anchor.attr(
                'title',
            )
            ?? '',
        );


    if (
        title.length > 0
    ) {

        return this.boundLabel(
            title,
        );
    }


    return this.boundLabel(
        this.normalizeWhitespace(
            anchor.text(),
        ),
    );
}


    private normalizeWhitespace(
        value:
            string,
    ): string {

        return value
            .replace(
                /\s+/gu,
                ' ',
            )
            .trim();
    }

    private createUrlFamilySignature(
        url:
            string,
    ): string | null {

        let parsed:
            URL;


        try {

            parsed =
                new URL(
                    url,
                );

        } catch {

            return null;
        }


        /**
         * Exact URLs with no query parameters are
         * already controlled by discoveredUrls.
         *
         * Family limiting is currently needed only
         * where many distinct URLs share the same
         * path but vary through query values.
         */
        if (
            parsed.searchParams.size === 0
        ) {

            return null;
        }


        const queryKeys =
            new Set<string>();


        parsed.searchParams.forEach(
            (
                _,
                key,
            ) => {

                queryKeys.add(
                    key,
                );
            },
        );


        const sortedQueryKeys = [
            ...queryKeys,
        ]
            .sort();


        /**
         * Values are deliberately excluded.
         *
         * Examples:
         *
         * /find?q=alpha
         * /find?q=beta
         *
         * share one structural family:
         *
         * host + /find + [q]
         *
         * But:
         *
         * /find?q=alpha
         * /find?tag=alpha
         *
         * belong to different families because their
         * structural query-key shapes differ.
         */
        return JSON.stringify([
            parsed.hostname
                .toLowerCase(),

            parsed.port,

            parsed.pathname,

            sortedQueryKeys,
        ]);
    }
    
    private tryReserveUrlFamily(
        parentId:
            string | null,

        url:
            string,

        budget:
            DiscoveryBudget,
    ): boolean {

        const familySignature =
            this.createUrlFamilySignature(
                url,
            );


        /**
         * No parameterized family means ordinary
         * exact-URL handling continues unchanged.
         */
        if (
            familySignature === null
        ) {

            return true;
        }


        const familyKey =
            JSON.stringify([
                parentId,
                familySignature,
            ]);


        const currentCount =
            budget.urlFamilyCounts.get(
                familyKey,
            )
            ?? 0;


        if (
            currentCount
            >= this.options
                .maxUrlFamilyMembersPerParent
        ) {

            budget.suppressedFamilyUrls +=
                1;


            return false;
        }


        budget.urlFamilyCounts.set(
            familyKey,
            currentCount + 1,
        );


        return true;
    }

    private normalizeNavigableUrl(
        value:
            string,

        baseUrl:
            string,
    ): string | null {

        let parsed:
            URL;


        try {

            parsed =
                new URL(
                    value,
                    baseUrl,
                );

        } catch {

            return null;
        }


        if (
            parsed.protocol !== 'http:'
            && parsed.protocol !== 'https:'
        ) {

            return null;
        }


        /**
         * Fragment identity is not a separate scrape
         * target for this discovery phase.
         */
        parsed.hash =
            '';


        return parsed.href;
    }

    private boundLabel(
    value:
        string,
): string {

    const MAX_LABEL_LENGTH =
        160;


    if (
        value.length
        <= MAX_LABEL_LENGTH
    ) {

        return value;
    }


    return value
        .slice(
            0,
            MAX_LABEL_LENGTH,
        )
        .trim();
}


    private urlsEqual(
        left:
            string,

        right:
            string,
    ): boolean {

        return (
            this.normalizeNavigableUrl(
                left,
                left,
            )
            === this.normalizeNavigableUrl(
                right,
                right,
            )
        );
    }


    private isSameSite(
        pageUrl:
            string,

        candidateUrl:
            string,
    ): boolean {

        let page:
            URL;

        let candidate:
            URL;


        try {

            page =
                new URL(
                    pageUrl,
                );

            candidate =
                new URL(
                    candidateUrl,
                );

        } catch {

            return false;
        }


        const pageHostname =
            page.hostname
                .toLowerCase();


        const candidateHostname =
            candidate.hostname
                .toLowerCase();


        /**
         * Exact hosts cover localhost, IPs and
         * ordinary same-host navigation.
         */
        if (
            pageHostname
            === candidateHostname
        ) {

            return true;
        }


        const pageDomain =
            parseDomain(
                pageHostname,
                {
                    allowPrivateDomains:
                        true,

                    extractHostname:
                        false,
                },
            );


        const candidateDomain =
            parseDomain(
                candidateHostname,
                {
                    allowPrivateDomains:
                        true,

                    extractHostname:
                        false,
                },
            );


        if (
            pageDomain.domain === null
            || candidateDomain.domain === null
        ) {

            return false;
        }


        return (
            pageDomain.domain
            === candidateDomain.domain
        );
    }


    private createNodeId(
        url:
            string,
    ): string {

        const hash =
            createHash(
                'sha256',
            )
                .update(
                    url,
                )
                .digest(
                    'hex',
                )
                .slice(
                    0,
                    16,
                );


        return `structure-${hash}`;
    }


    private assertHttpUrl(
        value:
            string,
    ): void {

        let parsed:
            URL;


        try {

            parsed =
                new URL(
                    value,
                );

        } catch {

            throw new Error(
                'Structure discovery requires a valid absolute URL.',
            );
        }


        if (
            parsed.protocol !== 'http:'
            && parsed.protocol !== 'https:'
        ) {

            throw new Error(
                'Structure discovery supports HTTP(S) URLs only.',
            );
        }
    }


    private validateOptions(): void {

        if (
    !Number.isSafeInteger(
        this.options.maxDepth,
    )
    || this.options.maxDepth < 0
) {

    throw new Error(
        'SiteStructureDiscoverer maxDepth must be a non-negative safe integer.',
    );
}


if (
    !Number.isSafeInteger(
        this.options.maxPages,
    )
    || this.options.maxPages < 1
) {

    throw new Error(
        'SiteStructureDiscoverer maxPages must be a positive safe integer.',
    );
}

        if (
            !Number.isSafeInteger(
                this.options.maxNodes,
            )
            || this.options.maxNodes < 1
        ) {

            throw new Error(
                'SiteStructureDiscoverer maxNodes must be a positive safe integer.',
            );
        }

        if (
            !Number.isSafeInteger(
                this.options
                    .maxUrlFamilyMembersPerParent,
            )
            || this.options
                .maxUrlFamilyMembersPerParent
                < 1
        ) {

            throw new Error(
                'SiteStructureDiscoverer maxUrlFamilyMembersPerParent must be a positive safe integer.',
            );
        }

        if (
            !Number.isFinite(
                this.options.minConfidence,
            )
            || this.options.minConfidence < 0
            || this.options.minConfidence > 1
        ) {

            throw new Error(
                'SiteStructureDiscoverer minConfidence must be between 0 and 1.',
            );
        }
    }
}
