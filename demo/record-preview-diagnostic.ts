import {
    PlaywrightRenderer,
} from '../src/browser/playwright-renderer.js';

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
    RecordFieldCandidate,
    RecordSchemaField,
} from '../src/record-discovery/contracts/record-discovery.js';


const MAX_COLLECTIONS_TO_SHOW =
    5;


const MAX_VALUES_PER_FIELD =
    3;


const MAX_VALUE_LENGTH =
    120;


function truncate(
    value:
        string,

    maxLength =
        MAX_VALUE_LENGTH,
): string {

    const normalized =
        value
            .replace(
                /\s+/gu,
                ' ',
            )
            .trim();


    if (
        normalized.length
        <= maxLength
    ) {

        return normalized;
    }


    return (
        normalized.slice(
            0,
            maxLength,
        )
        + '…'
    );
}


function normalizeValue(
    value:
        string,
): string {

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


function getFieldsForSchema(
    collection:
        CollectionCandidate,

    schemaField:
        RecordSchemaField,
): RecordFieldCandidate[] {

    return collection.records
        .flatMap(
            record =>
                record.fields,
        )
        .filter(
            field =>
                field.fieldKey
                === schemaField.fieldKey,
        );
}


function getRepresentativeValues(
    fields:
        readonly RecordFieldCandidate[],
): string[] {

    const result:
        string[] =
        [];


    const seen =
        new Set<string>();


    for (
        const field
        of fields
    ) {

        const value =
            truncate(
                field.value,
            );


        const normalized =
            normalizeValue(
                value,
            );


        if (
            normalized.length === 0
            || seen.has(
                normalized,
            )
        ) {

            continue;
        }


        seen.add(
            normalized,
        );


        result.push(
            value,
        );


        if (
            result.length
            >= MAX_VALUES_PER_FIELD
        ) {

            break;
        }
    }


    return result;
}


function getInteractionSummary(
    fields:
        readonly RecordFieldCandidate[],
): string {

    const counts =
        new Map<
            string,
            number
        >();


    for (
        const field
        of fields
    ) {

        const interaction =
            field.interaction
            ?? 'CONTENT';


        counts.set(
            interaction,
            (
                counts.get(
                    interaction,
                )
                ?? 0
            )
            + 1,
        );
    }


    return [
        ...counts.entries(),
    ]
        .map(
            (
                [
                    interaction,
                    count,
                ],
            ) =>
                `${interaction}:${count}`,
        )
        .join(
            ', ',
        );
}


function getSourceSummary(
    fields:
        readonly RecordFieldCandidate[],
): string {

    return [
        ...new Set(
            fields.map(
                field =>
                    field.source,
            ),
        ),
    ].join(
        ', ',
    );
}


function getAverageConfidence(
    fields:
        readonly RecordFieldCandidate[],
): number {

    if (
        fields.length === 0
    ) {

        return 0;
    }


    return (
        fields.reduce(
            (
                total,
                field,
            ) =>
                total
                + field.confidence,

            0,
        )
        / fields.length
    );
}


async function main() {

    const inputUrl =
        process.argv[2];


    if (
        typeof inputUrl !== 'string'
        || inputUrl.trim().length === 0
    ) {

        throw new Error(
            'Provide a URL as the first argument.',
        );
    }


    const renderer =
        new PlaywrightRenderer();


    console.log(
        '\n==========================================',
    );

    console.log(
        'RECORD-FIRST SCRAPABLE DATA DIAGNOSTIC',
    );

    console.log(
        '==========================================\n',
    );
   

    console.log(
        `URL: ${inputUrl}`,
    );


    const rendered =
        await renderer.render(
            inputUrl,
            {
                settleTimeMs:
                    1_000,

                headless:
                    false,
            },
        );


    console.log(
        `Final URL: ${rendered.finalUrl}`,
    );


    const discoveryService =
        new RecordDiscoveryService();


    const discovery =
        await discoveryService.discover({
            html:
                rendered.html,

            url:
                rendered.finalUrl,
        });


    console.log(
        '\n--- RAW RECORD DISCOVERY ---',
    );


    console.table([
        {
            standaloneRecords:
                discovery.records.length,

            collections:
                discovery.collections.length,
        },
    ]);


    const ranker =
        new CollectionQualityRanker();


    const ranked =
        ranker.rank(
            discovery.collections,
        );


    const suppressor =
        new CollectionRedundancySuppressor();


    const suppression =
        suppressor.suppress(
            ranked,
        );


    console.log(
        '\n--- COLLECTION REDUNDANCY ---',
    );


    console.table([
        {
            originalCollections:
                discovery.collections.length,

            retainedCollections:
                suppression.retained.length,

            suppressedCollections:
                suppression.suppressed.length,
        },
    ]);


    console.log(
        '\n--- TOP RETAINED COLLECTIONS ---',
    );


    console.table(
        suppression.retained
            .slice(
                0,
                MAX_COLLECTIONS_TO_SHOW,
            )
            .map(
                (
                    rankedCollection,
                    index,
                ) => ({

                    rank:
                        index + 1,

                    collectionId:
                        rankedCollection
                            .collection
                            .collectionId,

                    quality:
                        Number(
                            rankedCollection
                                .qualityScore
                                .toFixed(
                                    3,
                                ),
                        ),

                    records:
                        rankedCollection
                            .collection
                            .records
                            .length,

                    schemaFields:
                        rankedCollection
                            .collection
                            .schema
                            .length,

                    structural:
                        Number(
                            rankedCollection
                                .metrics
                                .structuralConfidence
                                .toFixed(
                                    3,
                                ),
                        ),

                    schemaCoverage:
                        Number(
                            rankedCollection
                                .metrics
                                .averageSchemaCoverage
                                .toFixed(
                                    3,
                                ),
                        ),

                    structuredEvidence:
                        Number(
                            rankedCollection
                                .metrics
                                .structuredEvidenceRatio
                                .toFixed(
                                    3,
                                ),
                        ),

                    contentEvidence:
                        Number(
                            rankedCollection
                                .metrics
                                .contentEvidenceRatio
                                .toFixed(
                                    3,
                                ),
                        ),

                    valueVariation:
                        Number(
                            rankedCollection
                                .metrics
                                .valueVariationScore
                                .toFixed(
                                    3,
                                ),
                        ),
                }),
            ),
    );


    const best =
        suppression.retained[0];


    if (
        best === undefined
    ) {

        console.log(
            '\nNo repeated record collection was retained.',
        );


        console.log(
            'Record-first preview would fall back to page-property discovery.',
        );


        return;
    }


    const collection =
        best.collection;


    console.log(
        '\n==========================================',
    );

    console.log(
        'BEST RECORD COLLECTION',
    );

    console.log(
        '==========================================\n',
    );


    console.table([
        {
            collectionId:
                collection.collectionId,

            qualityScore:
                Number(
                    best.qualityScore
                        .toFixed(
                            3,
                        ),
                ),

            records:
                collection.records.length,

            schemaFields:
                collection.schema.length,

            parentPath:
                collection.parentPath,
        },
    ]);


    console.log(
        '\n--- RECORD-SPECIFIC SCRAPABLE FIELDS ---',
    );


    const fieldPreview =
        collection.schema.map(
            schemaField => {

                const fields =
                    getFieldsForSchema(
                        collection,
                        schemaField,
                    );


                const nonControlFields =
                    fields.filter(
                        field =>
                            field.interaction
                            !== 'CONTROL',
                    );


                const usableFields =
                    nonControlFields.length > 0
                        ? nonControlFields
                        : fields;


                const representativeValues =
                    getRepresentativeValues(
                        usableFields,
                    );


                return {

                    fieldKey:
                        schemaField.fieldKey,

                    label:
                        schemaField.label
                        ?? '',

                    occurrenceCount:
                        schemaField
                            .occurrenceCount,

                    coveragePercent:
                        Number(
                            (
                                schemaField.coverage
                                * 100
                            ).toFixed(
                                1,
                            ),
                        ),

                    averageConfidence:
                        Number(
                            getAverageConfidence(
                                fields,
                            )
                                .toFixed(
                                    3,
                                ),
                        ),

                    source:
                        getSourceSummary(
                            fields,
                        ),

                    interaction:
                        getInteractionSummary(
                            fields,
                        ),

                    relativePath:
                        schemaField
                            .relativePath,

                    sample1:
                        representativeValues[0]
                        ?? '',

                    sample2:
                        representativeValues[1]
                        ?? '',

                    sample3:
                        representativeValues[2]
                        ?? '',
                };
            },
        );


    console.table(
        fieldPreview,
    );


    console.log(
        '\n--- RECORD EXAMPLES ---',
    );


    for (
        const record
        of collection.records.slice(
            0,
            3,
        )
    ) {

        console.log(
            `\n${record.recordId}`,
        );


        console.table(
            record.fields
                .filter(
                    field =>
                        field.interaction
                        !== 'CONTROL',
                )
                .map(
                    field => ({

                        fieldKey:
                            field.fieldKey,

                        label:
                            field.label
                            ?? '',

                        value:
                            truncate(
                                field.value,
                            ),

                        source:
                            field.source,

                        interaction:
                            field.interaction
                            ?? 'CONTENT',

                        confidence:
                            Number(
                                field.confidence
                                    .toFixed(
                                        3,
                                    ),
                            ),
                    }),
                ),
        );
    }


    console.log(
        '\n==========================================',
    );

    console.log(
        'DIAGNOSTIC COMPLETE',
    );

    console.log(
        '==========================================\n',
    );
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