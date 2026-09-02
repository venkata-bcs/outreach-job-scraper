import type {
    CheerioAPI,
} from 'cheerio';

import {
    isTag,
    type Element,
} from 'domhandler';

import {
    calculateSubtreeSimilarity,
    createSubtreeSignature,
    type SubtreeSignature,
} from '../structural/subtree-signature.js';


const DEFAULT_MIN_OCCURRENCES =
    3;

const DEFAULT_SIMILARITY_THRESHOLD =
    0.82;

const DEFAULT_MIN_TEXT_LENGTH =
    2;


const NON_CONTENT_TAGS =
    new Set([
        'script',
        'style',
        'template',
        'noscript',
    ]);


export interface RepeatedContainerDetectorOptions {

    minOccurrences?:
        number;

    similarityThreshold?:
        number;

    minTextLength?:
        number;
}


/**
 * Internal structural candidate.
 *
 * This intentionally contains DOM elements.
 * A later layer will convert these into stable
 * RecordCandidate / CollectionCandidate contracts.
 */
export interface RepeatedContainerGroup {

    parent:
        Element;

    members:
        readonly Element[];

    averageSimilarity:
        number;

    confidence:
        number;
}


interface SignedElement {

    element:
        Element;

    signature:
        SubtreeSignature;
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


export class RepeatedContainerDetector {

    private readonly minOccurrences:
        number;

    private readonly similarityThreshold:
        number;

    private readonly minTextLength:
        number;


    public constructor(
        options:
            RepeatedContainerDetectorOptions = {},
    ) {

        this.minOccurrences =
            options.minOccurrences
            ?? DEFAULT_MIN_OCCURRENCES;


        this.similarityThreshold =
            options.similarityThreshold
            ?? DEFAULT_SIMILARITY_THRESHOLD;


        this.minTextLength =
            options.minTextLength
            ?? DEFAULT_MIN_TEXT_LENGTH;


        if (
            !Number.isInteger(
                this.minOccurrences,
            )
            || this.minOccurrences < 2
        ) {

            throw new Error(
                'minOccurrences must be an integer of at least 2.',
            );
        }


        if (
            this.similarityThreshold < 0
            || this.similarityThreshold > 1
        ) {

            throw new Error(
                'similarityThreshold must be between 0 and 1.',
            );
        }
    }


    public detect(
        $:
            CheerioAPI,
    ): readonly RepeatedContainerGroup[] {

        const groups:
            RepeatedContainerGroup[] =
            [];

$('*').each(
    (
        _,
        parent,
    ) => {

        if (
            !isTag(
                parent,
            )
        ) {

            return;
        }


        const children =
                    $(parent)
                        .children()
                        .toArray()
                        .filter(
                            child =>
                                this.isEligible(
                                    $,
                                    child,
                                ),
                        );


                if (
                    children.length
                    < this.minOccurrences
                ) {

                    return;
                }


                const signed:
                    SignedElement[] =
                    children.map(
                        element => ({
                            element,

                            signature:
                                createSubtreeSignature(
                                    $,
                                    element,
                                ),
                        }),
                    );


                const components =
                    this.createSimilarityComponents(
                        signed,
                    );


                for (
                    const component
                    of components
                ) {

                    if (
                        component.length
                        < this.minOccurrences
                    ) {

                        continue;
                    }


                    const distinctTexts =
                        new Set(
                            component.map(
                                item =>
                                    normalizeText(
                                        $(
                                            item.element,
                                        )
                                            .text(),
                                    ),
                            ),
                        );


                    /**
                     * Structurally repeated elements whose
                     * entire visible content is identical
                     * are less likely to represent records.
                     */
                    if (
                        distinctTexts.size
                        < 2
                    ) {

                        continue;
                    }


                    const averageSimilarity =
                        this.calculateAverageSimilarity(
                            component,
                        );


                    const occurrenceScore =
                        Math.min(
                            1,
                            component.length
                            / 5,
                        );


                    const confidence =
                        clamp01(
                            (
                                averageSimilarity
                                * 0.75
                            )
                            + (
                                occurrenceScore
                                * 0.25
                            ),
                        );


                    groups.push({
                        parent,

                        members:
                            component.map(
                                item =>
                                    item.element,
                            ),

                        averageSimilarity,

                        confidence,
                    });
                }
            },
        );


        return groups;
    }


    private isEligible(
        $:
            CheerioAPI,

        element:
            Element,
    ): boolean {

        const tag =
            element.name
                .toLowerCase();


        if (
            NON_CONTENT_TAGS.has(
                tag,
            )
        ) {

            return false;
        }


        const text =
            normalizeText(
                $(element)
                    .text(),
            );


        return (
            text.length
            >= this.minTextLength
        );
    }


    private createSimilarityComponents(
        items:
            readonly SignedElement[],
    ): SignedElement[][] {

        const visited =
            new Set<number>();


        const components:
            SignedElement[][] =
            [];


        for (
            let start = 0;
            start < items.length;
            start += 1
        ) {

            if (
                visited.has(
                    start,
                )
            ) {

                continue;
            }


            const queue =
                [
                    start,
                ];


            const component:
                SignedElement[] =
                [];


            visited.add(
                start,
            );


            while (
                queue.length > 0
            ) {

                const currentIndex =
                    queue.shift();


                if (
                    currentIndex
                    === undefined
                ) {

                    break;
                }


                const current =
                    items[currentIndex];


                component.push(
                    current,
                );


                for (
                    let candidateIndex = 0;
                    candidateIndex < items.length;
                    candidateIndex += 1
                ) {

                    if (
                        visited.has(
                            candidateIndex,
                        )
                    ) {

                        continue;
                    }


                    const candidate =
                        items[
                            candidateIndex
                        ];


                    const similarity =
                        calculateSubtreeSimilarity(
                            current.signature,
                            candidate.signature,
                        );


                    if (
                        similarity
                        >= this.similarityThreshold
                    ) {

                        visited.add(
                            candidateIndex,
                        );


                        queue.push(
                            candidateIndex,
                        );
                    }
                }
            }


            components.push(
                component,
            );
        }


        return components;
    }


    private calculateAverageSimilarity(
        items:
            readonly SignedElement[],
    ): number {

        if (
            items.length < 2
        ) {

            return 1;
        }


        let total =
            0;

        let comparisons =
            0;


        for (
            let leftIndex = 0;
            leftIndex < items.length;
            leftIndex += 1
        ) {

            for (
                let rightIndex = leftIndex + 1;
                rightIndex < items.length;
                rightIndex += 1
            ) {

                total +=
                    calculateSubtreeSimilarity(
                        items[leftIndex]
                            .signature,

                        items[rightIndex]
                            .signature,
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