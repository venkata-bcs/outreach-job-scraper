export type RecordEvidenceSource =
    | 'KEY_VALUE'
    | 'REPEATED_SLOT'
    | 'SEMANTIC_ATTRIBUTE'
    | 'TEXT_RELATION';


export type RecordFieldInteraction =
    | 'CONTENT'
    | 'LINK'
    | 'CONTROL';

/**
 * One meaningful value inside a discovered record.
 *
 * fieldKey is deterministic technical identity.
 * label is optional human-visible evidence from the page.
 *
 * We do NOT assign business meaning here.
 */
export interface RecordFieldCandidate {

    interaction?:
        RecordFieldInteraction;

    fieldKey:
        string;

    label?:
        string;

    value:
        string;

    /**
     * Relative location inside the record container.
     */
    relativePath:
        string;

    source:
        RecordEvidenceSource;

    confidence:
        number;
}


/**
 * One structural record discovered on the page.
 *
 * Examples could be anything:
 * - profile
 * - article
 * - table row
 * - search result
 * - card
 * - specification group
 *
 * The detector does not know or assume the domain.
 */
export interface RecordCandidate {

    recordId:
        string;

    rootPath:
        string;

    fields:
        readonly RecordFieldCandidate[];

    confidence:
        number;
}


/**
 * A field slot shared across multiple structurally
 * similar records.
 */
export interface RecordSchemaField {

    fieldKey:
        string;

    label?:
        string;

    relativePath:
        string;

    occurrenceCount:
        number;

    coverage:
        number;
}


/**
 * Multiple similar records discovered under a
 * shared structural context.
 */
export interface CollectionCandidate {

    collectionId:
        string;

    parentPath:
        string;

    records:
        readonly RecordCandidate[];

    schema:
        readonly RecordSchemaField[];

    confidence:
        number;
}


export interface RecordDiscoveryResult {

    /**
     * Standalone records such as a key/value group.
     */
    records:
        readonly RecordCandidate[];

    /**
     * Repeated structurally similar records.
     */
    collections:
        readonly CollectionCandidate[];
}