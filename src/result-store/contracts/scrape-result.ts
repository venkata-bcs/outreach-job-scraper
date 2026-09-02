import type {
    ExtractionWarning,
} from '../../core/contracts/parser/extraction-result.js';

import type {
    NormalizedField,
} from '../../core/contracts/parser/normalized-extraction.js';

import type {
    ValidationIssue,
} from '../../core/contracts/parser/validation-result.js';

import type {
    ScrapeJobMetadata,
} from '../../core/contracts/scrape-job.js';


export type ScrapeResultQuality =
    | 'FULL'
    | 'PARTIAL';


export type SuccessfulValidationStatus =
    | 'VALID'
    | 'PARTIAL';


/**
 * Persistable user-facing output for one logical scrape job.
 *
 * This intentionally stores only the authoritative successful
 * result, not the entire parser pipeline or diagnostic history.
 */
export type ScrapeResult = {

    /**
     * Stable logical scrape-job identity.
     *
     * ResultStore implementations must treat this as unique and
     * save idempotently/upsert by this key.
     */
    jobId:
        string;

    /**
     * URL originally requested by the scrape job.
     */
    requestedUrl:
        string;

    /**
     * Final URL whose content produced this result.
     */
    finalUrl:
        string;

    quality:
        ScrapeResultQuality;

    /**
     * Final normalized fields that passed validation.
     */
    fields:
        Record<
            string,
            NormalizedField
        >;

    validation: {

        status:
            SuccessfulValidationStatus;

        /**
         * Fields that existed upstream but failed validation.
         */
        invalidFields:
            string[];

        /**
         * Requested fields for which no usable value was found.
         */
        missingFields:
            string[];

        issues:
            ValidationIssue[];

        warnings:
            ExtractionWarning[];
    };

    metadata?:
        ScrapeJobMetadata;

    jobCreatedAt:
        string;

    completedAt:
        string;
};