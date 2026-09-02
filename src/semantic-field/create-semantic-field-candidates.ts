import type {
    UsefulFieldSuggestion,
} from '../structure-scraping/useful-field-curator.js';

import type {
    SemanticFieldCandidate,
} from './contracts/semantic-field.js';


export function createSemanticFieldCandidates(
    suggestions:
        readonly UsefulFieldSuggestion[],
): SemanticFieldCandidate[] {

    return suggestions.map(
        (
            suggestion,
            index,
        ) => {

            return {

                /**
                 * candidateId exists only for reliable
                 * request/response correlation.
                 *
                 * It is deliberately independent of
                 * website/domain semantics.
                 */
                candidateId:
                    `field-${index}`,

                fieldName:
                    suggestion.fieldName,

                sampleValue:
                    suggestion.sampleValue,

                type:
                    suggestion.type,

                path:
                    suggestion.path,

                source:
                    suggestion.source,

                vocabulary:
                    suggestion.vocabulary,

                extractorId:
                    suggestion.extractorId,
            };
        },
    );
}