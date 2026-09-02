import type {
    CheerioAPI,
} from 'cheerio';

import type {
    Element,
} from 'domhandler';

import {
    isTag,
} from 'domhandler';

import {
    calculateSubtreeSimilarity,
    createSubtreeSignature,
} from '../structural/subtree-signature.js';


const DEFAULT_MIN_PAIRS =
    3;

const DEFAULT_MAX_LABEL_LENGTH =
    120;

const DEFAULT_MAX_VALUE_LENGTH =
    2_000;

const DEFAULT_MIN_ROW_SIMILARITY =
    0.65;


export interface KeyValueGroupDetectorOptions {

    minPairs?:
        number;

    maxLabelLength?:
        number;

    maxValueLength?:
        number;

    minRowSimilarity?:
        number;
}


export interface KeyValuePairCandidate {

    row:
        Element;

    labelElement:
        Element;

    valueElement:
        Element;

    label:
        string;

    value:
        string;

    confidence:
        number;
}


export interface KeyValueGroupCandidate {

    parent:
        Element;

    pairs:
        readonly KeyValuePairCandidate[];

    averageRowSimilarity:
        number;

    confidence:
        number;
}


function normalizeText(
    value:
        string,
): string {

    return value
        .replace(
            /\s+/gu,
            ' ',
        )
        .trim();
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


export class KeyValueGroupDetector {

    private readonly minPairs:
        number;

    private readonly maxLabelLength:
        number;

    private readonly maxValueLength:
        number;

    private readonly minRowSimilarity:
        number;


    public constructor(
        options:
            KeyValueGroupDetectorOptions = {},
    ) {

        this.minPairs =
            options.minPairs
            ?? DEFAULT_MIN_PAIRS;


        this.maxLabelLength =
            options.maxLabelLength
            ?? DEFAULT_MAX_LABEL_LENGTH;


        this.maxValueLength =
            options.maxValueLength
            ?? DEFAULT_MAX_VALUE_LENGTH;


        this.minRowSimilarity =
            options.minRowSimilarity
            ?? DEFAULT_MIN_ROW_SIMILARITY;


        if (
            !Number.isInteger(
                this.minPairs,
            )
            || this.minPairs < 2
        ) {

            throw new Error(
                'minPairs must be an integer of at least 2.',
            );
        }


        if (
            !Number.isInteger(
                this.maxLabelLength,
            )
            || this.maxLabelLength < 1
        ) {

            throw new Error(
                'maxLabelLength must be a positive integer.',
            );
        }


        if (
            !Number.isInteger(
                this.maxValueLength,
            )
            || this.maxValueLength < 1
        ) {

            throw new Error(
                'maxValueLength must be a positive integer.',
            );
        }


        if (
            this.minRowSimilarity < 0
            || this.minRowSimilarity > 1
        ) {

            throw new Error(
                'minRowSimilarity must be between 0 and 1.',
            );
        }
    }


    public detect(
        $:
            CheerioAPI,
    ): readonly KeyValueGroupCandidate[] {

        const groups:
            KeyValueGroupCandidate[] =
            [];


        $('*').each(
            (
                _,
                parentNode,
            ) => {

                if (
                    !isTag(
                        parentNode,
                    )
                ) {

                    return;
                }


                const rows =
                    $(parentNode)
                        .children()
                        .toArray()
                        .filter(
                            isTag,
                        );


                if (
                    rows.length
                    < this.minPairs
                ) {

                    return;
                }


                const pairs =
                    rows
                        .map(
                            row =>
                                this.tryCreatePair(
                                    $,
                                    row,
                                ),
                        )
                        .filter(
                            (
                                pair,
                            ): pair is KeyValuePairCandidate =>
                                pair !== null,
                        );


                if (
                    pairs.length
                    < this.minPairs
                ) {

                    return;
                }


                /**
                 * Most direct children should participate.
                 *
                 * This prevents a very large arbitrary container
                 * from becoming a key/value group merely because
                 * it happens to contain a few two-column rows.
                 */
                const coverage =
                    pairs.length
                    / rows.length;


                if (
                    coverage < 0.6
                ) {

                    return;
                }


                const averageRowSimilarity =
                    this.calculateAverageRowSimilarity(
                        $,
                        pairs,
                    );


                if (
                    averageRowSimilarity
                    < this.minRowSimilarity
                ) {

                    return;
                }


                const labels =
                    pairs.map(
                        pair =>
                            pair.label,
                    );


                const distinctLabels =
                    new Set(
                        labels,
                    );


                /**
                 * Repeating exactly the same label again and
                 * again is less likely to represent a useful
                 * field schema.
                 */
                const labelDiversity =
                    distinctLabels.size
                    / labels.length;


                if (
                    labelDiversity < 0.5
                ) {

                    return;
                }


                const averagePairConfidence =
                    pairs.reduce(
                        (
                            total,
                            pair,
                        ) =>
                            total
                            + pair.confidence,

                        0,
                    )
                    / pairs.length;


                const occurrenceScore =
                    Math.min(
                        1,
                        pairs.length
                        / 6,
                    );


                const confidence =
                    clamp01(
                        (
                            averagePairConfidence
                            * 0.4
                        )
                        + (
                            averageRowSimilarity
                            * 0.3
                        )
                        + (
                            coverage
                            * 0.2
                        )
                        + (
                            occurrenceScore
                            * 0.1
                        ),
                    );


                groups.push({
                    parent:
                        parentNode,

                    pairs,

                    averageRowSimilarity,

                    confidence,
                });
            },
        );


        return groups;
    }


    private tryCreatePair(
        $:
            CheerioAPI,

        row:
            Element,
    ): KeyValuePairCandidate | null {

        const meaningfulChildren =
            $(row)
                .children()
                .toArray()
                .filter(
                    isTag,
                )
                .map(
                    element => ({
                        element,

                        text:
                            normalizeText(
                                $(element)
                                    .text(),
                            ),
                    }),
                )
                .filter(
                    candidate =>
                        candidate.text.length > 0,
                );


        /**
         * Version 1 deliberately requires exactly two
         * meaningful sibling regions.
         *
         * This keeps the detector conservative and avoids
         * interpreting complex cards/navigation as field rows.
         */
        if (
            meaningfulChildren.length
            !== 2
        ) {

            return null;
        }


        const [
            left,
            right,
        ] =
            meaningfulChildren;


        const label =
            left.text;

        const value =
            right.text;


        if (
            label.length === 0
            || value.length === 0
            || label === value
        ) {

            return null;
        }


        if (
            label.length
            > this.maxLabelLength
        ) {

            return null;
        }


        if (
            value.length
            > this.maxValueLength
        ) {

            return null;
        }


        /**
         * A field label is normally a relatively compact
         * text region compared with arbitrary prose.
         *
         * This is purely structural/textual heuristics;
         * no vocabulary is used.
         */
        const labelLengthScore =
            clamp01(
                1
                - (
                    label.length
                    / this.maxLabelLength
                ),
            );


        const valuePresenceScore =
            value.length > 0
                ? 1
                : 0;


        const confidence =
            clamp01(
                (
                    labelLengthScore
                    * 0.55
                )
                + (
                    valuePresenceScore
                    * 0.45
                ),
            );


        return {
            row,

            labelElement:
                left.element,

            valueElement:
                right.element,

            label,

            value,

            confidence,
        };
    }


    private calculateAverageRowSimilarity(
        $:
            CheerioAPI,

        pairs:
            readonly KeyValuePairCandidate[],
    ): number {

        if (
            pairs.length < 2
        ) {

            return 1;
        }


        const signatures =
            pairs.map(
                pair =>
                    createSubtreeSignature(
                        $,
                        pair.row,
                    ),
            );


        let total =
            0;

        let comparisons =
            0;


        for (
            let leftIndex = 0;
            leftIndex < signatures.length;
            leftIndex += 1
        ) {

            for (
                let rightIndex = leftIndex + 1;
                rightIndex < signatures.length;
                rightIndex += 1
            ) {

                total +=
                    calculateSubtreeSimilarity(
                        signatures[
                            leftIndex
                        ],

                        signatures[
                            rightIndex
                        ],
                    );


                comparisons +=
                    1;
            }
        }


        return comparisons === 0
            ? 1
            : total
                / comparisons;
    }
}