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


        const service =
            new RecordDiscoveryService();


        const result =
            await service.discover({
                html,
                url,
            });


        console.log(
            '\n==============================',
        );

        console.log(
            'RECORD DISCOVERY RESULT',
        );

        console.log(
            '==============================\n',
        );


        console.log(
            `Standalone records: ${result.records.length}`,
        );

        console.log(
            `Collections: ${result.collections.length}`,
        );


        const qualityRanker =
            new CollectionQualityRanker();


        const rankedCollections =
            qualityRanker.rank(
                result.collections,
            );


        console.log(
            '\n--- COLLECTION QUALITY RANKING ---\n',
        );


        console.table(
            rankedCollections.map(
                (
                    ranked,
                    index,
                ) => {

                    const fields =
                        ranked.collection
                            .records
                            .flatMap(
                                record =>
                                    record.fields,
                            );


                    const interactionPercent =
                        (
                            interaction:
                                'CONTENT'
                                | 'LINK'
                                | 'CONTROL',
                        ): number => {

                            if (
                                fields.length === 0
                            ) {

                                return 0;
                            }


                            const count =
                                fields.filter(
                                    field =>
                                        (
                                            field.interaction
                                            ?? 'CONTENT'
                                        )
                                        === interaction,
                                ).length;


                            return Number(
                                (
                                    (
                                        count
                                        / fields.length
                                    )
                                    * 100
                                ).toFixed(
                                    1,
                                ),
                            );
                        };


                    return {
                        rank:
                            index + 1,

                        collectionId:
                            ranked.collection
                                .collectionId,

                        score:
                            Number(
                                ranked.qualityScore
                                    .toFixed(
                                        3,
                                    ),
                            ),

                        records:
                            ranked.collection
                                .records
                                .length,

                        schemaFields:
                            ranked.collection
                                .schema
                                .length,

                        structuredPercent:
                            Number(
                                (
                                    ranked.metrics
                                        .structuredEvidenceRatio
                                    * 100
                                ).toFixed(
                                    1,
                                ),
                            ),

                        nonEmptyPercent:
                            Number(
                                (
                                    ranked.metrics
                                        .nonEmptyRecordRatio
                                    * 100
                                ).toFixed(
                                    1,
                                ),
                            ),

                        schemaCoveragePercent:
                            Number(
                                (
                                    ranked.metrics
                                        .averageSchemaCoverage
                                    * 100
                                ).toFixed(
                                    1,
                                ),
                            ),

                        fieldBreadth:
                            Number(
                                ranked.metrics
                                    .fieldBreadthScore
                                    .toFixed(
                                        3,
                                    ),
                            ),

                        variation:
                            Number(
                                ranked.metrics
                                    .valueVariationScore
                                    .toFixed(
                                        3,
                                    ),
                            ),

                        contentPercent:
                            interactionPercent(
                                'CONTENT',
                            ),

                        linkPercent:
                            interactionPercent(
                                'LINK',
                            ),

                        controlPercent:
                            interactionPercent(
                                'CONTROL',
                            ),
                    };
                },
            ),
        );


        const redundancySuppressor =
            new CollectionRedundancySuppressor();


        const suppressionResult =
            redundancySuppressor.suppress(
                rankedCollections,
            );


        const rankByCollectionId =
            new Map(
                rankedCollections.map(
                    (
                        item,
                        index,
                    ) => [
                        item.collection
                            .collectionId,

                        index + 1,
                    ],
                ),
            );


        console.log(
            '\n--- COLLECTION SUPPRESSION SUMMARY ---\n',
        );


        console.log(
            `Original collections: ${rankedCollections.length}`,
        );

        console.log(
            `Retained collections: ${suppressionResult.retained.length}`,
        );

        console.log(
            `Suppressed collections: ${suppressionResult.suppressed.length}`,
        );


        console.log(
            '\n--- RETAINED COLLECTIONS ---\n',
        );


        console.table(
            suppressionResult.retained.map(
                item => {

                    const fields =
                        item.collection
                            .records
                            .flatMap(
                                record =>
                                    record.fields,
                            );


                    const controlCount =
                        fields.filter(
                            field =>
                                field.interaction
                                === 'CONTROL',
                        ).length;


                    const controlPercent =
                        fields.length === 0
                            ? 0
                            : Number(
                                (
                                    (
                                        controlCount
                                        / fields.length
                                    )
                                    * 100
                                ).toFixed(
                                    1,
                                ),
                            );


                    return {
                        originalRank:
                            rankByCollectionId.get(
                                item.collection
                                    .collectionId,
                            )
                            ?? 0,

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

                        coveragePercent:
                            Number(
                                (
                                    item.metrics
                                        .averageSchemaCoverage
                                    * 100
                                ).toFixed(
                                    1,
                                ),
                            ),

                        controlPercent,
                    };
                },
            ),
        );


        console.log(
            '\n--- SUPPRESSED COLLECTIONS ---\n',
        );


        console.table(
            suppressionResult.suppressed.map(
                item => ({
                    originalRank:
                        rankByCollectionId.get(
                            item.ranked
                                .collection
                                .collectionId,
                        )
                        ?? 0,

                    collectionId:
                        item.ranked
                            .collection
                            .collectionId,

                    score:
                        Number(
                            item.ranked
                                .qualityScore
                                .toFixed(
                                    3,
                                ),
                        ),

                    reason:
                        item.reason,

                    retainedBy:
                        item.retainedCollectionId,

                    records:
                        item.ranked
                            .collection
                            .records
                            .length,

                    schemaFields:
                        item.ranked
                            .collection
                            .schema
                            .length,
                }),
            ),
        );


        console.log(
            '\n--- STANDALONE RECORDS ---\n',
        );


        result.records
            .slice(
                0,
                20,
            )
            .forEach(
                (
                    record,
                    index,
                ) => {

                    console.log(
                        `Record ${index + 1}`,
                    );

                    console.log(
                        `confidence: ${record.confidence}`,
                    );

                    console.log(
                        `rootPath: ${record.rootPath}`,
                    );


                    console.table(
                        record.fields.map(
                            field => ({
                                label:
                                    field.label
                                    ?? '',

                                value:
                                    field.value,

                                source:
                                    field.source,

                                interaction:
                                    field.interaction
                                    ?? 'CONTENT',

                                confidence:
                                    field.confidence,

                                relativePath:
                                    field.relativePath,
                            }),
                        ),
                    );


                    console.log(
                        '',
                    );
                },
            );


        console.log(
            '\n--- COLLECTIONS ---\n',
        );


        result.collections
            .slice(
                0,
                20,
            )
            .forEach(
                (
                    collection,
                    index,
                ) => {

                    console.log(
                        `Collection ${index + 1}`,
                    );

                    console.log(
                        `confidence: ${collection.confidence}`,
                    );

                    console.log(
                        `records: ${collection.records.length}`,
                    );

                    console.log(
                        `schema fields: ${collection.schema.length}`,
                    );

                    console.log(
                        `parentPath: ${collection.parentPath}`,
                    );


                    console.table(
                        collection.schema.map(
                            field => ({
                                fieldKey:
                                    field.fieldKey,

                                label:
                                    field.label
                                    ?? '',

                                occurrenceCount:
                                    field.occurrenceCount,

                                coverage:
                                    field.coverage,

                                relativePath:
                                    field.relativePath,
                            }),
                        ),
                    );


                    console.log(
                        '\nFirst record sample:\n',
                    );


                    const firstRecord =
                        collection.records[0];


                    if (
                        firstRecord !== undefined
                    ) {

                        console.table(
                            firstRecord.fields.map(
                                field => ({
                                    label:
                                        field.label
                                        ?? '',

                                    value:
                                        field.value,

                                    source:
                                        field.source,

                                    interaction:
                                        field.interaction
                                        ?? 'CONTENT',

                                    confidence:
                                        field.confidence,
                                }),
                            ),
                        );
                    }


                    console.log(
                        '',
                    );
                },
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

            throw error;
        },
    );