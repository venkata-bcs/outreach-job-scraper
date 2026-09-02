import type {
    CheerioAPI,
} from 'cheerio';

import type {
    Element,
} from 'domhandler';


const DEFAULT_MAX_DEPTH =
    4;

const DEFAULT_MAX_NODES =
    120;


export interface SubtreeSignatureOptions {

    maxDepth?:
        number;

    maxNodes?:
        number;
}


export interface SubtreeSignature {

    rootTag:
        string;

    /**
     * Generic structural features only.
     *
     * Examples:
     * 0:div
     * 1:span
     * 2:a
     *
     * No classes, IDs, website names,
     * visible values or domain terminology.
     */
    featureCounts:
        ReadonlyMap<
            string,
            number
        >;

    nodeCount:
        number;
}


function incrementFeature(
    features:
        Map<string, number>,

    key:
        string,
): void {

    features.set(
        key,
        (
            features.get(
                key,
            )
            ?? 0
        )
        + 1,
    );
}


export function createSubtreeSignature(
    $:
        CheerioAPI,

    root:
        Element,

    options:
        SubtreeSignatureOptions = {},
): SubtreeSignature {

    const maxDepth =
        options.maxDepth
        ?? DEFAULT_MAX_DEPTH;

    const maxNodes =
        options.maxNodes
        ?? DEFAULT_MAX_NODES;


    if (
        maxDepth < 0
        || !Number.isInteger(
            maxDepth,
        )
    ) {

        throw new Error(
            'maxDepth must be a non-negative integer.',
        );
    }


    if (
        maxNodes < 1
        || !Number.isInteger(
            maxNodes,
        )
    ) {

        throw new Error(
            'maxNodes must be a positive integer.',
        );
    }


    const featureCounts =
        new Map<
            string,
            number
        >();


    let nodeCount =
        0;


    function visit(
        element:
            Element,

        depth:
            number,
    ): void {

        if (
            nodeCount
            >= maxNodes
        ) {

            return;
        }


        const tag =
            element.name
                .toLowerCase();


        incrementFeature(
            featureCounts,
            `${depth}:${tag}`,
        );


        nodeCount +=
            1;


        if (
            depth
            >= maxDepth
        ) {

            return;
        }


        const children =
            $(element)
                .children()
                .toArray();


        for (
            const child
            of children
        ) {

            visit(
                child,
                depth + 1,
            );


            if (
                nodeCount
                >= maxNodes
            ) {

                break;
            }
        }
    }


    visit(
        root,
        0,
    );


    return {
        rootTag:
            root.name
                .toLowerCase(),

        featureCounts,

        nodeCount,
    };
}


/**
 * Structural similarity only.
 *
 * Text, classes, IDs, URLs and domain-specific
 * concepts have no influence.
 */
export function calculateSubtreeSimilarity(
    left:
        SubtreeSignature,

    right:
        SubtreeSignature,
): number {

    if (
        left.rootTag
        !== right.rootTag
    ) {

        return 0;
    }


    const featureKeys =
        new Set([
            ...left.featureCounts.keys(),
            ...right.featureCounts.keys(),
        ]);


    let intersection =
        0;

    let union =
        0;


    for (
        const key
        of featureKeys
    ) {

        const leftCount =
            left.featureCounts.get(
                key,
            )
            ?? 0;

        const rightCount =
            right.featureCounts.get(
                key,
            )
            ?? 0;


        intersection +=
            Math.min(
                leftCount,
                rightCount,
            );


        union +=
            Math.max(
                leftCount,
                rightCount,
            );
    }


    const structuralSimilarity =
        union === 0
            ? 1
            : intersection
                / union;


    const largerNodeCount =
        Math.max(
            left.nodeCount,
            right.nodeCount,
        );


    const sizeSimilarity =
        largerNodeCount === 0
            ? 1
            : Math.min(
                left.nodeCount,
                right.nodeCount,
            )
                / largerNodeCount;


    return (
        structuralSimilarity
        * 0.8
    )
    + (
        sizeSimilarity
        * 0.2
    );
}