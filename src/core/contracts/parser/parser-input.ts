import type {
    ScrapeJob,
} from '../scrape-job.js';

import type {
    PropertyDiscoveryInput,
} from './property-discovery-input.js';


/**
 * Full parser input.
 *
 * Property discovery needs only page evidence.
 *
 * Parser matching additionally needs the logical
 * ScrapeJob because that contains RequestedField[].
 */
export type ParserInput =
    PropertyDiscoveryInput
    & {

        job:
            ScrapeJob;
    };