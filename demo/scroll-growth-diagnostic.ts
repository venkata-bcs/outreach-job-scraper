import {
    chromium,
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

import type {
    CollectionCandidate,
} from '../src/record-discovery/contracts/record-discovery.js';


interface CollectionSnapshot {

    collectionId:
        string;

    fingerprint:
        string;

    score:
        number;

    records:
        number;

    schemaFields:
        number;
}


interface PageSnapshot {

    step:
        number;

    scrollY:
        number;

    scrollHeight:
        number;

    htmlLength:
        number;

    collectionCount:
        number;

    retainedCount:
        number;

    topCollections:
        CollectionSnapshot[];
}


function createCollectionFingerprint(
    collection:
        CollectionCandidate,
): string {

    const schemaIdentity =
        collection.schema
            .map(
                field =>
                    field.fieldKey,
            )
            .sort()
            .join(
                '|',
            );


    if (
        schemaIdentity.length > 0
    ) {

        return (
            `schema:${schemaIdentity}`
        );
    }


    const structuralIdentity =
        collection.records
            .slice(
                0,
                3,
            )
            .flatMap(
                record =>
                    record.fields.map(
                        field =>
                            field.fieldKey,
                    ),
            )
            .sort()
            .join(
                '|',
            );


    return (
        `structure:${structuralIdentity}`
    );
}


async function createSnapshot(
    page:
        Page,

    step:
        number,

    discoveryService:
        RecordDiscoveryService,

    qualityRanker:
        CollectionQualityRanker,

    suppressor:
        CollectionRedundancySuppressor,
): Promise<PageSnapshot> {

    const html =
        await page.content();


    const result =
        await discoveryService.discover({
            html,

            url:
                page.url(),
        });


    const ranked =
        qualityRanker.rank(
            result.collections,
        );


    const suppressed =
        suppressor.suppress(
            ranked,
        );


    const pageMetrics =
        await page.evaluate(
            `
            (() => ({
                scrollY:
                    window.scrollY,

                scrollHeight:
                    document.documentElement
                        .scrollHeight
            }))()
            `,
        ) as {
            scrollY:
                number;

            scrollHeight:
                number;
        };


    const topCollections =
        suppressed.retained
            .slice(
                0,
                10,
            )
            .map(
                item => ({
                    collectionId:
                        item.collection
                            .collectionId,

                    fingerprint:
                        createCollectionFingerprint(
                            item.collection,
                        ),

                    score:
                        Number(
                            item.qualityScore
                                .toFixed(
                                    3,
                                ),
                        ),

                    records:
                        item.collection
                            .records
                            .length,

                    schemaFields:
                        item.collection
                            .schema
                            .length,
                }),
            );


    return {
        step,

        scrollY:
            pageMetrics.scrollY,

        scrollHeight:
            pageMetrics.scrollHeight,

        htmlLength:
            html.length,

        collectionCount:
            result.collections
                .length,

        retainedCount:
            suppressed.retained
                .length,

        topCollections,
    };
}


function compareSnapshots(
    previous:
        PageSnapshot,

    current:
        PageSnapshot,
) {

    const previousByFingerprint =
        new Map(
            previous.topCollections.map(
                collection => [
                    collection.fingerprint,
                    collection,
                ],
            ),
        );


    const collectionGrowth =
        current.topCollections
            .map(
                collection => {

                    const previousCollection =
                        previousByFingerprint.get(
                            collection.fingerprint,
                        );


                    if (
                        previousCollection
                        === undefined
                    ) {

                        return {
                            fingerprint:
                                collection.fingerprint,

                            previousRecords:
                                0,

                            currentRecords:
                                collection.records,

                            growth:
                                collection.records,

                            status:
                                'NEW_STRUCTURE',
                        };
                    }


                    return {
                        fingerprint:
                            collection.fingerprint,

                        previousRecords:
                            previousCollection.records,

                        currentRecords:
                            collection.records,

                        growth:
                            collection.records
                            - previousCollection.records,

                        status:
                            collection.records
                            > previousCollection.records
                                ? 'GREW'
                                : 'UNCHANGED',
                    };
                },
            )
            .filter(
                item =>
                    item.growth > 0,
            );


    return {
        scrollHeightGrowth:
            current.scrollHeight
            - previous.scrollHeight,

        htmlGrowth:
            current.htmlLength
            - previous.htmlLength,

        collectionCountGrowth:
            current.collectionCount
            - previous.collectionCount,

        retainedCountGrowth:
            current.retainedCount
            - previous.retainedCount,

        collectionGrowth,
    };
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

        const page =
            await browser.newPage();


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


        const discoveryService =
            new RecordDiscoveryService();


        const qualityRanker =
            new CollectionQualityRanker();


        const suppressor =
            new CollectionRedundancySuppressor();


        const snapshots:
            PageSnapshot[] =
            [];


        const initial =
            await createSnapshot(
                page,
                0,
                discoveryService,
                qualityRanker,
                suppressor,
            );


        snapshots.push(
            initial,
        );


        console.log(
            '\n==============================',
        );

        console.log(
            'SCROLL GROWTH DIAGNOSTIC',
        );

        console.log(
            '==============================\n',
        );


        console.log(
            `Current URL: ${page.url()}`,
        );


        console.log(
            '\n--- INITIAL STATE ---\n',
        );


        console.table([
            {
                step:
                    initial.step,

                scrollY:
                    initial.scrollY,

                scrollHeight:
                    initial.scrollHeight,

                htmlLength:
                    initial.htmlLength,

                collections:
                    initial.collectionCount,

                retained:
                    initial.retainedCount,
            },
        ]);


        console.log(
            '\n--- INITIAL TOP COLLECTIONS ---\n',
        );


        console.table(
            initial.topCollections,
        );


        const maxSteps =
            5;


        for (
            let step = 1;
            step <= maxSteps;
            step += 1
        ) {

            /**
             * Generic forward scroll.
             *
             * No selectors, text, classes, IDs,
             * domains or website concepts.
             */
            await page.evaluate(
                `
                (() => {

                    window.scrollTo({
                        top:
                            document.documentElement
                                .scrollHeight,

                        behavior:
                            'instant'
                    });

                })()
                `,
            );


            await page.waitForTimeout(
                2_000,
            );


            const current =
                await createSnapshot(
                    page,
                    step,
                    discoveryService,
                    qualityRanker,
                    suppressor,
                );


            const previous =
                snapshots[
                    snapshots.length - 1
                ]!;


            const comparison =
                compareSnapshots(
                    previous,
                    current,
                );


            snapshots.push(
                current,
            );


            console.log(
                `\n--- STEP ${step} ---\n`,
            );


            console.table([
                {
                    step,

                    scrollY:
                        current.scrollY,

                    scrollHeight:
                        current.scrollHeight,

                    scrollHeightGrowth:
                        comparison
                            .scrollHeightGrowth,

                    htmlGrowth:
                        comparison
                            .htmlGrowth,

                    collections:
                        current.collectionCount,

                    collectionCountGrowth:
                        comparison
                            .collectionCountGrowth,

                    retained:
                        current.retainedCount,

                    retainedGrowth:
                        comparison
                            .retainedCountGrowth,
                },
            ]);


            console.log(
                '\nCollection growth:\n',
            );


            console.table(
                comparison.collectionGrowth,
            );


            const meaningfulGrowth =
                comparison
                    .collectionGrowth
                    .some(
                        item =>
                            item.status
                            === 'GREW',
                    );


            if (
                comparison.scrollHeightGrowth
                    === 0
                && comparison.htmlGrowth
                    === 0
                && !meaningfulGrowth
            ) {

                console.log(
                    '\nNo further structural growth detected.',
                );

                break;
            }
        }


        console.log(
            '\n--- FINAL SUMMARY ---\n',
        );


        console.table(
            snapshots.map(
                snapshot => ({
                    step:
                        snapshot.step,

                    scrollY:
                        snapshot.scrollY,

                    scrollHeight:
                        snapshot.scrollHeight,

                    htmlLength:
                        snapshot.htmlLength,

                    collections:
                        snapshot.collectionCount,

                    retained:
                        snapshot.retainedCount,
                }),
            ),
        );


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