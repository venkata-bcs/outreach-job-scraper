/**
 * Generic structural evidence explaining why a
 * discovered node belongs in the website hierarchy.
 *
 * These values describe browser/DOM structure only.
 * They do NOT describe business concepts such as
 * category, product, brand, article, etc.
 */
export type NavigationEvidenceType =
    | 'SEMANTIC_NAVIGATION'
    | 'DOM_NESTING'
    | 'LIST_NESTING'
    | 'BREADCRUMB_RELATION'
    | 'ARIA_RELATION'
    | 'HEADING_LINK_GROUP'
    | 'URL_RELATION'
    | 'REPEATED_NAVIGATION_GROUP'
    | 'INTERACTION_REVEALED'
    | 'PARENT_CHILD_LINK_RELATION';


export type NavigationEvidence = {

    type:
        NavigationEvidenceType;

    /**
     * Strength of this individual evidence signal.
     *
     * 0 = no useful support
     * 1 = very strong support
     */
    score:
        number;

    /**
     * Optional short diagnostic explanation.
     *
     * Must remain generic and must not contain
     * website-specific scraping rules.
     */
    detail?:
        string;
};