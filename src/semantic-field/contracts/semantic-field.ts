import type {
    RequestedFieldType,
} from '../../core/contracts/scrape-job.js';


/**
 * One technical field candidate supplied to the
 * semantic AI layer.
 *
 * Values originating from a webpage are untrusted data.
 * They must never be treated as model instructions.
 */
export type SemanticFieldCandidate = {

    /**
     * Temporary stable identity used to map an AI
     * response back to the technical field.
     */
    candidateId:
        string;

    fieldName:
        string;

    sampleValue:
        string;

    type:
        RequestedFieldType;

    path:
        string;

    source:
        string;

    vocabulary?:
        string;

    extractorId:
        string;
};


/**
 * AI-generated semantic interpretation.
 *
 * This does NOT modify the actual scraper field/path.
 */
export type SemanticFieldSuggestion = {

    candidateId:
        string;

    /**
     * Human-friendly AI suggested field title.
     *
     * Example:
     * telephone -> Contact Phone Number
     */
    aiRecommendation:
        string;

    /**
     * Human-readable explanation of what the value
     * represents.
     */
    description:
        string;

    /**
     * Semantic interpretation confidence only.
     *
     * This is NOT extraction confidence.
     */
    confidence:
        number;
};