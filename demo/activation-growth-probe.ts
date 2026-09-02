import {
    createHash,
} from 'node:crypto';

import {
    chromium,
    type Browser,
    type BrowserContext,
    type Page,
} from 'playwright';

import {
    RecordDiscoveryService,
} from '../src/record-discovery/record-discovery-service.js';

import {
    CollectionQualityRanker,
} from '../src/record-discovery/quality/collection-quality-ranker.js';

import {
    CollectionRedundancySuppressor,
} from '../src/record-discovery/quality/collection-redundancy-suppressor.js';

import {
    StructuralActivationContinuationDetector,
} from '../src/continuation-discovery/detectors/structural-activation-continuation-detector.js';

import type {
    CollectionCandidate,
} from '../src/record-discovery/contracts/record-discovery.js';


interface FocusCollectionSnapshot {

    collectionId:
        string;

    parentPath:
        string;

    schemaFingerprint:
        string;

    recordFingerprints:
        string[];

    records:
        number;

    score:
        number;
}


interface StructuralSnapshot {

    url:
        string;

    focusCollections:
        FocusCollectionSnapshot[];
}


interface GrowthResult {

    schemaFingerprint:
        string;

    beforeRecords:
        number;

    afterRecords:
        number;

    novelRecords:
        number;

    grew:
        boolean;
}


interface ProbeResult {

    rank:
        number;

    elementPath:
        string;

    status:
        string;

    accepted:
        boolean;

    blockedUnsafeRequests:
        number;

    blockedNavigations:
        number;

    growth:
        GrowthResult[];
}


function normalizeValue(
    value:
        unknown,
): string {

    if (
        typeof value
        === 'string'
    ) {

        return value
            .normalize(
                'NFKC',
            )
            .replace(
                /\s+/gu,
                ' ',
            )
            .trim()
            .toLowerCase();
    }


    if (
        value === null
        || value === undefined
    ) {

        return '';
    }


    try {

        return JSON.stringify(
            value,
        );

    } catch {

        return String(
            value,
        );
    }
}


function hash(
    value:
        string,
): string {

    return createHash(
        'sha256',
    )
        .update(
            value,
        )
        .digest(
            'hex',
        );
}


function createSchemaFingerprint(
    collection:
        CollectionCandidate,
): string {

    return hash(
        collection.schema
            .map(
                field =>
                    field.fieldKey,
            )
            .sort()
            .join(
                '|',
            ),
    );
}


function createRecordFingerprint(
    record:
        CollectionCandidate['records'][number],
): string {

    const identity =
        record.fields
            .map(
                field => ({
                    key:
                        field.fieldKey,

                    value:
                        normalizeValue(
                            field.value,
                        ),
                }),
            )
            .sort(
                (
                    left,
                    right,
                ) =>
                    left.key.localeCompare(
                        right.key,
                    ),
            )
            .map(
                field =>
                    (
                        `${field.key}`
                        + '='
                        + `${field.value}`
                    ),
            )
            .join(
                '|',
            );


    return hash(
        identity,
    );
}


async function createStructuralSnapshot(
    page:
        Page,
): Promise<StructuralSnapshot> {

    const html =
        await page.content();


    const discovery =
        new RecordDiscoveryService();


    const result =
        await discovery.discover({
            html,

            url:
                page.url(),
        });


    const ranker =
        new CollectionQualityRanker();


    const ranked =
        ranker.rank(
            result.collections,
        );


    const suppressor =
        new CollectionRedundancySuppressor();


    const suppression =
        suppressor.suppress(
            ranked,
        );


    const structured =
        suppression.retained.filter(
            item =>
                (
                    item.metrics
                        .structuredEvidenceRatio
                    > 0
                )
                && (
                    item.collection
                        .records
                        .length
                    > 0
                ),
        );


    const fallback =
        suppression.retained
            .filter(
                item =>
                    item.collection
                        .records
                        .length
                    > 0,
            )
            .slice(
                0,
                3,
            );


    const focus =
        structured.length > 0
            ? structured
            : fallback;


    return {
        url:
            page.url(),

        focusCollections:
            focus.map(
                item => ({
                    collectionId:
                        item.collection
                            .collectionId,

                    parentPath:
                        item.collection
                            .parentPath,

                    schemaFingerprint:
                        createSchemaFingerprint(
                            item.collection,
                        ),

                    recordFingerprints:
                        item.collection
                            .records
                            .map(
                                createRecordFingerprint,
                            ),

                    records:
                        item.collection
                            .records
                            .length,

                    score:
                        item.qualityScore,
                }),
            ),
    };
}


function compareSnapshots(
    before:
        StructuralSnapshot,

    after:
        StructuralSnapshot,
): GrowthResult[] {

    return before.focusCollections.map(
        beforeCollection => {

            const matching =
                after.focusCollections.find(
                    candidate =>
                        candidate.schemaFingerprint
                        === beforeCollection
                            .schemaFingerprint,
                );


            if (
                matching === undefined
            ) {

                return {
                    schemaFingerprint:
                        beforeCollection
                            .schemaFingerprint
                            .slice(
                                0,
                                12,
                            ),

                    beforeRecords:
                        beforeCollection.records,

                    afterRecords:
                        0,

                    novelRecords:
                        0,

                    grew:
                        false,
                };
            }


            const beforeRecords =
                new Set(
                    beforeCollection
                        .recordFingerprints,
                );


            const novelRecords =
                matching
                    .recordFingerprints
                    .filter(
                        fingerprint =>
                            !beforeRecords.has(
                                fingerprint,
                            ),
                    )
                    .length;


            return {
                schemaFingerprint:
                    beforeCollection
                        .schemaFingerprint
                        .slice(
                            0,
                            12,
                        ),

                beforeRecords:
                    beforeCollection.records,

                afterRecords:
                    matching.records,

                novelRecords,

                grew:
                    (
                        matching.records
                        > beforeCollection.records
                    )
                    && (
                        novelRecords > 0
                    ),
            };
        },
    );
}


async function discoverActivationCandidates(
    page:
        Page,
) {

    const snapshot =
        await createStructuralSnapshot(
            page,
        );


    const html =
        await page.content();


    const detector =
        new StructuralActivationContinuationDetector();


    const continuation =
        await detector.discover({
            html,

            currentUrl:
                page.url(),

            focusCollectionPaths:
                snapshot.focusCollections
                    .map(
                        collection =>
                            collection.parentPath,
                    ),
        });


    return {
        snapshot,

        candidates:
            continuation.candidates
                .filter(
                    candidate =>
                        candidate.action.kind
                        === 'ACTIVATE',
                ),
    };
}


async function installSafetyGuard(
    context:
        BrowserContext,

    page:
        Page,
) {

    let blockedUnsafeRequests =
        0;

    let blockedNavigations =
        0;


    await context.route(
        '**/*',
        async route => {

            const request =
                route.request();


            const method =
                request.method()
                    .toUpperCase();


            /**
             * Prevent non-read network operations.
             */
            if (
                method !== 'GET'
                && method !== 'HEAD'
                && method !== 'OPTIONS'
            ) {

                blockedUnsafeRequests +=
                    1;


                await route.abort();

                return;
            }


            /**
             * This activation probe only validates
             * same-page collection growth.
             *
             * Navigation continuation is handled
             * separately by NAVIGATE candidates.
             */
            if (
                request.isNavigationRequest()
            ) {

                try {

                    const requestPage =
                        request.frame()
                            .page();


                    if (
                        requestPage
                        !== page
                    ) {

                        blockedNavigations +=
                            1;


                        await route.abort();

                        return;
                    }


                    if (
                        request.frame()
                        === page.mainFrame()
                    ) {

                        blockedNavigations +=
                            1;


                        await route.abort();

                        return;
                    }

                } catch {

                    blockedNavigations +=
                        1;


                    await route.abort();

                    return;
                }
            }


            await route.continue();
        },
    );


    return {
        getBlockedUnsafeRequests:
            () =>
                blockedUnsafeRequests,

        getBlockedNavigations:
            () =>
                blockedNavigations,
    };
}


async function createLoadedPage(
    browser:
        Browser,

    url:
        string,
) {

    const context =
        await browser.newContext({
            serviceWorkers:
                'block',
        });


    const page =
        await context.newPage();


    await page.goto(
        url,
        {
            waitUntil:
                'domcontentloaded',

            timeout:
                60_000,
        },
    );


    await page.waitForTimeout(
        3_000,
    );


    return {
        context,
        page,
    };
}


async function probeCandidate(
    browser:
        Browser,

    url:
        string,

    expectedElementPath:
        string,

    rank:
        number,
): Promise<ProbeResult> {

    const {
        context,
        page,
    } =
        await createLoadedPage(
            browser,
            url,
        );


    try {

        const discovered =
            await discoverActivationCandidates(
                page,
            );


        const candidate =
            discovered.candidates.find(
                item =>
                    (
                        item.action.kind
                        === 'ACTIVATE'
                    )
                    && (
                        item.action.elementPath
                        === expectedElementPath
                    ),
            );


        if (
            candidate === undefined
            || candidate.action.kind
                !== 'ACTIVATE'
        ) {

            return {
                rank,

                elementPath:
                    expectedElementPath,

                status:
                    'CANDIDATE_NOT_REDISCOVERED',

                accepted:
                    false,

                blockedUnsafeRequests:
                    0,

                blockedNavigations:
                    0,

                growth:
                    [],
            };
        }


        const before =
            discovered.snapshot;


        const safety =
            await installSafetyGuard(
                context,
                page,
            );


        const locator =
            page.locator(
                candidate.action
                    .elementPath,
            );


        const count =
            await locator.count();


        if (
            count !== 1
        ) {

            return {
                rank,

                elementPath:
                    candidate.action
                        .elementPath,

                status:
                    (
                        count === 0
                            ? 'ELEMENT_NOT_FOUND'
                            : 'ELEMENT_NOT_UNIQUE'
                    ),

                accepted:
                    false,

                blockedUnsafeRequests:
                    safety
                        .getBlockedUnsafeRequests(),

                blockedNavigations:
                    safety
                        .getBlockedNavigations(),

                growth:
                    [],
            };
        }


        try {

            /**
             * Actionability check only.
             * Does not activate.
             */
            await locator.click({
                trial:
                    true,

                timeout:
                    3_000,
            });

        } catch {

            return {
                rank,

                elementPath:
                    candidate.action
                        .elementPath,

                status:
                    'NOT_ACTIONABLE',

                accepted:
                    false,

                blockedUnsafeRequests:
                    safety
                        .getBlockedUnsafeRequests(),

                blockedNavigations:
                    safety
                        .getBlockedNavigations(),

                growth:
                    [],
            };
        }


        try {

            await locator.click({
                timeout:
                    3_000,

                noWaitAfter:
                    true,
            });

        } catch {

            return {
                rank,

                elementPath:
                    candidate.action
                        .elementPath,

                status:
                    'ACTIVATION_FAILED',

                accepted:
                    false,

                blockedUnsafeRequests:
                    safety
                        .getBlockedUnsafeRequests(),

                blockedNavigations:
                    safety
                        .getBlockedNavigations(),

                growth:
                    [],
            };
        }


        let bestGrowth:
            GrowthResult[] =
            [];


        let accepted =
            false;


        /**
         * Bounded observation window.
         */
        for (
            let attempt = 0;
            attempt < 4;
            attempt += 1
        ) {

            await page.waitForTimeout(
                1_000,
            );


            const after =
                await createStructuralSnapshot(
                    page,
                );


            const growth =
                compareSnapshots(
                    before,
                    after,
                );


            bestGrowth =
                growth;


            if (
                growth.some(
                    item =>
                        item.grew,
                )
            ) {

                accepted =
                    true;

                break;
            }
        }


        return {
            rank,

            elementPath:
                candidate.action
                    .elementPath,

            status:
                accepted
                    ? 'VALIDATED_COLLECTION_GROWTH'
                    : 'NO_COLLECTION_GROWTH',

            accepted,

            blockedUnsafeRequests:
                safety
                    .getBlockedUnsafeRequests(),

            blockedNavigations:
                safety
                    .getBlockedNavigations(),

            growth:
                bestGrowth,
        };


    } finally {

        await context.close();
    }
}


async function main() {

    const url =
        process.argv[2];


    if (
        typeof url !== 'string'
        || url.trim().length === 0
    ) {

        throw new Error(
            'Provide a URL as the first argument.',
        );
    }


    const browser =
        await chromium.launch({
            headless:
                true,
        });


    try {

        /**
         * Baseline page performs discovery only.
         * No activation occurs here.
         */
        const baseline =
            await createLoadedPage(
                browser,
                url,
            );


        let baselineCandidates:
            {
                rank:
                    number;

                elementPath:
                    string;
            }[];


        try {

            const discovered =
                await discoverActivationCandidates(
                    baseline.page,
                );


            baselineCandidates =
                discovered.candidates
                    .map(
                        (
                            candidate,
                            index,
                        ) => {

                            if (
                                candidate.action.kind
                                !== 'ACTIVATE'
                            ) {

                                return undefined;
                            }


                            return {
                                rank:
                                    index + 1,

                                elementPath:
                                    candidate.action
                                        .elementPath,
                            };
                        },
                    )
                    .filter(
                        (
                            candidate,
                        ): candidate is {
                            rank:
                                number;

                            elementPath:
                                string;
                        } =>
                            candidate
                            !== undefined,
                    );


            console.log(
                '\n==============================',
            );

            console.log(
                'ISOLATED ACTIVATION GROWTH PROBE',
            );

            console.log(
                '==============================\n',
            );


            console.log(
                `Baseline URL: ${baseline.page.url()}`,
            );


            console.log(
                `Candidates: ${baselineCandidates.length}`,
            );


        } finally {

            await baseline.context.close();
        }


        const results:
            ProbeResult[] =
            [];


        /**
         * Hard bounded candidate count.
         *
         * The detector should already have reduced
         * the candidate set considerably.
         */
        const candidatesToProbe =
            baselineCandidates.slice(
                0,
                5,
            );


        for (
            const candidate
            of candidatesToProbe
        ) {

            console.log(
                `\nProbing candidate ${candidate.rank}...`,
            );


            const result =
                await probeCandidate(
                    browser,
                    url,
                    candidate.elementPath,
                    candidate.rank,
                );


            results.push(
                result,
            );


            console.log(
                `Status: ${result.status}`,
            );
        }


        console.log(
            '\n--- PROBE SUMMARY ---\n',
        );


        console.table(
            results.map(
                result => ({
                    rank:
                        result.rank,

                    status:
                        result.status,

                    accepted:
                        result.accepted,

                    blockedUnsafeRequests:
                        result.blockedUnsafeRequests,

                    blockedNavigations:
                        result.blockedNavigations,
                }),
            ),
        );


        console.log(
            '\n--- COLLECTION GROWTH ---\n',
        );


        for (
            const result
            of results
        ) {

            console.log(
                `Candidate ${result.rank}:`,
            );


            console.table(
                result.growth,
            );
        }


    } finally {

        await browser.close();
    }
}


main()
    .catch(
        error => {

            console.error(
                error,
            );

            process.exitCode =
                1;
        },
    );