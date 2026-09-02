import type {
    NetworkResponse,
} from '../browser/network-response.js';


/**
 * Browser-rendered evidence exposed to the parser.
 *
 * This contract deliberately contains only captured
 * data. It does not expose Playwright Page, Browser,
 * renderer instances, callbacks, or browser behavior.
 */
export type BrowserParserEvidence = {

    /**
     * Final URL after browser navigation and redirects.
     *
     * Network-response party classification must use
     * this URL rather than assuming the static fetch
     * envelope has the same final origin.
     */
    finalUrl:
        string;

    /**
     * Final rendered DOM snapshot.
     */
    html:
        string;

    /**
     * Already-captured XHR/fetch responses.
     */
    networkResponses:
        readonly NetworkResponse[];
};