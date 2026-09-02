import {
    GotScrapingHttpClient,
} from '@crawlee/core';

import type {
    Request,
} from '@crawlee/core';

import {
    BasicCrawler,
} from '@crawlee/basic';


import {
    ACCESS_CONFIG,
} from '../config/access.config.js';

import {
    FETCHER_CONFIG,
} from '../config/fetcher.config.js';


import {
    RequestManager,
} from '../request-manager/request-manager.js';

import type {
    QueuedScrapeJob,
} from '../request-manager/types.js';


import {
    FastFetcher,
} from '../fetcher/fast-fetcher.js';


import {
    AccessController,
} from '../access-controller/access-controller.js';

import {
    MemoryStateStore,
} from '../access-controller/state/memory-state.store.js';


import {
    TransportErrorDetector,
} from '../access-controller/detectors/transport-error.detector.js';

import {
    HttpStatusDetector,
} from '../access-controller/detectors/http-status.detector.js';

import {
    RedirectDetector,
} from '../access-controller/detectors/redirect.detector.js';

import {
    ChallengeDetector,
} from '../access-controller/detectors/challenge.detector.js';


import {
    ConfidenceSignalResolver,
} from '../access-controller/resolvers/confidence-signal.resolver.js';


import {
    RateLimitPolicy,
} from '../access-controller/policies/rate-limit.policy.js';

import {
    RetryPolicy,
} from '../access-controller/policies/retry.policy.js';

import {
    UserActionPolicy,
} from '../access-controller/policies/user-action.policy.js';

import {
    DenyPolicy,
} from '../access-controller/policies/deny.policy.js';


import {
    InMemoryDeferredRetryScheduler,
} from '../coordinator/schedulers/in-memory-deferred-retry.scheduler.js';

import {
    InMemoryPendingActionStore,
} from '../coordinator/stores/in-memory-pending-action.store.js';

import {
    Coordinator,
} from '../coordinator/coordinator.js';


import {
    InMemoryResultStore,
} from '../result-store/stores/in-memory-result-store.js';


import {
    JsonLdExtractor,
} from '../parser/extractors/json-ld.extractor.js';

import {
    MetaExtractor,
} from '../parser/extractors/meta.extractor.js';

import {
    MicrodataExtractor,
} from '../parser/extractors/microdata.extractor.js';

import {
    DomExtractor,
} from '../parser/extractors/dom.extractor.js';


import {
    DefaultFieldMatcher,
} from '../parser/matchers/default-field-matcher.js';

import {
    ParserOrchestrator,
} from '../parser/orchestrator/parser-orchestrator.js';

import {
    DefaultFieldResolver,
} from '../parser/resolvers/default-field-resolver.js';

import {
    DefaultNormalizer,
} from '../parser/normalizers/default-normalizer.js';

import {
    DefaultValidator,
} from '../parser/validators/default-validator.js';

import {
    DefaultParserPipeline,
} from '../parser/pipeline/default-parser-pipeline.js';

import {
    DefaultParserOutcomePolicy,
} from '../parser/policies/default-parser-outcome-policy.js';


/**
 * Reusable Agentic Loop scraper runtime.
 *
 * IMPORTANT:
 *
 * Creating the module itself does nothing.
 *
 * createScraperRuntime() must explicitly be called
 * before any queue/browser runtime is created.
 */
export type ScraperRuntime = {

    requestManager:
        RequestManager;

    crawler:
        BasicCrawler;

    retryScheduler:
        InMemoryDeferredRetryScheduler;

    resultStore:
        InMemoryResultStore;
};


/**
 * Build the same scraper components currently
 * assembled inside src/main.ts.
 *
 * This factory does NOT:
 *
 * - start the crawler
 * - enqueue a scrape job
 * - start Playwright
 * - modify structure discovery
 * - modify the existing main.ts runtime
 *
 * It only creates and connects the components.
 */
export async function createScraperRuntime():
    Promise<ScraperRuntime> {

    /**
     * ------------------------------------------------
     * 1. Shared HTTP client
     * ------------------------------------------------
     */
    const httpClient =
        new GotScrapingHttpClient();


    /**
     * ------------------------------------------------
     * 2. RequestManager
     * ------------------------------------------------
     */
    const requestManager =
        new RequestManager();


    await requestManager
        .initialize();


    /**
     * ------------------------------------------------
     * 3. FastFetcher
     * ------------------------------------------------
     */
    const fastFetcher =
        new FastFetcher(
            FETCHER_CONFIG,
            httpClient,
        );


    /**
     * ------------------------------------------------
     * 4. Access state
     * ------------------------------------------------
     */
    const accessStateStore =
        new MemoryStateStore();


    /**
     * ------------------------------------------------
     * 5. Access detectors
     * ------------------------------------------------
     */
    const detectors = [

        new TransportErrorDetector(),

        new HttpStatusDetector(),

        new RedirectDetector(),

        new ChallengeDetector(
            ACCESS_CONFIG,
        ),
    ];


    /**
     * ------------------------------------------------
     * 6. Signal resolver
     * ------------------------------------------------
     */
    const resolver =
        new ConfidenceSignalResolver(
            ACCESS_CONFIG,
        );


    /**
     * ------------------------------------------------
     * 7. Access policies
     * ------------------------------------------------
     */
    const policies = [

        new RateLimitPolicy(),

        new RetryPolicy(),

        new UserActionPolicy(),

        new DenyPolicy(),
    ];


    /**
     * ------------------------------------------------
     * 8. AccessController
     * ------------------------------------------------
     */
    const accessController =
        new AccessController(
            ACCESS_CONFIG,
            detectors,
            resolver,
            policies,
            accessStateStore,
        );


    /**
     * ------------------------------------------------
     * 9. Deferred retry scheduler
     * ------------------------------------------------
     */
    const retryScheduler =
        new InMemoryDeferredRetryScheduler({

            requeueExistingJob:
                input =>
                    requestManager
                        .requeueExistingJob(
                            input,
                        ),
        });


    /**
     * ------------------------------------------------
     * 10. Pending human-action storage
     * ------------------------------------------------
     */
    const pendingActionStore =
        new InMemoryPendingActionStore();

    /**
 * ------------------------------------------------
 * 11. Successful scrape-result storage
 * ------------------------------------------------
 */
    const resultStore =
        new InMemoryResultStore();


    /**
     * ------------------------------------------------
     * 12. Deterministic parser pipeline
     * ------------------------------------------------
     */
    const fieldMatcher =
        new DefaultFieldMatcher();


    const parserOrchestrator =
        new ParserOrchestrator(
            [
                new JsonLdExtractor(),

                new MetaExtractor(),

                new MicrodataExtractor(),

                new DomExtractor(),
            ],
            fieldMatcher,
        );


    const fieldResolver =
        new DefaultFieldResolver();


    const normalizer =
        new DefaultNormalizer();


    const validator =
        new DefaultValidator();


    const parserPipeline =
        new DefaultParserPipeline(
            parserOrchestrator,
            fieldResolver,
            normalizer,
            validator,
        );


    const parserOutcomePolicy =
        new DefaultParserOutcomePolicy();


    /**
     * ------------------------------------------------
     * 12. Coordinator
     * ------------------------------------------------
     */
    const coordinator =
        new Coordinator(
            requestManager,
            fastFetcher,
            accessController,
            retryScheduler,
            pendingActionStore,
            parserPipeline,
            parserOutcomePolicy,
            resultStore,
        );


    /**
     * RequestManager owns creation of queue requests,
     * therefore this is the known queue userData
     * boundary.
     */
    const asQueuedRequest =
        (
            request:
                Request,
        ):
            Request<QueuedScrapeJob> => {

            return request as Request<
                QueuedScrapeJob
            >;
        };


    /**
     * ------------------------------------------------
     * 13. BasicCrawler
     * ------------------------------------------------
     */
    const crawler =
        new BasicCrawler({

            requestQueue:
                requestManager
                    .getRequestQueue(),

            httpClient,

            /**
             * Required for future jobs submitted after
             * the crawler starts.
             */
            keepAlive:
                true,

            /**
             * AccessController owns access/blocking
             * policy decisions.
             */
            retryOnBlocked:
                false,


            requestHandler:
                async ({
                    request,
                }) => {

                    const queuedRequest =
                        asQueuedRequest(
                            request,
                        );


                    await coordinator
                        .handle(
                            queuedRequest,
                        );


                    console.log(
                        `[Crawler] `
                        + `job=${queuedRequest.userData.job.id} `
                        + `status=${queuedRequest.userData.state.status} `
                        + `attempt=${queuedRequest.userData.state.attempt}`,
                    );
                },


            /**
             * Crawlee unexpected-error retry lifecycle.
             */
            errorHandler:
                async (
                    {
                        request,
                    },
                    error,
                ) => {

                    requestManager
                        .markRetrying(
                            asQueuedRequest(
                                request,
                            ),
                            error,
                        );
                },


            /**
             * Crawlee exhausted-error lifecycle.
             */
            failedRequestHandler:
                async (
                    {
                        request,
                    },
                    error,
                ) => {

                    requestManager
                        .markFailed(
                            asQueuedRequest(
                                request,
                            ),
                            error,
                        );
                },
        });


    /**
     * IMPORTANT:
     *
     * crawler.run() is intentionally NOT called here.
     *
     * This factory creates the runtime only.
     */
    return {

        requestManager,

        crawler,

        retryScheduler,

        resultStore,

    };
}