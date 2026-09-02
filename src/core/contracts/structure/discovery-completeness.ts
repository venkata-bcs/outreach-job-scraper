/**
 * Completeness status of structure discovery.
 *
 * This indicates whether the discovered StructureTree is:
 * - Complete (discovery was not bounded by safety limits)
 * - Partial (discovery stopped due to one or more safety limits)
 *
 * This allows callers to distinguish between:
 *
 * "We fully explored the website structure and found N nodes"
 *
 * from:
 *
 * "We explored up to safety limits and found N nodes
 *  (there may be more beyond the boundaries)"
 */
export type DiscoveryCompleteness =
    | {
        /**
         * Discovery completed without hitting any safety bounds.
         *
         * The StructureTree represents the fully reachable
         * website structure under the discovery constraints.
         */
        status:
            'COMPLETE';

    }
    | {
        /**
         * Discovery was truncated by one or more safety bounds.
         *
         * The StructureTree represents a partial exploration.
         * There may be additional structure beyond the limits.
         */
        status:
            'TRUNCATED';

        /**
         * Generic reasons why discovery stopped.
         *
         * Multiple reasons may apply simultaneously (e.g., both
         * maxDepth and maxNodes were approached near the boundary).
         */
        reasons:
            readonly DiscoveryTruncationReason[];
    };


export type DiscoveryTruncationReason =
    | {
        /**
         * Discovery reached the maximum configured depth.
         *
         * Some pages beyond maxDepth were not rendered/explored.
         */
        type:
            'DEPTH_LIMIT_REACHED';

        /**
         * The configured depth limit.
         */
        limit:
            number;

    }
    | {
        /**
         * Discovery reached the maximum configured page renders.
         *
         * Some pages that could have been rendered were skipped
         * to stay within the budget.
         */
        type:
            'PAGE_RENDER_LIMIT_REACHED';

        /**
         * The configured maximum page render count.
         */
        limit:
            number;

    }
    | {
        /**
         * Discovery reached the maximum configured node count.
         *
         * Some valid discovered URLs were not added to the tree
         * to stay within the budget.
         */
        type:
            'NODE_LIMIT_REACHED';

        /**
         * The configured maximum node count.
         */
        limit:
            number;

    }
    | {
        /**
         * Discovery encountered URL-family repetition limiting.
         *
         * Some URLs belonging to repeated parameterized families
         * (e.g., /search?q=alpha, /search?q=beta) were suppressed
         * to stay within the per-parent family member limit.
         *
         * This is typically not a sign of incomplete structure
         * (representative URLs were retained), but users should
         * be aware that variant parameter values may not be fully
         * represented.
         */
        type:
            'URL_FAMILY_LIMIT_REACHED';

        /**
         * The configured maximum URL-family members per parent.
         */
        limit:
            number;

        /**
         * Approximate total count of suppressed URLs from all
         * families. This is bounded to prevent huge warnings.
         *
         * This is informational only.
         */
        suppressedCount:
            number;
    };
