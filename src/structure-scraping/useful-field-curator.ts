import type {
    DiscoveredProperty,
} from '../core/contracts/parser/discovered-property.js';

import type {
    RequestedField,
    RequestedFieldType,
} from '../core/contracts/scrape-job.js';


export type UsefulFieldSuggestion = {

    /**
     * Field name eventually sent to RequestedField[].
     *
     * Comes from real discovered evidence.
     */
    fieldName:
        string;

    type:
        RequestedFieldType;

    /**
     * Human-readable example shown in Scrape Plan.
     */
    sampleValue:
        string;

    /**
     * Strongest known extraction path for this field.
     */
    path:
        string;

    source:
        DiscoveredProperty['source'];

    vocabulary:
        DiscoveredProperty['vocabulary'];

    extractorId:
        string;

    /**
     * Number of useful properties with the same
     * normalized field identity.
     *
     * This is informational only.
     *
     * It does NOT yet claim collection semantics.
     */
    occurrenceCount:
        number;

    /**
     * Generic UI usefulness ranking.
     */
    score:
        number;

    /**
     * Whether the UI may check this suggestion
     * by default.
     */
    recommended:
        boolean;
};


export type UsefulFieldCuratorOptions = {

    maxSuggestions?:
        number;

    minScore?:
        number;

    recommendedScore?:
        number;

    maxStringLength?:
        number;

    maxSampleLength?:
        number;
};


type ResolvedOptions = {

    maxSuggestions:
        number;

    minScore:
        number;

    recommendedScore:
        number;

    maxStringLength:
        number;

    maxSampleLength:
        number;
};


type RankedProperty = {

    property:
        DiscoveredProperty;

    fieldName:
        string;

    type:
        RequestedFieldType;

    sampleValue:
        string;

    score:
        number;
};


const DEFAULT_OPTIONS:
    ResolvedOptions = {

        /**
         * Do not arbitrarily cap what the user may choose.
         *
         * Explicit callers may still provide maxSuggestions
         * as a runtime safety/presentation policy.
         */
        maxSuggestions:
            Number.MAX_SAFE_INTEGER,

        minScore:
            0.55,

        recommendedScore:
            0.76,

        maxStringLength:
            1200,

        maxSampleLength:
            180,
    };


/**
 * Generic technical/UI implementation keys.
 *
 * These are NOT website/business-domain fields.
 *
 * They are presentation/DOM mechanics that normally
 * should not be offered as scrape-plan choices.
 */
const TECHNICAL_KEYS =
    new Set<string>([

        'viewport',
        'charset',
        'httpequiv',
        'generator',
        'themecolor',
        'class',
        'classname',
        'style',
        'onclick',
        'onload',
        'onchange',
        'onsubmit',
        'tabindex',
        'ariahidden',
        'ariaexpanded',
        'ariacontrols',
        'ariadescribedby',
        'arialabelledby',
    ]);


/**
 * Generic layout-oriented identifiers.
 *
 * We do not remove these from extraction evidence.
 * We only lower their user-facing usefulness score.
 */
const LAYOUT_KEYS =
    new Set<string>([

        'wrapper',
        'container',
        'grid',
        'row',
        'column',
        'col',
        'layout',
        'section',
        'content',
        'header',
        'footer',
    ]);


const EMPTY_LIKE_VALUES =
    new Set<string>([

        '',
        '-',
        '--',
        'null',
        'undefined',
        'none',
        'n/a',
        'na',
        'unknown',
    ]);


export class UsefulFieldCurator {

    private readonly options:
        ResolvedOptions;


    constructor(
        options:
            UsefulFieldCuratorOptions = {},
    ) {

        this.options = {

            ...DEFAULT_OPTIONS,

            ...options,
        };


        this.validateOptions();
    }


    curate(
        discovered:
            readonly DiscoveredProperty[],
    ): UsefulFieldSuggestion[] {

        const ranked =
            discovered
                .map(
                    property =>
                        this.rankProperty(
                            property,
                        ),
                )
                .filter(
                    (
                        candidate,
                    ): candidate is RankedProperty =>
                        candidate !== null
                        && candidate.score
                            >= this.options.minScore,
                );


        /**
         * Group equivalent field identities.
         *
         * Example:
         *
         * price
         * Price
         * price_
         *
         * become one UI field suggestion.
         */
        const byField =
            new Map<
                string,
                RankedProperty[]
            >();


        for (
            const candidate
            of ranked
        ) {

            const identity =
                this.normalizeIdentifier(
                    candidate.fieldName,
                );


            if (
                identity.length === 0
            ) {

                continue;
            }


            const existing =
                byField.get(
                    identity,
                );


            if (
                existing === undefined
            ) {

                byField.set(
                    identity,
                    [
                        candidate,
                    ],
                );

                continue;
            }


            existing.push(
                candidate,
            );
        }


        const suggestions:
            UsefulFieldSuggestion[] = [];


        for (
            const group
            of byField.values()
        ) {

            /**
             * Highest-quality representative becomes
             * the path/sample shown to the user.
             */
            group.sort(
                (
                    left,
                    right,
                ) =>
                    right.score
                    - left.score,
            );


            const best =
                group[0];


            if (
                best === undefined
            ) {

                continue;
            }


            suggestions.push({

                fieldName:
                    best.fieldName,

                type:
                    best.type,

                sampleValue:
                    best.sampleValue,

                path:
                    best.property.path,

                source:
                    best.property.source,

                vocabulary:
                    best.property.vocabulary,

                extractorId:
                    best.property.extractorId,

                occurrenceCount:
                    group.length,

                score:
                    best.score,

                recommended:
                    best.score
                    >= this.options
                        .recommendedScore,
            });
        }


        /**
         * The same visible value can be exposed through:
         *
         * title
         * og:title
         * twitter:title
         *
         * The user does not need three visually
         * duplicated choices.
         *
         * Keep the strongest / simplest candidate.
         */
        suggestions.sort(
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


                return (
                    this.keyComplexity(
                        left.fieldName,
                    )
                    - this.keyComplexity(
                        right.fieldName,
                    )
                );
            },
        );


        const seenValues =
            new Set<string>();


        const deduplicated:
            UsefulFieldSuggestion[] = [];


        for (
            const suggestion
            of suggestions
        ) {

            const normalizedValue =
                this.normalizeVisibleValue(
                    suggestion.sampleValue,
                );


            if (
                seenValues.has(
                    normalizedValue,
                )
            ) {

                continue;
            }


            seenValues.add(
                normalizedValue,
            );


            deduplicated.push(
                suggestion,
            );


            if (
                deduplicated.length
                >= this.options
                    .maxSuggestions
            ) {

                break;
            }
        }


        return deduplicated;
    }


    /**
     * Convert checked UI suggestions back into the
     * existing universal RequestedField contract.
     *
     * No user needs to manually type:
     *
     * name
     * type
     * path
     */
    toRequestedFields(
        suggestions:
            readonly UsefulFieldSuggestion[],
    ): RequestedField[] {

        return suggestions.map(
            suggestion => ({

                name:
                    suggestion.fieldName,

                type:
                    suggestion.type,

                paths: [
                    suggestion.path,
                ],

                required:
                    true,
            }),
        );
    }


    private rankProperty(
        property:
            DiscoveredProperty,
    ): RankedProperty | null {

        const fieldName =
            property.key
                .trim();


        if (
            fieldName.length === 0
        ) {

            return null;
        }


        const normalizedKey =
            this.normalizeIdentifier(
                fieldName,
            );


        if (
            normalizedKey.length === 0
        ) {

            return null;
        }


        if (
            TECHNICAL_KEYS.has(
                normalizedKey,
            )
        ) {

            return null;
        }


        const valueInfo =
            this.analyzeValue(
                property.value,
            );


        if (
            valueInfo === null
        ) {

            return null;
        }


        /**
         * Hide meaningless mirror values such as:
         *
         * user = user
         * value = value
         *
         * This is generic value-quality filtering,
         * not field-name hardcoding.
         */
        if (
            this.normalizeVisibleValue(
                fieldName,
            )
            === this.normalizeVisibleValue(
                valueInfo.sampleValue,
            )
        ) {

            return null;
        }


        let score =
            0;


        score +=
            this.sourceScore(
                property.source,
            );


        score +=
            this.keyScore(
                fieldName,
            );


        score +=
            valueInfo.valueScore;


        if (
            property.path
                .trim()
                .length > 0
        ) {

            score +=
                0.08;
        }


        if (
            property.snippet !== undefined
            && property.snippet
                .trim()
                .length > 0
        ) {

            score +=
                0.03;
        }


        if (
            LAYOUT_KEYS.has(
                normalizedKey,
            )
        ) {

            score -=
                0.28;
        }


        score =
            this.clampScore(
                score,
            );


        return {

            property,

            fieldName,

            type:
                valueInfo.type,

            sampleValue:
                valueInfo.sampleValue,

            score,
        };
    }


    private analyzeValue(
        value:
            DiscoveredProperty['value'],
    ): {

        type:
            RequestedFieldType;

        sampleValue:
            string;

        valueScore:
            number;

    } | null {

        if (
            typeof value === 'string'
        ) {

            const trimmed =
                value.trim();


            if (
                trimmed.length === 0
                || trimmed.length
                    > this.options
                        .maxStringLength
            ) {

                return null;
            }


            if (
                EMPTY_LIKE_VALUES.has(
                    trimmed.toLowerCase(),
                )
            ) {

                return null;
            }


            /**
             * Script/data URLs are normally implementation
             * content rather than human-useful scrape output.
             */
            if (
                /^javascript:/iu
                    .test(
                        trimmed,
                    )
                || /^data:/iu
                    .test(
                        trimmed,
                    )
            ) {

                return null;
            }


            let valueScore:
                number;


            if (
                trimmed.length <= 160
            ) {

                valueScore =
                    0.38;

            } else if (
                trimmed.length <= 400
            ) {

                valueScore =
                    0.31;

            } else {

                valueScore =
                    0.18;
            }


            return {

                type:
                    'string',

                sampleValue:
                    this.truncateSample(
                        trimmed,
                    ),

                valueScore,
            };
        }


        if (
            typeof value === 'number'
        ) {

            if (
                !Number.isFinite(
                    value,
                )
            ) {

                return null;
            }


            return {

                type:
                    'number',

                sampleValue:
                    String(
                        value,
                    ),

                valueScore:
                    0.40,
            };
        }


        if (
            typeof value === 'boolean'
        ) {

            return {

                type:
                    'boolean',

                sampleValue:
                    String(
                        value,
                    ),

                valueScore:
                    0.25,
            };
        }


        if (
            Array.isArray(
                value,
            )
        ) {

            if (
                value.length === 0
            ) {

                return null;
            }


            const sample =
                value
                    .slice(
                        0,
                        3,
                    )
                    .map(
                        item =>
                            this.primitiveToText(
                                item,
                            ),
                    );


            if (
                sample.some(
                    item =>
                        item === null,
                )
            ) {

                return null;
            }


            const visible =
                sample
                    .filter(
                        (
                            item,
                        ): item is string =>
                            item !== null,
                    )
                    .join(
                        ', ',
                    );


            if (
                visible.trim()
                    .length === 0
            ) {

                return null;
            }


            return {

                type:
                    'array',

                sampleValue:
                    this.truncateSample(
                        visible,
                    ),

                valueScore:
                    0.32,
            };
        }


        /**
         * RequestedField currently supports:
         *
         * string
         * number
         * boolean
         * array
         *
         * Do not advertise arbitrary objects that the
         * current scraper cannot request directly.
         */
        return null;
    }


    private primitiveToText(
        value:
            unknown,
    ): string | null {

        if (
            typeof value === 'string'
        ) {

            const trimmed =
                value.trim();


            return trimmed.length > 0
                ? trimmed
                : null;
        }


        if (
            typeof value === 'number'
            && Number.isFinite(
                value,
            )
        ) {

            return String(
                value,
            );
        }


        if (
            typeof value === 'boolean'
        ) {

            return String(
                value,
            );
        }


        return null;
    }


    private sourceScore(
        source:
            DiscoveredProperty['source'],
    ): number {

        switch (
            source
        ) {

            case 'JSON_LD':
                return 0.34;

            case 'MICRODATA':
                return 0.32;

            case 'META':
                return 0.30;

            case 'NETWORK':
                return 0.29;

            case 'DOM':
                return 0.24;

            default:
                return 0.20;
        }
    }


    private keyScore(
        key:
            string,
    ): number {

        const trimmed =
            key.trim();


        if (
            trimmed.length < 2
            || trimmed.length > 80
        ) {

            return 0.03;
        }


        const alphaNumericCount =
            (
                trimmed.match(
                    /[a-z0-9]/giu,
                )
                ?? []
            )
                .length;


        const ratio =
            alphaNumericCount
            / Math.max(
                trimmed.length,
                1,
            );


        if (
            ratio >= 0.8
        ) {

            return 0.22;
        }


        if (
            ratio >= 0.55
        ) {

            return 0.17;
        }


        return 0.08;
    }


    private normalizeIdentifier(
        value:
            string,
    ): string {

        return value
            .trim()
            .toLowerCase()
            .replace(
                /[^a-z0-9]+/g,
                '',
            );
    }


    private normalizeVisibleValue(
        value:
            string,
    ): string {

        return value
            .trim()
            .toLowerCase()
            .replace(
                /\s+/g,
                ' ',
            );
    }


    private keyComplexity(
        key:
            string,
    ): number {

        const separatorCount =
            (
                key.match(
                    /[^a-z0-9]/giu,
                )
                ?? []
            )
                .length;


        return (
            separatorCount * 10
            + key.length
        );
    }


    private truncateSample(
        value:
            string,
    ): string {

        if (
            value.length
            <= this.options
                .maxSampleLength
        ) {

            return value;
        }


        return (
            value
                .slice(
                    0,
                    this.options
                        .maxSampleLength
                    - 1,
                )
                .trimEnd()
            + '…'
        );
    }


    private clampScore(
        value:
            number,
    ): number {

        return Math.max(
            0,
            Math.min(
                1,
                Math.round(
                    value
                    * 1000,
                )
                / 1000,
            ),
        );
    }


    private validateOptions():
        void {

        if (
            !Number.isSafeInteger(
                this.options
                    .maxSuggestions,
            )
            || this.options
                .maxSuggestions <= 0
        ) {

            throw new Error(
                'UsefulFieldCurator maxSuggestions must be a positive safe integer.',
            );
        }


        if (
            !Number.isSafeInteger(
                this.options
                    .maxStringLength,
            )
            || this.options
                .maxStringLength <= 0
        ) {

            throw new Error(
                'UsefulFieldCurator maxStringLength must be a positive safe integer.',
            );
        }


        if (
            !Number.isSafeInteger(
                this.options
                    .maxSampleLength,
            )
            || this.options
                .maxSampleLength <= 1
        ) {

            throw new Error(
                'UsefulFieldCurator maxSampleLength must be greater than 1.',
            );
        }


        for (
            const [
                name,
                value,
            ]
            of [
                [
                    'minScore',
                    this.options.minScore,
                ],
                [
                    'recommendedScore',
                    this.options
                        .recommendedScore,
                ],
            ] as const
        ) {

            if (
                !Number.isFinite(
                    value,
                )
                || value < 0
                || value > 1
            ) {

                throw new Error(
                    `UsefulFieldCurator ${name} must be between 0 and 1.`,
                );
            }
        }
    }
}