import type {
    FetchEnvelope,
} from '../fetch-envelope.js';

import type {
    BrowserParserEvidence,
} from './browser-parser-evidence.js';


/**
 * Evidence required by deterministic property
 * discovery.
 *
 * IMPORTANT:
 *
 * This contract intentionally knows nothing about:
 *
 * - RequestedField[]
 * - ScrapeJob
 * - field matching
 * - validation
 * - website/business type
 *
 * Its only responsibility is describing the page
 * evidence from which raw DiscoveredProperty[]
 * values can be discovered.
 */
export type PropertyDiscoveryInput = {

    envelope:
        FetchEnvelope;

    /**
     * Optional browser-rendered evidence.
     *
     * Static extractors continue working when this
     * is absent.
     */
    browserEvidence?:
        BrowserParserEvidence;
};