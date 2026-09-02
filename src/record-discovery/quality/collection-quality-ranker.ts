import type {
    CollectionCandidate,
    RecordFieldCandidate,
} from '../contracts/record-discovery.js';


const DEFAULT_IDEAL_RECORD_COUNT =
    5;

const DEFAULT_IDEAL_FIELDS_PER_RECORD =
    6;

const DEFAULT_IDEAL_SCHEMA_FIELDS =
    6;


export interface CollectionQualityRankerOptions {

    idealRecordCount?:
        number;

    idealFieldsPerRecord?:
        number;

    idealSchemaFields?:
        number;
}


export interface CollectionQualityMetrics {

    structuralConfidence:
        number;

    recordCountScore:
        number;

    nonEmptyRecordRatio:
        number;

    fieldBreadthScore:
        number;

    schemaBreadthScore:
        number;

    averageSchemaCoverage:
        number;

    structuredEvidenceRatio:
        number;

    contentEvidenceRatio:
        number;

    valueVariationScore:
        number;
}


export interface RankedCollectionCandidate {

    collection:
        CollectionCandidate;

    qualityScore:
        number;

    metrics:
        CollectionQualityMetrics;
}


function clamp01(
    value:
        number,
): number {

    return Math.max(
        0,
        Math.min(
            1,
            value,
        ),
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


function hasStructuredEvidence(
    field:
        RecordFieldCandidate,
): boolean {

    return (
        field.source === 'KEY_VALUE'
        || (
            field.label !== undefined
            && field.label.trim().length > 0
        )
    );
}

function isContentEvidence(
    field:
        RecordFieldCandidate,
): boolean {

    return (
        field.interaction
        !== 'CONTROL'
    );
}

export class CollectionQualityRanker {

    private readonly idealRecordCount:
        number;

    private readonly idealFieldsPerRecord:
        number;

    private readonly idealSchemaFields:
        number;


    public constructor(
        options:
            CollectionQualityRankerOptions = {},
    ) {

        this.idealRecordCount =
            options.idealRecordCount
            ?? DEFAULT_IDEAL_RECORD_COUNT;


        this.idealFieldsPerRecord =
            options.idealFieldsPerRecord
            ?? DEFAULT_IDEAL_FIELDS_PER_RECORD;


        this.idealSchemaFields =
            options.idealSchemaFields
            ?? DEFAULT_IDEAL_SCHEMA_FIELDS;


        if (
            !Number.isInteger(
                this.idealRecordCount,
            )
            || this.idealRecordCount < 1
        ) {

            throw new Error(
                'idealRecordCount must be a positive integer.',
            );
        }


        if (
            !Number.isInteger(
                this.idealFieldsPerRecord,
            )
            || this.idealFieldsPerRecord < 1
        ) {

            throw new Error(
                'idealFieldsPerRecord must be a positive integer.',
            );
        }


        if (
            !Number.isInteger(
                this.idealSchemaFields,
            )
            || this.idealSchemaFields < 1
        ) {

            throw new Error(
                'idealSchemaFields must be a positive integer.',
            );
        }
    }


    public rank(
        collections:
            readonly CollectionCandidate[],
    ): readonly RankedCollectionCandidate[] {

        return collections
            .map(
                (
                    collection,
                    originalIndex,
                ) => ({
                    ranked:
                        this.assess(
                            collection,
                        ),

                    originalIndex,
                }),
            )
            .sort(
                (
                    left,
                    right,
                ) => {

                    const scoreDifference =
                        right.ranked
                            .qualityScore
                        - left.ranked
                            .qualityScore;


                    if (
                        scoreDifference !== 0
                    ) {

                        return scoreDifference;
                    }


                    /**
                     * Preserve deterministic input order
                     * when two collections have equal score.
                     */
                    return (
                        left.originalIndex
                        - right.originalIndex
                    );
                },
            )
            .map(
                item =>
                    item.ranked,
            );
    }


    public assess(
        collection:
            CollectionCandidate,
    ): RankedCollectionCandidate {

        const records =
            collection.records;


        const allFields =
            records.flatMap(
                record =>
                    record.fields,
            );


        const nonEmptyRecordCount =
            records.filter(
                record =>
                    record.fields.length > 0,
            ).length;


        const nonEmptyRecordRatio =
            records.length === 0
                ? 0
                : nonEmptyRecordCount
                    / records.length;


        const averageFieldCount =
            records.length === 0
                ? 0
                : allFields.length
                    / records.length;


        const fieldBreadthScore =
            clamp01(
                averageFieldCount
                / this.idealFieldsPerRecord,
            );


        const schemaBreadthScore =
            clamp01(
                collection.schema.length
                / this.idealSchemaFields,
            );


        const averageSchemaCoverage =
            collection.schema.length === 0
                ? 0
                : collection.schema.reduce(
                    (
                        total,
                        field,
                    ) =>
                        total
                        + clamp01(
                            field.coverage,
                        ),

                    0,
                )
                / collection.schema.length;


        const structuredFieldCount =
            allFields.filter(
                hasStructuredEvidence,
            ).length;


        const structuredEvidenceRatio =
            allFields.length === 0
                ? 0
                : structuredFieldCount
                    / allFields.length;

        const contentFieldCount =
    allFields.filter(
        isContentEvidence,
    ).length;


const contentEvidenceRatio =
    allFields.length === 0
        ? 0
        : contentFieldCount
            / allFields.length;


        const recordCountScore =
            clamp01(
                records.length
                / this.idealRecordCount,
            );


        const valueVariationScore =
            this.calculateValueVariation(
                collection,
            );


        const structuralConfidence =
            clamp01(
                collection.confidence,
            );


        /**
         * Generic quality model.
         *
         * No domain vocabulary or website-specific
         * knowledge participates in this score.
         */
        const qualityScore =
    clamp01(
        (
            structuralConfidence
            * 0.08
        )
        + (
            recordCountScore
            * 0.08
        )
        + (
            nonEmptyRecordRatio
            * 0.12
        )
        + (
            fieldBreadthScore
            * 0.12
        )
        + (
            schemaBreadthScore
            * 0.12
        )
        + (
            averageSchemaCoverage
            * 0.13
        )
        + (
            structuredEvidenceRatio
            * 0.15
        )
        + (
            contentEvidenceRatio
            * 0.17
        )
        + (
            valueVariationScore
            * 0.03
        ),
    );


        return {
            collection,

            qualityScore,

            metrics: {
    structuralConfidence,

    recordCountScore,

    nonEmptyRecordRatio,

    fieldBreadthScore,

    schemaBreadthScore,

    averageSchemaCoverage,

    structuredEvidenceRatio,

    contentEvidenceRatio,

    valueVariationScore,
},
        };
    }


    private calculateValueVariation(
        collection:
            CollectionCandidate,
    ): number {

        const valuesByField =
            new Map<
                string,
                string[]
            >();


        for (
            const record
            of collection.records
        ) {

            for (
                const field
                of record.fields
            ) {

                const normalized =
                    normalizeValue(
                        field.value,
                    );


                if (
                    normalized.length === 0
                ) {

                    continue;
                }


                const values =
                    valuesByField.get(
                        field.fieldKey,
                    );


                if (
                    values === undefined
                ) {

                    valuesByField.set(
                        field.fieldKey,
                        [
                            normalized,
                        ],
                    );


                    continue;
                }


                values.push(
                    normalized,
                );
            }
        }


        const comparableFields =
            [
                ...valuesByField.values(),
            ].filter(
                values =>
                    values.length >= 2,
            );


        /**
         * No comparable field is treated neutrally.
         * We do not punish a collection merely because
         * this page provides only one observed value.
         */
        if (
            comparableFields.length === 0
        ) {

            return 0.5;
        }


        const totalVariation =
            comparableFields.reduce(
                (
                    total,
                    values,
                ) => {

                    const distinct =
                        new Set(
                            values,
                        ).size;


                    return (
                        total
                        + (
                            distinct
                            / values.length
                        )
                    );
                },

                0,
            );


        return clamp01(
            totalVariation
            / comparableFields.length,
        );
    }
}