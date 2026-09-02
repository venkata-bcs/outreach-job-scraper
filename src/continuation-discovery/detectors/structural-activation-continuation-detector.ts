import {
    load,
    type CheerioAPI,
} from 'cheerio';

import {
    isTag,
    type Element,
} from 'domhandler';

import type {
    ContinuationCandidate,
    ContinuationDiscoveryInput,
    ContinuationDiscoveryResult,
    ContinuationEvidence,
} from '../contracts/continuation-discovery.js';

import type {
    ContinuationDiscoverer,
} from '../contracts/continuation-discoverer.js';

import {
    createElementPath,
} from '../../record-discovery/structural/relative-path.js';


export interface StructuralActivationContinuationDetectorOptions {

    maxAncestorDepth?:
        number;

    maxFollowingSiblings?:
        number;
}


const DEFAULT_MAX_ANCESTOR_DEPTH =
    3;


const DEFAULT_MAX_FOLLOWING_SIBLINGS =
    3;


function getParentElement(
    element:
        Element,
): Element | undefined {

    const parent =
        element.parent;


    if (
        parent !== null
        && isTag(
            parent,
        )
    ) {

        return parent;
    }


    return undefined;
}

function isInsideAnyFocusCollectionPath(
    elementPath:
        string,

    focusPaths:
        readonly string[],
): boolean {

    return focusPaths.some(
        focusPath =>
            (
                elementPath
                === focusPath
            )
            || elementPath.startsWith(
                `${focusPath} > `,
            ),
    );
}
function getFollowingElementSiblings(
    element:
        Element,
): Element[] {

    const parent =
        getParentElement(
            element,
        );


    if (
        parent === undefined
    ) {

        return [];
    }


    const siblings =
        parent.children.filter(
            (
                child,
            ): child is Element =>
                isTag(
                    child,
                ),
        );


    const index =
        siblings.indexOf(
            element,
        );


    if (
        index < 0
    ) {

        return [];
    }


    return siblings.slice(
        index + 1,
    );
}


function isAriaDisabled(
    $:
        CheerioAPI,

    element:
        Element,
): boolean {

    return (
        $(element)
            .attr(
                'aria-disabled',
            )
            ?.trim()
            .toLowerCase()
        === 'true'
    );
}


function isInsideForm(
    $:
        CheerioAPI,

    element:
        Element,
): boolean {

    return (
        $(element)
            .parents(
                'form',
            )
            .length
        > 0
    );
}


function isSafeActivationElement(
    $:
        CheerioAPI,

    element:
        Element,
): boolean {

    if (
        isAriaDisabled(
            $,
            element,
        )
    ) {

        return false;
    }


    const tag =
        element.name
            .toLowerCase();


    if (
        tag === 'button'
    ) {

        if (
            $(element)
                .attr(
                    'disabled',
                )
            !== undefined
        ) {

            return false;
        }


        const type =
            $(element)
                .attr(
                    'type',
                )
                ?.trim()
                .toLowerCase();


        /**
         * Never nominate explicit submit/reset controls.
         */
        if (
            type === 'submit'
            || type === 'reset'
        ) {

            return false;
        }


        /**
         * A button inside a form with no explicit type
         * defaults to submit in HTML.
         */
        if (
            type === undefined
            && isInsideForm(
                $,
                element,
            )
        ) {

            return false;
        }


        return true;
    }


    if (
        tag === 'input'
    ) {

        const type =
            $(element)
                .attr(
                    'type',
                )
                ?.trim()
                .toLowerCase();


        return (
            type === 'button'
            && $(element)
                .attr(
                    'disabled',
                )
                === undefined
        );
    }


    /**
     * Standard ARIA button semantics.
     *
     * We do not inspect its text, class or ID.
     */
    const role =
        $(element)
            .attr(
                'role',
            )
            ?.trim()
            .toLowerCase();


    return (
        role === 'button'
    );
}


function collectActivationElements(
    $:
        CheerioAPI,

    container:
        Element,
): Element[] {

    const found =
        new Set<Element>();


    if (
        isSafeActivationElement(
            $,
            container,
        )
    ) {

        found.add(
            container,
        );
    }


    $(container)
        .find(
            'button, input[type="button"], [role="button"]',
        )
        .each(
            (
                _,
                node,
            ) => {

                if (
                    !isTag(
                        node,
                    )
                ) {

                    return;
                }


                if (
                    isSafeActivationElement(
                        $,
                        node,
                    )
                ) {

                    found.add(
                        node,
                    );
                }
            },
        );


    return [
        ...found,
    ];
}


function calculateConfidence(
    ancestorDepth:
        number,

    siblingDistance:
        number,
): number {

    const base =
        ancestorDepth === 0
            ? 0.84
            : 0.76;


    const ancestorPenalty =
        ancestorDepth
        * 0.06;


    const siblingPenalty =
        Math.max(
            0,
            siblingDistance - 1,
        )
        * 0.04;


    return Math.max(
        0.5,
        Number(
            (
                base
                - ancestorPenalty
                - siblingPenalty
            ).toFixed(
                3,
            ),
        ),
    );
}


function createEvidence(
    ancestorDepth:
        number,

    confidence:
        number,
): ContinuationEvidence {

    return {
        type:
            'COLLECTION_PROXIMITY',

        signal:
            ancestorDepth === 0
                ? 'FOLLOWING_SIBLING_OF_FOCUS_COLLECTION'
                : 'FOLLOWING_SIBLING_OF_COLLECTION_ANCESTOR',

        confidence,
    };
}


function mergeEvidence(
    existing:
        readonly ContinuationEvidence[],

    incoming:
        ContinuationEvidence,
): ContinuationEvidence[] {

    const identity =
        `${incoming.type}:${incoming.signal}`;


    const output =
        existing.filter(
            evidence =>
                (
                    `${evidence.type}:${evidence.signal}`
                    !== identity
                ),
        );


    const previous =
        existing.find(
            evidence =>
                (
                    `${evidence.type}:${evidence.signal}`
                    === identity
                ),
        );


    output.push(
        previous !== undefined
        && previous.confidence
            > incoming.confidence
            ? previous
            : incoming,
    );


    return output;
}


/**
 * Discovers safe activation candidates located
 * structurally after a known record collection.
 *
 * This detector does NOT:
 *
 * - click anything
 * - inspect button text
 * - inspect classes or IDs
 * - inspect URL patterns
 * - inspect website/domain names
 * - infer business/site terminology
 *
 * Candidate validity must later be proven by
 * observable collection growth.
 */
export class StructuralActivationContinuationDetector
implements ContinuationDiscoverer {

    private readonly maxAncestorDepth:
        number;

    private readonly maxFollowingSiblings:
        number;


    public constructor(
        options:
            StructuralActivationContinuationDetectorOptions = {},
    ) {

        this.maxAncestorDepth =
            options.maxAncestorDepth
            ?? DEFAULT_MAX_ANCESTOR_DEPTH;


        this.maxFollowingSiblings =
            options.maxFollowingSiblings
            ?? DEFAULT_MAX_FOLLOWING_SIBLINGS;
    }


    public async discover(
        input:
            ContinuationDiscoveryInput,
    ): Promise<ContinuationDiscoveryResult> {

        if (
            input.focusCollectionPaths
                === undefined
            || input.focusCollectionPaths
                .length === 0
        ) {

            return {
                candidates:
                    [],
            };
        }


        const $ =
    load(
        input.html,
    );


const focusElements:
    Element[] =
    [];


for (
    const focusPath
    of input.focusCollectionPaths
) {

    try {

        const node =
            $(focusPath)
                .first()
                .get(
                    0,
                );


        if (
            node !== undefined
            && isTag(
                node,
            )
        ) {

            focusElements.push(
                node,
            );
        }

    } catch {

        /**
         * Invalid or stale structural paths are
         * simply ignored.
         */
    }
}


if (
    focusElements.length === 0
) {

    return {
        candidates:
            [],
    };
}
const focusElementPaths =
    focusElements.map(
        focus =>
            createElementPath(
                focus,
            ),
    );

const candidates =
    new Map<
        string,
        ContinuationCandidate
    >();


for (
    const focus
    of focusElements
) {


            let branch:
                Element | undefined =
                focus;


            for (
                let ancestorDepth = 0;
                ancestorDepth
                    <= this.maxAncestorDepth;
                ancestorDepth += 1
            ) {

                if (
                    branch === undefined
                ) {

                    break;
                }


                const following =
                    getFollowingElementSiblings(
                        branch,
                    )
                        .slice(
                            0,
                            this.maxFollowingSiblings,
                        );


                for (
                    let siblingIndex = 0;
                    siblingIndex
                        < following.length;
                    siblingIndex += 1
                ) {

                    const sibling =
                        following[
                            siblingIndex
                        ];


                    if (
                        sibling === undefined
                    ) {

                        continue;
                    }


                    const controls =
                        collectActivationElements(
                            $,
                            sibling,
                        );


                   for (
    const control
    of controls
) {

    const elementPath =
        createElementPath(
            control,
        );


    if (
        isInsideAnyFocusCollectionPath(
            elementPath,
            focusElementPaths,
        )
    ) {

        continue;
    }


                        const confidence =
                            calculateConfidence(
                                ancestorDepth,
                                siblingIndex + 1,
                            );


                        const evidence =
                            createEvidence(
                                ancestorDepth,
                                confidence,
                            );


                        const existing =
                            candidates.get(
                                elementPath,
                            );


                        if (
                            existing === undefined
                        ) {

                            candidates.set(
                                elementPath,
                                {
                                    candidateId:
                                        `activate:${elementPath}`,

                                    action: {
                                        kind:
                                            'ACTIVATE',

                                        elementPath,
                                    },

                                    evidence: [
                                        evidence,
                                    ],

                                    confidence,
                                },
                            );

                            continue;
                        }


                        candidates.set(
                            elementPath,
                            {
                                ...existing,

                                evidence:
                                    mergeEvidence(
                                        existing.evidence,
                                        evidence,
                                    ),

                                confidence:
                                    Math.max(
                                        existing.confidence,
                                        confidence,
                                    ),
                            },
                        );
                    }
                }


                branch =
                    getParentElement(
                        branch,
                    );
            }
        }


        return {
            candidates:
                [
                    ...candidates.values(),
                ]
                    .sort(
                        (
                            left,
                            right,
                        ) =>
                            right.confidence
                            - left.confidence,
                    ),
        };
    }
}