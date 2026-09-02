import {
    chromium,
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


        const html =
            await page.content();


        const recordDiscovery =
            new RecordDiscoveryService();


        const result =
            await recordDiscovery.discover({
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


        const structuredFocus =
            suppression.retained
                .filter(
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


        const fallbackFocus =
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
            structuredFocus.length > 0
                ? structuredFocus
                : fallbackFocus;


        const focusCollectionPaths =
            focus.map(
                item =>
                    item.collection
                        .parentPath,
            );


        console.log(
            '\n==============================',
        );

        console.log(
            'ACTIVATION CONTINUATION DIAGNOSTIC',
        );

        console.log(
            '==============================\n',
        );


        console.log(
            `Current URL: ${page.url()}`,
        );

        console.log(
            `Focus collections: ${focusCollectionPaths.length}`,
        );


        console.log(
            '\n--- FOCUS COLLECTIONS ---\n',
        );


        console.table(
            focus.map(
                item => ({
                    collectionId:
                        item.collection
                            .collectionId,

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

                    structuredPercent:
                        Number(
                            (
                                item.metrics
                                    .structuredEvidenceRatio
                                * 100
                            ).toFixed(
                                1,
                            ),
                        ),

                    parentPath:
                        item.collection
                            .parentPath,
                }),
            ),
        );


        const detector =
            new StructuralActivationContinuationDetector();


        const continuation =
            await detector.discover({
                html,

                currentUrl:
                    page.url(),

                focusCollectionPaths,
            });
        
        const retainedContentRegions =
    suppression.retained
        .filter(
            item =>
                item.collection
                    .records
                    .length
                > 0,
        )
        .map(
            item => ({
                collectionId:
                    item.collection
                        .collectionId,

                parentPath:
                    item.collection
                        .parentPath,

                score:
                    item.qualityScore,
            }),
        );


function findContainingCollections(
    elementPath:
        string,
) {

    return retainedContentRegions
        .filter(
            region =>
                (
                    elementPath
                    === region.parentPath
                )
                || elementPath.startsWith(
                    `${region.parentPath} > `,
                ),
        )
        .map(
            region =>
                region.collectionId,
        );
}

        console.log(
            '\n--- ACTIVATION CANDIDATES ---\n',
        );


        console.log(
            `Candidates: ${continuation.candidates.length}`,
        );


        console.table(
    continuation.candidates.map(
        (
            candidate,
            index,
        ) => {

            if (
                candidate.action.kind
                !== 'ACTIVATE'
            ) {

                return {
                    rank:
                        index + 1,

                    kind:
                        candidate.action.kind,

                    confidence:
                        candidate.confidence,

                    insideRetainedCollection:
                        false,

                    containingCollections:
                        '',

                    elementPath:
                        '',
                };
            }


            const containingCollections =
                findContainingCollections(
                    candidate.action
                        .elementPath,
                );


            return {
                rank:
                    index + 1,

                kind:
                    candidate.action.kind,

                confidence:
                    candidate.confidence,

                insideRetainedCollection:
                    containingCollections
                        .length
                    > 0,

                containingCollections:
                    containingCollections
                        .join(
                            ', ',
                        ),

                elementPath:
                    candidate.action
                        .elementPath,

                evidence:
                    candidate.evidence
                        .map(
                            evidence =>
                                (
                                    `${evidence.type}:`
                                    + evidence.signal
                                ),
                        )
                        .join(
                            ' | ',
                        ),
            };
        },
    ),
);

const activationCandidates =
    continuation.candidates.filter(
        candidate =>
            candidate.action.kind
            === 'ACTIVATE',
    );


const candidatesInsideContent =
    activationCandidates.filter(
        candidate => {

            if (
                candidate.action.kind
                !== 'ACTIVATE'
            ) {

                return false;
            }


            return (
                findContainingCollections(
                    candidate.action
                        .elementPath,
                ).length
                > 0
            );
        },
    );


console.log(
    '\n--- CANDIDATE CONTAINMENT SUMMARY ---\n',
);


console.table([
    {
        totalCandidates:
            activationCandidates.length,

        insideRetainedCollections:
            candidatesInsideContent.length,

        outsideRetainedCollections:
            activationCandidates.length
            - candidatesInsideContent.length,
    },
]);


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