import {
    load,
} from 'cheerio';

import {
    isTag,
} from 'domhandler';

import type {
    ContinuationCandidate,
    ContinuationDiscoveryInput,
    ContinuationDiscoveryResult,
} from '../contracts/continuation-discovery.js';

import type {
    ContinuationDiscoverer,
} from '../contracts/continuation-discoverer.js';

import {
    createElementPath,
} from '../../record-discovery/structural/relative-path.js';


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


function hasNextRelation(
    rel:
        string,
): boolean {

    return rel
        .split(
            /\s+/gu,
        )
        .map(
            token =>
                token
                    .trim()
                    .toLowerCase(),
        )
        .filter(
            token =>
                token.length > 0,
        )
        .includes(
            'next',
        );
}


/**
 * Detects the standardized HTML link relation:
 *
 *     rel="next"
 *
 * This detector does NOT inspect:
 *
 * - visible link text
 * - class names
 * - IDs
 * - hostname
 * - route names
 * - query parameter names
 * - website names
 */
export class StandardRelationContinuationDetector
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


        const seen =
            new Set<string>();


        $('a[rel][href]').each(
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


                const rel =
                    $(node)
                        .attr(
                            'rel',
                        )
                        ?.trim()
                    ?? '';


                if (
                    !hasNextRelation(
                        rel,
                    )
                ) {

                    return;
                }


                const href =
                    $(node)
                        .attr(
                            'href',
                        )
                        ?.trim()
                    ?? '';


                if (
                    href.length === 0
                ) {

                    return;
                }


                const elementPath =
                    createElementPath(
                        node,
                    );


                const candidateId =
                    `navigate:${elementPath}:${href}`;


                if (
                    seen.has(
                        candidateId,
                    )
                ) {

                    return;
                }


                seen.add(
                    candidateId,
                );


                const resolvedHref =
                    resolveHref(
                        href,
                        input.currentUrl,
                    );


                candidates.push({
                    candidateId,

                    action: {
                        kind:
                            'NAVIGATE',

                        elementPath,

                        href,

                        ...(resolvedHref
                            ? {
                                resolvedHref,
                            }
                            : {}),
                    },

                    evidence: [
                        {
                            type:
                                'STANDARD_RELATION',

                            signal:
                                'REL_NEXT',

                            confidence:
                                1,
                        },
                    ],

                    confidence:
                        1,
                });
            },
        );


        return {
            candidates,
        };
    }
}