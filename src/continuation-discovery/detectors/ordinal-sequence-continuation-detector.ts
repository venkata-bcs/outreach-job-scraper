import {
    load,
    type CheerioAPI,
} from 'cheerio';

import {
    isTag,
    type Element,
} from 'domhandler';

import type {
    ActivateContinuationAction,
    ContinuationCandidate,
    ContinuationDiscoveryInput,
    ContinuationDiscoveryResult,
    ContinuationEvidence,
    NavigateContinuationAction,
} from '../contracts/continuation-discovery.js';

import type {
    ContinuationDiscoverer,
} from '../contracts/continuation-discoverer.js';

import {
    createElementPath,
} from '../../record-discovery/structural/relative-path.js';


interface OrdinalItem {

    wrapper:
        Element;

    actionElement?:
        Element;

    ordinal:
        number;

    explicitlyCurrent:
        boolean;
}


function normalizeText(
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
        .trim();
}


function parseOrdinal(
    value:
        string,
): number | undefined {

    const normalized =
        normalizeText(
            value,
        );


    /**
     * Structural ordinal only.
     *
     * We deliberately do not interpret words
     * such as "next", "previous", "page", etc.
     */
    if (
        !/^[0-9]+$/u.test(
            normalized,
        )
    ) {

        return undefined;
    }


    const ordinal =
        Number(
            normalized,
        );


    if (
        !Number.isSafeInteger(
            ordinal,
        )
        || ordinal < 1
    ) {

        return undefined;
    }


    return ordinal;
}


function getDirectElementChildren(
    parent:
        Element,
): Element[] {

    return parent.children.filter(
        (
            child,
        ): child is Element =>
            isTag(
                child,
            ),
    );
}


function isActionElement(
    $:
        CheerioAPI,

    element:
        Element,
): boolean {

    const tag =
        element.name
            .toLowerCase();


    if (
        tag === 'button'
    ) {

        return true;
    }


    if (
        tag !== 'a'
    ) {

        return false;
    }


    const href =
        $(element)
            .attr(
                'href',
            )
            ?.trim();


    return (
        href !== undefined
        && href.length > 0
    );
}


function findSingleActionElement(
    $:
        CheerioAPI,

    wrapper:
        Element,
): Element | undefined {

    const actions:
        Element[] =
        [];


    if (
        isActionElement(
            $,
            wrapper,
        )
    ) {

        actions.push(
            wrapper,
        );
    }


    $(wrapper)
        .find(
            'a[href], button',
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
                    !isActionElement(
                        $,
                        node,
                    )
                ) {

                    return;
                }


                actions.push(
                    node,
                );
            },
        );


    if (
        actions.length !== 1
    ) {

        return undefined;
    }


    return actions[0];
}


function hasAriaCurrentPage(
    $:
        CheerioAPI,

    wrapper:
        Element,
): boolean {

    const ownValue =
        $(wrapper)
            .attr(
                'aria-current',
            )
            ?.trim()
            .toLowerCase();


    if (
        ownValue === 'page'
    ) {

        return true;
    }


    let found =
        false;


    $(wrapper)
        .find(
            '[aria-current]',
        )
        .each(
            (
                _,
                node,
            ) => {

                if (
                    found
                    || !isTag(
                        node,
                    )
                ) {

                    return;
                }


                const value =
                    $(node)
                        .attr(
                            'aria-current',
                        )
                        ?.trim()
                        .toLowerCase();


                if (
                    value === 'page'
                ) {

                    found =
                        true;
                }
            },
        );


    return found;
}


function createOrdinalItem(
    $:
        CheerioAPI,

    wrapper:
        Element,
): OrdinalItem | undefined {

    /**
     * Requiring the complete wrapper text to be an
     * integer keeps this detector deliberately
     * conservative.
     */
    const ordinal =
        parseOrdinal(
            $(wrapper)
                .text(),
        );


    if (
        ordinal === undefined
    ) {

        return undefined;
    }


    const actionElement =
        findSingleActionElement(
            $,
            wrapper,
        );


    return {
        wrapper,

        ...(actionElement
            ? {
                actionElement,
            }
            : {}),

        ordinal,

        explicitlyCurrent:
            hasAriaCurrentPage(
                $,
                wrapper,
            ),
    };
}


function splitContiguousRuns(
    items:
        readonly OrdinalItem[],
): OrdinalItem[][] {

    const runs:
        OrdinalItem[][] =
        [];


    let currentRun:
        OrdinalItem[] =
        [];


    for (
        const item
        of items
    ) {

        const previous =
            currentRun[
                currentRun.length - 1
            ];


        if (
            previous === undefined
            || item.ordinal
                === previous.ordinal + 1
        ) {

            currentRun.push(
                item,
            );

            continue;
        }


        if (
            currentRun.length > 0
        ) {

            runs.push(
                currentRun,
            );
        }


        currentRun = [
            item,
        ];
    }


    if (
        currentRun.length > 0
    ) {

        runs.push(
            currentRun,
        );
    }


    return runs;
}


function resolveHref(
    href:
        string,

    currentUrl:
        string | undefined,
): string | undefined {

    if (
        currentUrl === undefined
    ) {

        return undefined;
    }


    try {

        return new URL(
            href,
            currentUrl,
        ).href;

    } catch {

        return undefined;
    }
}


function isNavigableHref(
    href:
        string,
): boolean {

    const normalized =
        href
            .trim()
            .toLowerCase();


    if (
        normalized.length === 0
        || normalized === '#'
        || normalized.startsWith(
            'javascript:',
        )
        || normalized.startsWith(
            'data:',
        )
        || normalized.startsWith(
            'mailto:',
        )
        || normalized.startsWith(
            'tel:',
        )
    ) {

        return false;
    }


    return true;
}


function createAction(
    $:
        CheerioAPI,

    element:
        Element,

    currentUrl:
        string | undefined,
):
    | NavigateContinuationAction
    | ActivateContinuationAction
    | undefined {

    const elementPath =
        createElementPath(
            element,
        );


    const tag =
        element.name
            .toLowerCase();


    if (
        tag === 'button'
    ) {

        return {
            kind:
                'ACTIVATE',

            elementPath,
        };
    }


    if (
        tag !== 'a'
    ) {

        return undefined;
    }


    const href =
        $(element)
            .attr(
                'href',
            )
            ?.trim();


    if (
        href === undefined
        || !isNavigableHref(
            href,
        )
    ) {

        return undefined;
    }


    const resolvedHref =
        resolveHref(
            href,
            currentUrl,
        );


    return {
        kind:
            'NAVIGATE',

        elementPath,

        href,

        ...(resolvedHref
            ? {
                resolvedHref,
            }
            : {}),
    };
}


function hasDistinctDestinations(
    $:
        CheerioAPI,

    run:
        readonly OrdinalItem[],
): boolean {

    const destinations =
        new Set<string>();


    for (
        const item
        of run
    ) {

        const action =
            item.actionElement;


        if (
            action === undefined
            || action.name.toLowerCase()
                !== 'a'
        ) {

            continue;
        }


        const href =
            $(action)
                .attr(
                    'href',
                )
                ?.trim();


        if (
            href
            && isNavigableHref(
                href,
            )
        ) {

            destinations.add(
                href,
            );
        }
    }


    return (
        destinations.size >= 2
    );
}


function findCurrentItem(
    run:
        readonly OrdinalItem[],
): {
    item:
        OrdinalItem;

    explicit:
        boolean;
} | undefined {

    const explicit =
        run.filter(
            item =>
                item.explicitlyCurrent,
        );


    if (
        explicit.length === 1
    ) {

        return {
            item:
                explicit[0]!,

            explicit:
                true,
        };
    }


    if (
        explicit.length > 1
    ) {

        return undefined;
    }


    /**
     * Common structural representation:
     *
     * actionable 1
     * non-actionable 2   <- current state
     * actionable 3
     *
     * No text vocabulary is interpreted.
     */
    const nonActionable =
        run.filter(
            item =>
                item.actionElement
                === undefined,
        );


    if (
        nonActionable.length !== 1
    ) {

        return undefined;
    }


    return {
        item:
            nonActionable[0]!,

        explicit:
            false,
    };
}


/**
 * Detects a bounded structural ordinal sequence such as:
 *
 *     1  2  [3]  4  5
 *
 * using DOM structure and standard HTML/ARIA semantics.
 *
 * It does NOT inspect:
 *
 * - "next" / "previous" text
 * - class names
 * - IDs
 * - hostname
 * - route names
 * - query parameter names
 * - website-specific selectors
 */
export class OrdinalSequenceContinuationDetector
implements ContinuationDiscoverer {

    public async discover(
        input:
            ContinuationDiscoveryInput,
    ): Promise<ContinuationDiscoveryResult> {

        const $ =
            load(
                input.html,
            );


        const candidates:
            ContinuationCandidate[] =
            [];


        const seenActions =
            new Set<string>();


        $('body *').each(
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


                const children =
                    getDirectElementChildren(
                        parentNode,
                    );


                if (
                    children.length < 3
                ) {

                    return;
                }


                const ordinalItems =
                    children
                        .map(
                            child =>
                                createOrdinalItem(
                                    $,
                                    child,
                                ),
                        )
                        .filter(
                            (
                                item,
                            ): item is OrdinalItem =>
                                item !== undefined,
                        );


                if (
                    ordinalItems.length < 3
                ) {

                    return;
                }


                const runs =
                    splitContiguousRuns(
                        ordinalItems,
                    );


                for (
                    const run
                    of runs
                ) {

                    /**
                     * Three consecutive ordinal siblings
                     * is the minimum structural evidence.
                     */
                    if (
                        run.length < 3
                    ) {

                        continue;
                    }


                    const current =
                        findCurrentItem(
                            run,
                        );


                    if (
                        current === undefined
                    ) {

                        continue;
                    }


                    const next =
                        run.find(
                            item =>
                                item.ordinal
                                === (
                                    current.item
                                        .ordinal
                                    + 1
                                ),
                        );


                    if (
                        next?.actionElement
                        === undefined
                    ) {

                        continue;
                    }


                    const action =
                        createAction(
                            $,
                            next.actionElement,
                            input.currentUrl,
                        );


                    if (
                        action === undefined
                    ) {

                        continue;
                    }


                    const actionSignature =
                        action.kind
                        === 'NAVIGATE'
                            ? (
                                `${action.kind}:`
                                + `${action.elementPath}:`
                                + action.href
                            )
                            : (
                                `${action.kind}:`
                                + action.elementPath
                            );


                    if (
                        seenActions.has(
                            actionSignature,
                        )
                    ) {

                        continue;
                    }


                    seenActions.add(
                        actionSignature,
                    );


                    const evidence:
                        ContinuationEvidence[] =
                        [
                            {
                                type:
                                    'STRUCTURAL_SEQUENCE',

                                signal:
                                    'CONTIGUOUS_ORDINAL_SIBLINGS',

                                confidence:
                                    0.9,
                            },
                        ];


                    if (
                        current.explicit
                    ) {

                        evidence.push({
                            type:
                                'STRUCTURAL_SEQUENCE',

                            signal:
                                'ARIA_CURRENT_PAGE',

                            confidence:
                                1,
                        });
                    }


                    if (
                        hasDistinctDestinations(
                            $,
                            run,
                        )
                    ) {

                        evidence.push({
                            type:
                                'DESTINATION_VARIATION',

                            signal:
                                'DISTINCT_SIBLING_DESTINATIONS',

                            confidence:
                                0.85,
                        });
                    }


                    const confidence =
                        current.explicit
                            ? 0.95
                            : 0.84;


                    candidates.push({
                        candidateId:
                            `ordinal:${
                                action.elementPath
                            }:${
                                next.ordinal
                            }`,

                        action,

                        evidence,

                        confidence,
                    });
                }
            },
        );


        return {
            candidates,
        };
    }
}