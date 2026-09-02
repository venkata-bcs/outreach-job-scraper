import type {
    CollectionCandidate,
} from '../contracts/record-discovery.js';

import type {
    RankedCollectionCandidate,
} from './collection-quality-ranker.js';


export type CollectionSuppressionReason =
    | 'EXACT_DUPLICATE'
    | 'WRAPPER_DUPLICATE'
    | 'NESTED_REDUNDANT';


export interface SuppressedCollectionCandidate {

    ranked:
        RankedCollectionCandidate;

    reason:
        CollectionSuppressionReason;

    retainedCollectionId:
        string;
}


export interface CollectionSuppressionResult {

    retained:
        readonly RankedCollectionCandidate[];

    suppressed:
        readonly SuppressedCollectionCandidate[];
}


function normalizeEvidence(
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


function isSameOrDescendantPath(
    path:
        string,

    ancestor:
        string,
): boolean {

    return (
        path === ancestor
        || path.startsWith(
            `${ancestor} > `,
        )
    );
}


function arePathsRelated(
    left:
        string,

    right:
        string,
): boolean {

    return (
        isSameOrDescendantPath(
            left,
            right,
        )
        || isSameOrDescendantPath(
            right,
            left,
        )
    );
}


function createEvidenceSet(
    collection:
        CollectionCandidate,
): ReadonlySet<string> {

    const evidence =
        new Set<string>();


    for (
        const record
        of collection.records
    ) {

        for (
            const field
            of record.fields
        ) {

            const value =
                normalizeEvidence(
                    field.value,
                );


            if (
                value.length > 0
            ) {

                evidence.add(
                    value,
                );
            }


            if (
                field.label
            ) {

                const label =
                    normalizeEvidence(
                        field.label,
                    );


                if (
                    label.length > 0
                ) {

                    evidence.add(
                        label,
                    );
                }
            }
        }
    }


    return evidence;
}


function hasSameRecordRoots(
    left:
        CollectionCandidate,

    right:
        CollectionCandidate,
): boolean {

    if (
        left.records.length
        !== right.records.length
    ) {

        return false;
    }


    const leftRoots =
        left.records
            .map(
                record =>
                    record.rootPath,
            )
            .sort();


    const rightRoots =
        right.records
            .map(
                record =>
                    record.rootPath,
            )
            .sort();


    return leftRoots.every(
        (
            path,
            index,
        ) =>
            path
            === rightRoots[index],
    );
}


/**
 * Detects collections representing the same repeated
 * records through different surrounding DOM wrappers.
 *
 * No class names, IDs, selectors or domain concepts
 * participate in the comparison.
 */
function hasOneToOneRecordContainment(
    left:
        CollectionCandidate,

    right:
        CollectionCandidate,
): boolean {

    if (
        left.records.length < 2
        || left.records.length
            !== right.records.length
    ) {

        return false;
    }


    const availableRight =
        new Set(
            right.records.map(
                (
                    _,
                    index,
                ) =>
                    index,
            ),
        );


    for (
        const leftRecord
        of left.records
    ) {

        let matchingIndex:
            number | undefined;


        for (
            const rightIndex
            of availableRight
        ) {

            const rightRecord =
                right.records[
                    rightIndex
                ];


            if (
                rightRecord !== undefined
                && arePathsRelated(
                    leftRecord.rootPath,
                    rightRecord.rootPath,
                )
            ) {

                matchingIndex =
                    rightIndex;

                break;
            }
        }


        if (
            matchingIndex === undefined
        ) {

            return false;
        }


        availableRight.delete(
            matchingIndex,
        );
    }


    return (
        availableRight.size === 0
    );
}


function isNestedInsideRetainedRecord(
    candidate:
        CollectionCandidate,

    retained:
        CollectionCandidate,
): boolean {

    return retained.records.some(
        record =>
            isSameOrDescendantPath(
                candidate.parentPath,
                record.rootPath,
            ),
    );
}


/**
 * Conservative rule:
 *
 * Every piece of evidence in the nested candidate
 * must already be represented by the retained
 * collection.
 *
 * If even one normalized piece of evidence is novel,
 * we keep the nested collection.
 */
function isEvidenceFullyContained(
    candidate:
        CollectionCandidate,

    retained:
        CollectionCandidate,
): boolean {

    const candidateEvidence =
        createEvidenceSet(
            candidate,
        );


    if (
        candidateEvidence.size === 0
    ) {

        return false;
    }


    const retainedEvidence =
        createEvidenceSet(
            retained,
        );


    for (
        const item
        of candidateEvidence
    ) {

        if (
            !retainedEvidence.has(
                item,
            )
        ) {

            return false;
        }
    }


    return true;
}
function hasEquivalentEvidence(
    left:
        CollectionCandidate,

    right:
        CollectionCandidate,
): boolean {

    const leftEvidence =
        createEvidenceSet(
            left,
        );


    const rightEvidence =
        createEvidenceSet(
            right,
        );


    if (
        leftEvidence.size === 0
        || leftEvidence.size
            !== rightEvidence.size
    ) {

        return false;
    }


    for (
        const item
        of leftEvidence
    ) {

        if (
            !rightEvidence.has(
                item,
            )
        ) {

            return false;
        }
    }


    return true;
}

export class CollectionRedundancySuppressor {

    public suppress(
        ranked:
            readonly RankedCollectionCandidate[],
    ): CollectionSuppressionResult {

        const retained:
            RankedCollectionCandidate[] =
            [];


        const suppressed:
            SuppressedCollectionCandidate[] =
            [];


        /**
         * Input is expected to be quality-ranked
         * from strongest to weakest.
         *
         * Therefore the first equivalent candidate
         * becomes the representative.
         */
        for (
            const candidate
            of ranked
        ) {

            const duplicate =
                this.findSuppression(
                    candidate,
                    retained,
                );


            if (
                duplicate !== null
            ) {

                suppressed.push(
                    duplicate,
                );

                continue;
            }


            retained.push(
                candidate,
            );
        }


        return {
            retained,
            suppressed,
        };
    }


    private findSuppression(
        candidate:
            RankedCollectionCandidate,

        retained:
            readonly RankedCollectionCandidate[],
    ): SuppressedCollectionCandidate | null {

        for (
            const existing
            of retained
        ) {

            const candidateCollection =
                candidate.collection;

            const existingCollection =
                existing.collection;


            if (
                candidateCollection.parentPath
                    === existingCollection.parentPath
                && hasSameRecordRoots(
                    candidateCollection,
                    existingCollection,
                )
            ) {

                return {
                    ranked:
                        candidate,

                    reason:
                        'EXACT_DUPLICATE',

                    retainedCollectionId:
                        existingCollection
                            .collectionId,
                };
            }

if (
    hasOneToOneRecordContainment(
        candidateCollection,
        existingCollection,
    )
    && hasEquivalentEvidence(
        candidateCollection,
        existingCollection,
    )
) {

    return {
        ranked:
            candidate,

        reason:
            'WRAPPER_DUPLICATE',

        retainedCollectionId:
            existingCollection
                .collectionId,
    };
}


            if (
                isNestedInsideRetainedRecord(
                    candidateCollection,
                    existingCollection,
                )
                && isEvidenceFullyContained(
                    candidateCollection,
                    existingCollection,
                )
            ) {

                return {
                    ranked:
                        candidate,

                    reason:
                        'NESTED_REDUNDANT',

                    retainedCollectionId:
                        existingCollection
                            .collectionId,
                };
            }
        }


        return null;
    }
}