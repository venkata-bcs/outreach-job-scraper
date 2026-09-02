import type {
    CollectionCandidate,
    RecordEvidenceSource,
    RecordFieldCandidate,
    RecordFieldInteraction,
    RecordSchemaField,
} from '../record-discovery/contracts/record-discovery.js';

import type {
    UsefulFieldSuggestion,
} from './useful-field-curator.js';


const MAX_SUGGESTIONS =
    20;


const RECOMMENDED_SCORE =
    0.64;


export type RecordFieldSuggestion =
    UsefulFieldSuggestion
    & {
        recordFieldKey:
            string;

        recordCoverage:
            number;

        recordSource:
            RecordEvidenceSource;

        recordInteraction:
            RecordFieldInteraction;

        representativeValues:
            readonly string[];
    };


type RankedRecordField = {

    schema:
        RecordSchemaField;

    fields:
        readonly RecordFieldCandidate[];

    fieldName:
        string;

    sampleValue:
        string;

    representativeValues:
        readonly string[];

    source:
        RecordEvidenceSource;

    interaction:
        RecordFieldInteraction;

    score:
        number;
};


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


function roundScore(
    value:
        number,
): number {

    return (
        Math.round(
            clamp01(
                value,
            )
            * 1000,
        )
        / 1000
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


function boundSample(
    value:
        string,
): string {

    const normalized =
        value
            .replace(
                /\s+/gu,
                ' ',
            )
            .trim();


    if (
        normalized.length <= 180
    ) {

        return normalized;
    }


    return (
        normalized.slice(
            0,
            179,
        )
        + '…'
    );
}


export class RecordFieldSuggestionCurator {

    public curate(
        collection:
            CollectionCandidate,
    ): RecordFieldSuggestion[] {

        const ranked =
            collection.schema
                .map(
                    (
                        schema,
                        index,
                    ) =>
                        this.rankField(
                            collection,
                            schema,
                            index,
                        ),
                )
                .filter(
                    (
                        field,
                    ): field is RankedRecordField =>
                        field !== null,
                )
                .sort(
                    (
                        left,
                        right,
                    ) => {

                        const scoreDifference =
                            right.score
                            - left.score;


                        if (
                            scoreDifference !== 0
                        ) {

                            return scoreDifference;
                        }


                        const coverageDifference =
                            right.schema.coverage
                            - left.schema.coverage;


                        if (
                            coverageDifference !== 0
                        ) {

                            return coverageDifference;
                        }


                        return left.fieldName
                            .localeCompare(
                                right.fieldName,
                            );
                    },
                )
                .slice(
                    0,
                    MAX_SUGGESTIONS,
                );


        return ranked.map(
            field => ({

                fieldName:
                    field.fieldName,

                /**
                 * RecordDiscoveryService currently emits
                 * textual DOM evidence.
                 *
                 * Semantic interpretation may later describe
                 * the meaning, but deterministic extraction
                 * does not invent numeric/business types.
                 */
                type:
                    'string',

                sampleValue:
                    field.sampleValue,

                /**
                 * This remains RECORD-RELATIVE.
                 *
                 * It must not be treated as a page-global
                 * selector by the scraper bridge.
                 */
                path:
                    field.schema.relativePath,

                /**
                 * Record evidence came from the rendered DOM.
                 * Preserve the more precise record source
                 * separately below.
                 */
                source:
                    'DOM',

                vocabulary:
                    'OTHER',

                extractorId:
                    `record-discovery:${field.source.toLowerCase()}`,

                occurrenceCount:
                    field.schema.occurrenceCount,

                score:
                    field.score,

                recommended:
                    field.score
                    >= RECOMMENDED_SCORE,

                recordFieldKey:
                    field.schema.fieldKey,

                recordCoverage:
                    field.schema.coverage,

                recordSource:
                    field.source,

                recordInteraction:
                    field.interaction,

                representativeValues:
                    field.representativeValues,
            }),
        );
    }


    private rankField(
        collection:
            CollectionCandidate,

        schema:
            RecordSchemaField,

        index:
            number,
    ): RankedRecordField | null {

        const fields =
            collection.records
                .flatMap(
                    record =>
                        record.fields,
                )
                .filter(
                    field =>
                        field.fieldKey
                        === schema.fieldKey,
                );


        const usableFields =
            fields.filter(
                field =>
                    field.interaction
                    !== 'CONTROL',
            );


        if (
            usableFields.length === 0
        ) {

            return null;
        }


        const representativeValues =
            this.collectRepresentativeValues(
                usableFields,
            );


        if (
            representativeValues.length === 0
        ) {

            return null;
        }


        const source =
            this.chooseSource(
                usableFields,
            );


        const interaction =
            this.chooseInteraction(
                usableFields,
            );


        const averageConfidence =
            usableFields.reduce(
                (
                    total,
                    field,
                ) =>
                    total
                    + field.confidence,

                0,
            )
            / usableFields.length;


        const variation =
            this.calculateVariation(
                usableFields,
            );


        const labelSignal =
            schema.label !== undefined
            && schema.label.trim().length > 0
                ? 1
                : 0;


        const valueQuality =
            this.calculateValueQuality(
                representativeValues,
            );


        /**
         * Universal ranking only.
         *
         * No business vocabulary.
         * No website/domain logic.
         * No URL pattern logic.
         * No class/ID logic.
         */
        const score =
            roundScore(
                (
                    clamp01(
                        schema.coverage,
                    )
                    * 0.30
                )
                + (
                    clamp01(
                        averageConfidence,
                    )
                    * 0.16
                )
                + (
                    variation
                    * 0.20
                )
                + (
                    this.sourceSignal(
                        source,
                    )
                    * 0.11
                )
                + (
                    labelSignal
                    * 0.08
                )
                + (
                    this.interactionSignal(
                        interaction,
                    )
                    * 0.08
                )
                + (
                    valueQuality
                    * 0.07
                ),
            );


        return {
            schema,

            fields:
                usableFields,

            fieldName:
                this.createFieldName(
                    schema,
                    source,
                    interaction,
                    index,
                ),

            sampleValue:
                representativeValues[0] ?? '',

            representativeValues,

            source,

            interaction,

            score,
        };
    }


    private collectRepresentativeValues(
        fields:
            readonly RecordFieldCandidate[],
    ): string[] {

        const values:
            string[] =
            [];


        const seen =
            new Set<string>();


        for (
            const field
            of fields
        ) {

            const visible =
                boundSample(
                    field.value,
                );


            const normalized =
                normalizeValue(
                    visible,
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


            values.push(
                visible,
            );


            if (
                values.length >= 3
            ) {

                break;
            }
        }


        return values;
    }


    private calculateVariation(
        fields:
            readonly RecordFieldCandidate[],
    ): number {

        const values =
            fields
                .map(
                    field =>
                        normalizeValue(
                            field.value,
                        ),
                )
                .filter(
                    value =>
                        value.length > 0,
                );


        if (
            values.length === 0
        ) {

            return 0;
        }


        if (
            values.length === 1
        ) {

            return 0.5;
        }


        return clamp01(
            new Set(
                values,
            ).size
            / values.length,
        );
    }


    /**
     * Generic visible-value quality.
     *
     * A string that is only punctuation/symbols is
     * weaker than one containing readable letters
     * or digits.
     *
     * A trailing-colon singleton is often label-like
     * rather than the actual value.
     */
    private calculateValueQuality(
        values:
            readonly string[],
    ): number {

        if (
            values.length === 0
        ) {

            return 0;
        }


        const normalized =
            values.map(
                value =>
                    value.trim(),
            );


        if (
            normalized.every(
                value =>
                    value.endsWith(
                        ':',
                    ),
            )
        ) {

            return 0.2;
        }


        const readableCount =
            normalized.filter(
                value =>
                    /[\p{L}\p{N}]/u
                        .test(
                            value,
                        ),
            ).length;


        return clamp01(
            readableCount
            / normalized.length,
        );
    }


    private chooseSource(
        fields:
            readonly RecordFieldCandidate[],
    ): RecordEvidenceSource {

        const order:
            readonly RecordEvidenceSource[] =
            [
                'KEY_VALUE',
                'SEMANTIC_ATTRIBUTE',
                'REPEATED_SLOT',
                'TEXT_RELATION',
            ];


        let best =
            order[
                order.length - 1
            ] ?? 'TEXT_RELATION';


        let bestCount =
            -1;


        for (
            const source
            of order
        ) {

            const count =
                fields.filter(
                    field =>
                        field.source
                        === source,
                ).length;


            if (
                count > bestCount
            ) {

                best =
                    source;

                bestCount =
                    count;
            }
        }


        return best;
    }


    private chooseInteraction(
        fields:
            readonly RecordFieldCandidate[],
    ): RecordFieldInteraction {

        const interactions:
            readonly RecordFieldInteraction[] =
            [
                'LINK',
                'CONTENT',
                'CONTROL',
            ];


        let best:
            RecordFieldInteraction =
            'CONTENT';


        let bestCount =
            -1;


        for (
            const interaction
            of interactions
        ) {

            const count =
                fields.filter(
                    field =>
                        (
                            field.interaction
                            ?? 'CONTENT'
                        )
                        === interaction,
                ).length;


            if (
                count > bestCount
            ) {

                best =
                    interaction;

                bestCount =
                    count;
            }
        }


        return best;
    }


    private sourceSignal(
        source:
            RecordEvidenceSource,
    ): number {

        switch (
            source
        ) {

            case 'KEY_VALUE':
                return 1;

            case 'SEMANTIC_ATTRIBUTE':
                return 0.82;

            case 'REPEATED_SLOT':
                return 0.78;

            case 'TEXT_RELATION':
                return 0.75;

            default:
                return 0.5;
        }
    }


    private interactionSignal(
        interaction:
            RecordFieldInteraction,
    ): number {

        switch (
            interaction
        ) {

            case 'LINK':
                return 1;

            case 'CONTENT':
                return 0.9;

            case 'CONTROL':
                return 0;

            default:
                return 0;
        }
    }


    private createFieldName(
        schema:
            RecordSchemaField,

        source:
            RecordEvidenceSource,

        interaction:
            RecordFieldInteraction,

        index:
            number,
    ): string {

        const label =
            schema.label
                ?.trim();


        if (
            label !== undefined
            && label.length > 0
        ) {

            return label;
        }


        /**
         * Standard HTML attributes may safely provide a
         * short technical identity such as href/src.
         */
        if (
            source === 'SEMANTIC_ATTRIBUTE'
        ) {

            const attributeMatch =
                /@([a-z][a-z0-9:-]*)$/iu
                    .exec(
                        schema.relativePath,
                    );


            const attribute =
                attributeMatch?.[1];


            if (
                attribute !== undefined
            ) {

                return (
                    `record-${attribute}-`
                    + `${index + 1}`
                );
            }
        }


        if (
            interaction === 'LINK'
        ) {

            return (
                'record-link-text-'
                + `${index + 1}`
            );
        }


        return (
            'record-text-'
            + `${index + 1}`
        );
    }
}