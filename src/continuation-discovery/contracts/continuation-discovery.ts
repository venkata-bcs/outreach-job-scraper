export type ContinuationAction =
    | NavigateContinuationAction
    | ActivateContinuationAction
    | ScrollContinuationAction;


export interface NavigateContinuationAction {

    kind:
        'NAVIGATE';

    elementPath:
        string;

    href:
        string;

    resolvedHref?:
        string;
}


export interface ActivateContinuationAction {

    kind:
        'ACTIVATE';

    elementPath:
        string;
}


export interface ScrollContinuationAction {

    kind:
        'SCROLL_FORWARD';

    containerPath?:
        string;
}


export type ContinuationEvidenceType =
    | 'STANDARD_RELATION'
    | 'STRUCTURAL_SEQUENCE'
    | 'DESTINATION_VARIATION'
    | 'COLLECTION_PROXIMITY'
    | 'COLLECTION_GROWTH'
    | 'RECORD_NOVELTY';


export interface ContinuationEvidence {

    type:
        ContinuationEvidenceType;

    signal:
        string;

    confidence:
        number;
}


export interface ContinuationCandidate {

    candidateId:
        string;

    action:
        ContinuationAction;

    evidence:
        readonly ContinuationEvidence[];

    confidence:
        number;
}


export interface ContinuationDiscoveryInput {

    html:
        string;

    /**
     * Provenance / URL resolution only.
     *
     * Implementations must not infer continuation
     * from hostname, route names, query parameter
     * names or website-specific URL patterns.
     */
    currentUrl?:
        string;

    /**
     * Optional structural locations of collections
     * that later detectors may use for proximity
     * evidence.
     */
    focusCollectionPaths?:
        readonly string[];
}


export interface ContinuationDiscoveryResult {

    candidates:
        readonly ContinuationCandidate[];
}