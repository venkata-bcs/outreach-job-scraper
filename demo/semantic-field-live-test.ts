import {
    OpenAICompatibleFieldSemanticInterpreter,
} from '../src/semantic-field/providers/openai-compatible-field-semantic-interpreter.js';


async function main() {

    const interpreter =
        new OpenAICompatibleFieldSemanticInterpreter({
            baseUrl:
                'http://127.0.0.1:1234',

            model:
                'qwen/qwen3-4b-2507',

            timeoutMs:
                60_000,
        });


    const result =
        await interpreter.interpret({
            fields: [
                {
                    candidateId:
                        'field-0',

                    fieldName:
                        'telephone',

                    sampleValue:
                        '+91-120-6777777',

                    type:
                        'string',

                    path:
                        'telephone',

                    source:
                        'JSON_LD',

                    vocabulary:
                        'SCHEMA_ORG',

                    extractorId:
                        'json-ld',
                },

                {
                    candidateId:
                        'field-1',

                    fieldName:
                        'ratingValue',

                    sampleValue:
                        '4.8',

                    type:
                        'string',

                    path:
                        'aggregateRating.ratingValue',

                    source:
                        'JSON_LD',

                    vocabulary:
                        'SCHEMA_ORG',

                    extractorId:
                        'json-ld',
                },

                {
                    candidateId:
                        'field-2',

                    fieldName:
                        'reviewCount',

                    sampleValue:
                        '1500000',

                    type:
                        'string',

                    path:
                        'aggregateRating.reviewCount',

                    source:
                        'JSON_LD',

                    vocabulary:
                        'SCHEMA_ORG',

                    extractorId:
                        'json-ld',
                },

                {
                    candidateId:
                        'field-3',

                    fieldName:
                        'areaServed',

                    sampleValue:
                        'Global',

                    type:
                        'string',

                    path:
                        'areaServed',

                    source:
                        'JSON_LD',

                    vocabulary:
                        'SCHEMA_ORG',

                    extractorId:
                        'json-ld',
                },
            ],
        });


    console.log(
        JSON.stringify(
            result,
            null,
            2,
        ),
    );
}


main()
    .catch(
        error => {

            console.error(
                error,
            );

            throw error;
        },
    );