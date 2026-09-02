import type {
    NetworkResponse,
} from '../browser/network-response.js';


/**
 * Parser-facing context required for deterministic
 * network extraction.
 *
 * pageUrl provides the page identity needed for
 * first-party / third-party response classification.
 */
export type NetworkExtractionInput = {

    pageUrl:
        string;

    responses:
        readonly NetworkResponse[];
};