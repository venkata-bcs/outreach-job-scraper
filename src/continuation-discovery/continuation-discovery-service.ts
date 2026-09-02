import type {
    ContinuationAction,
    ContinuationCandidate,
    ContinuationDiscoveryInput,
    ContinuationDiscoveryResult,
    ContinuationEvidence,
} from './contracts/continuation-discovery.js';

import type {
    ContinuationDiscoverer,
} from './contracts/continuation-discoverer.js';

import {
    OrdinalSequenceContinuationDetector,
} from './detectors/ordinal-sequence-continuation-detector.js';

import {
    StandardRelationContinuationDetector,
} from './detectors/standard-relation-continuation-detector.js';


function createActionIdentity(
    action:
        ContinuationAction,
): string {

    switch (
        action.kind
    ) {

        case 'NAVIGATE':
            return (
                `NAVIGATE:`
                + action.elementPath
            );


        case 'ACTIVATE':
            return (
                `ACTIVATE:`
                + action.elementPath
            );


        case 'SCROLL_FORWARD':
            return (
                `SCROLL_FORWARD:`
                + (
                    action.containerPath
                    ?? ':document'
                )
            );
    }
}


function createEvidenceIdentity(
    evidence:
        ContinuationEvidence,
): string {

    return (
        `${evidence.type}:`
        + evidence.signal
    );
}


function mergeEvidence(
    existing:
        readonly ContinuationEvidence[],

    incoming:
        readonly ContinuationEvidence[],
): ContinuationEvidence[] {

    const merged =
        new Map<
            string,
            ContinuationEvidence
        >();


    for (
        const evidence
        of [
            ...existing,
            ...incoming,
        ]
    ) {

        const identity =
            createEvidenceIdentity(
                evidence,
            );


        const current =
            merged.get(
                identity,
            );


        if (
            current === undefined
            || evidence.confidence
                > current.confidence
        ) {

            merged.set(
                identity,
                evidence,
            );
        }
    }


    return [
        ...merged.values(),
    ];
}


function mergeCandidates(
    existing:
        ContinuationCandidate,

    incoming:
        ContinuationCandidate,
): ContinuationCandidate {

    return {
        candidateId:
            existing.candidateId,

        action:
            existing.action,

        evidence:
            mergeEvidence(
                existing.evidence,
                incoming.evidence,
            ),

        /**
         * Multiple detectors reinforce the candidate,
         * but we do not artificially inflate confidence.
         *
         * The strongest deterministic detector remains
         * the confidence source.
         */
        confidence:
            Math.max(
                existing.confidence,
                incoming.confidence,
            ),
    };
}


/**
 * Combines independent deterministic continuation
 * detectors into one candidate set.
 *
 * Deduplication is based on the concrete DOM action,
 * not on URL vocabulary, button text, CSS classes,
 * IDs, domains or website-specific semantics.
 */
export class ContinuationDiscoveryService
implements ContinuationDiscoverer {

    private readonly detectors:
        readonly ContinuationDiscoverer[];


    public constructor(
        detectors:
            readonly ContinuationDiscoverer[] = [
                new StandardRelationContinuationDetector(),
                new OrdinalSequenceContinuationDetector(),
            ],
    ) {

        this.detectors =
            detectors;
    }


    public async discover(
        input:
            ContinuationDiscoveryInput,
    ): Promise<ContinuationDiscoveryResult> {

        const candidatesByAction =
            new Map<
                string,
                ContinuationCandidate
            >();


        for (
            const detector
            of this.detectors
        ) {

            const result =
                await detector.discover(
                    input,
                );


            for (
                const candidate
                of result.candidates
            ) {

                const identity =
                    createActionIdentity(
                        candidate.action,
                    );


                const existing =
                    candidatesByAction.get(
                        identity,
                    );


                if (
                    existing === undefined
                ) {

                    candidatesByAction.set(
                        identity,
                        candidate,
                    );

                    continue;
                }


                candidatesByAction.set(
                    identity,
                    mergeCandidates(
                        existing,
                        candidate,
                    ),
                );
            }
        }


        return {
            candidates:
                [
                    ...candidatesByAction
                        .values(),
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