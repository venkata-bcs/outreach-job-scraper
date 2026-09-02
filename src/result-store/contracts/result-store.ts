import type {
    ScrapeResult,
} from './scrape-result.js';


/**
 * Persistence port for successful usable scrape results.
 *
 * save() must be idempotent by ScrapeResult.jobId:
 * saving the same logical job again replaces/upserts that result
 * rather than creating a duplicate logical record.
 */
export interface ResultStore {

    save(
        result:
            ScrapeResult,
    ): Promise<void>;


    getByJobId(
        jobId:
            string,
    ): Promise<ScrapeResult | null>;
}