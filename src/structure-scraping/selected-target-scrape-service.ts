import type {
    RequestedField,
} from '../core/contracts/scrape-job.js';


/**
 * API/domain shape produced by Structure Discovery
 * after checkbox selection.
 */
export type SelectedTargetInput = {

    nodeId:
        string;

    label:
        string;

    url:
        string;
};


/**
 * Minimal port needed from RequestManager.
 *
 * Keeping this as a small interface means this
 * bridge does not own or duplicate RequestManager.
 */
export type ScrapeEnqueuePort = {

    enqueue(
        input: {

            url:
                string;

            requestedFields:
                RequestedField[];

            metadata?: Record<
                string,
                unknown
            >;
        },
    ): Promise<{

        jobId:
            string;

        requestId:
            string;

        url:
            string;

        duplicate:
            boolean;

        alreadyHandled:
            boolean;
    }>;
};


export type SelectedTargetScrapeInput = {

    targets:
        readonly SelectedTargetInput[];

    requestedFields:
        readonly RequestedField[];
};


export type SubmittedTarget = {

    target:
        SelectedTargetInput;

    jobId:
        string;

    requestId:
        string;

    url:
        string;

    duplicate:
        boolean;

    alreadyHandled:
        boolean;
};


export type FailedTarget = {

    target:
        SelectedTargetInput;

    error:
        string;
};


export type SelectedTargetScrapeSubmission = {

    submitted:
        SubmittedTarget[];

    failed:
        FailedTarget[];
};


/**
 * Bridge:
 *
 * SelectedTarget[]
 *        +
 * RequestedField[]
 *        ↓
 * RequestManager.enqueue()
 *
 * It deliberately does NOT:
 *
 * - fetch pages
 * - run Crawlee
 * - parse HTML
 * - perform discovery
 * - start Playwright
 *
 * Existing scraper components continue owning
 * all of those responsibilities.
 */
export class SelectedTargetScrapeService {

    constructor(
        private readonly enqueuePort:
            ScrapeEnqueuePort,
    ) {}


    async submit(
        input:
            SelectedTargetScrapeInput,
    ): Promise<SelectedTargetScrapeSubmission> {

        const submitted:
            SubmittedTarget[] = [];


        const failed:
            FailedTarget[] = [];


        /**
         * Sequential submission is intentional.
         *
         * We do not need to burst hundreds of queue
         * writes at once. Crawlee owns actual execution
         * concurrency later.
         */
        for (
            const target
            of input.targets
        ) {

            try {

                const result =
                    await this.enqueuePort
                        .enqueue({

                            url:
                                target.url,

                            /**
                             * Each logical job receives
                             * its own copy of the schema.
                             */
                            requestedFields:
                                structuredClone(
                                    [
                                        ...input.requestedFields,
                                    ],
                                ),

                            /**
                             * Preserve structure identity
                             * so future results can be mapped
                             * back to the original tree node.
                             */
                            metadata: {

                                structureTarget: {

                                    nodeId:
                                        target.nodeId,

                                    label:
                                        target.label,
                                },
                            },
                        });


                submitted.push({

                    target:
                        structuredClone(
                            target,
                        ),

                    jobId:
                        result.jobId,

                    requestId:
                        result.requestId,

                    url:
                        result.url,

                    duplicate:
                        result.duplicate,

                    alreadyHandled:
                        result.alreadyHandled,
                });

            } catch (
                error
            ) {

                failed.push({

                    target:
                        structuredClone(
                            target,
                        ),

                    error:
                        error instanceof Error
                            ? error.message
                            : String(
                                error,
                            ),
                });
            }
        }


        return {

            submitted,

            failed,
        };
    }
}