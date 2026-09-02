import type {
    SemanticFieldCandidate,
    SemanticFieldSuggestion,
} from './semantic-field.js';


export type FieldSemanticInterpretationInput = {

    fields:
        readonly SemanticFieldCandidate[];
};


export interface FieldSemanticInterpreter {

    interpret(
        input:
            FieldSemanticInterpretationInput,
    ): Promise<
        readonly SemanticFieldSuggestion[]
    >;
}