import type {
    ResultStore,
} from '../contracts/result-store.js';

import type {
    ScrapeResult,
} from '../contracts/scrape-result.js';


export class InMemoryResultStore
implements ResultStore {

    private readonly results =
        new Map<
            string,
            ScrapeResult
        >();


    async save(
        result:
            ScrapeResult,
    ): Promise<void> {

        const jobId =
            result.jobId.trim();


        if (
            jobId.length === 0
        ) {

            throw new Error(
                'Scrape result requires a job id.',
            );
        }


        /**
         * Map#set gives us the required idempotent/upsert
         * semantics for one logical result per job id.
         *
         * Store a defensive snapshot so callers cannot mutate
         * persisted state after save().
         */
        this.results.set(
            jobId,
            structuredClone(
                result,
            ),
        );
    }


    async getByJobId(
        jobId:
            string,
    ): Promise<ScrapeResult | null> {

        const result =
            this.results.get(
                jobId,
            );


        if (
            result === undefined
        ) {

            return null;
        }


        /**
         * Return a defensive snapshot so callers cannot mutate
         * the internal store by reference.
         */
        return structuredClone(
            result,
        );
    }
}