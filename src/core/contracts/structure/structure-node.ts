import type {
    NavigationEvidence,
} from './navigation-evidence.js';


/**
 * One generic node in the discovered website
 * navigation hierarchy.
 *
 * IMPORTANT:
 *
 * This does NOT mean:
 *
 * - category
 * - product
 * - brand
 * - article
 * - collection
 * - department
 *
 * Those are website-specific concepts.
 *
 * Internally everything is simply a StructureNode.
 */
export type StructureNode = {

    /**
     * Stable identifier for this discovery result.
     */
    id:
        string;


    /**
     * Human-readable label discovered from the
     * rendered website.
     */
    label:
        string;


    /**
     * Navigable URL represented by this node.
     *
     * Some structural containers may not themselves
     * have a navigable page, so URL is optional.
     */
    url?:
        string;


    /**
     * Whether this exact node is a valid scraping
     * target.
     *
     * The UI must show a checkbox only when this is
     * true.
     */
    scrapeable:
        boolean;


    /**
     * Root = 0.
     *
     * Children increase recursively.
     */
    depth:
        number;


    /**
     * null only for the root node.
     */
    parentId:
        string | null;


    /**
     * Evidence supporting this node's placement in
     * the discovered hierarchy.
     */
    evidence:
        readonly NavigationEvidence[];


    /**
     * Overall structural confidence from 0 to 1.
     *
     * This is NOT semantic confidence about what the
     * page represents.
     */
    confidence:
        number;


    /**
     * Recursive children.
     *
     * There is no fixed hierarchy depth.
     */
    children:
        readonly StructureNode[];
};