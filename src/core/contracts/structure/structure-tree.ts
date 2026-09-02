import type {
    StructureNode,
} from './structure-node.js';

import type {
    DiscoveryCompleteness,
} from './discovery-completeness.js';


export type StructureTree = {

    /**
     * The rendered website URL from which discovery
     * started.
     */
    startUrl:
        string;


    /**
     * Root website structure node.
     *
     * Normally this represents the starting page.
     */
    root:
        StructureNode;


    /**
     * Total number of discovered nodes including
     * non-scrapeable structural containers.
     */
    nodeCount:
        number;


    /**
     * Number of nodes that can actually be selected
     * for scraping.
     */
    scrapeableCount:
        number;


    /**
     * Completeness status of this discovery result.
     *
     * Indicates whether the tree represents a complete
     * exploration or was truncated by safety bounds.
     *
     * Callers can use this to distinguish between:
     *
     * "We fully explored the structure"
     *
     * and:
     *
     * "We explored up to safety limits (there may be more)"
     */
    completeness:
        DiscoveryCompleteness;
};