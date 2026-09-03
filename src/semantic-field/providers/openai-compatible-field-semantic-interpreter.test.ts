import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    SemanticFieldCandidate,
} from '../contracts/semantic-field.js';

import {
    OpenAICompatibleFieldSemanticInterpreter,
} from './openai-compatible-field-semantic-interpreter.js';


function createCandidates():
    SemanticFieldCandidate[] {

    return [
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
    ];
}


function jsonResponse(
    body:
        unknown,

    status =
        200,
): Response {

    return new Response(
        JSON.stringify(
            body,
        ),
        {
            status,

            headers: {
                'content-type':
                    'application/json',
            },
        },
    );
}


describe(
    'OpenAICompatibleFieldSemanticInterpreter',
    () => {

        it(
            'interprets multiple fields in one structured model request',
            async () => {

                const fetchImpl =
                    vi.fn()
                        .mockResolvedValue(
                            jsonResponse({
                                choices: [
                                    {
                                        message: {
                                            content:
                                                JSON.stringify({
                                                    suggestions: [
                                                        {
                                                            candidateId:
                                                                'field-1',

                                                            aiRecommendation:
                                                                'Customer Rating',

                                                            description:
                                                                'Average rating represented by this field.',

                                                            confidence:
                                                                0.95,
                                                        },

                                                        {
                                                            candidateId:
                                                                'field-0',

                                                            aiRecommendation:
                                                                'Contact Phone Number',

                                                            description:
                                                                'Telephone number associated with the entity.',

                                                            confidence:
                                                                0.98,
                                                        },
                                                    ],
                                                }),
                                        },
                                    },
                                ],
                            }),
                        );


                const interpreter =
                    new OpenAICompatibleFieldSemanticInterpreter({
                        baseUrl:
                            'http://127.0.0.1:8000',

                        model:
                            'Qwen/Qwen3-4B-Instruct-2507',

                        fetchImpl,
                    });


                const result =
                    await interpreter.interpret({
                        fields:
                            createCandidates(),
                    });


                expect(
                    fetchImpl,
                ).toHaveBeenCalledOnce();


                expect(
                    result,
                ).toEqual([
                    {
                        candidateId:
                            'field-0',

                        aiRecommendation:
                            'Contact Phone Number',

                        description:
                            'Telephone number associated with the entity.',

                        confidence:
                            0.98,
                    },

                    {
                        candidateId:
                            'field-1',

                        aiRecommendation:
                            'Customer Rating',

                        description:
                            'Average rating represented by this field.',

                        confidence:
                            0.95,
                    },
                ]);
            },
        );


        it(
            'does not call the model when there are no fields',
            async () => {

                const fetchImpl =
                    vi.fn();


                const interpreter =
                    new OpenAICompatibleFieldSemanticInterpreter({
                        baseUrl:
                            'http://127.0.0.1:8000',

                        model:
                            'Qwen/Qwen3-4B-Instruct-2507',

                        fetchImpl,
                    });


                await expect(
                    interpreter.interpret({
                        fields:
                            [],
                    }),
                ).resolves.toEqual(
                    [],
                );


                expect(
                    fetchImpl,
                ).not.toHaveBeenCalled();
            },
        );


        it(
            'rejects model output containing an unknown candidate id',
            async () => {

                const fetchImpl =
                    vi.fn()
                        .mockResolvedValue(
                            jsonResponse({
                                choices: [
                                    {
                                        message: {
                                            content:
                                                JSON.stringify({
                                                    suggestions: [
                                                        {
                                                            candidateId:
                                                                'field-0',

                                                            aiRecommendation:
                                                                'Contact Phone Number',

                                                            description:
                                                                'Telephone number.',

                                                            confidence:
                                                                0.9,
                                                        },

                                                        {
                                                            candidateId:
                                                                'unknown-field',

                                                            aiRecommendation:
                                                                'Unknown',

                                                            description:
                                                                'Unknown field.',

                                                            confidence:
                                                                0.5,
                                                        },
                                                    ],
                                                }),
                                        },
                                    },
                                ],
                            }),
                        );


                const interpreter =
                    new OpenAICompatibleFieldSemanticInterpreter({
                        baseUrl:
                            'http://127.0.0.1:8000',

                        model:
                            'Qwen/Qwen3-4B-Instruct-2507',

                        fetchImpl,
                    });


                await expect(
                    interpreter.interpret({
                        fields:
                            createCandidates(),
                    }),
                ).rejects.toThrow(
                    'Semantic model returned an unknown candidateId.',
                );
            },
        );


        it(
            'does not accept an invalid semantic confidence',
            async () => {

                const fetchImpl =
                    vi.fn()
                        .mockResolvedValue(
                            jsonResponse({
                                choices: [
                                    {
                                        message: {
                                            content:
                                                JSON.stringify({
                                                    suggestions: [
                                                        {
                                                            candidateId:
                                                                'field-0',

                                                            aiRecommendation:
                                                                'Contact Phone Number',

                                                            description:
                                                                'Telephone number.',

                                                            confidence:
                                                                1.5,
                                                        },

                                                        {
                                                            candidateId:
                                                                'field-1',

                                                            aiRecommendation:
                                                                'Customer Rating',

                                                            description:
                                                                'Rating value.',

                                                            confidence:
                                                                0.9,
                                                        },
                                                    ],
                                                }),
                                        },
                                    },
                                ],
                            }),
                        );


                const interpreter =
                    new OpenAICompatibleFieldSemanticInterpreter({
                        baseUrl:
                            'http://127.0.0.1:8000',

                        model:
                            'Qwen/Qwen3-4B-Instruct-2507',

                        fetchImpl,
                    });


                await expect(
                    interpreter.interpret({
                        fields:
                            createCandidates(),
                    }),
                ).rejects.toThrow(
                    'Semantic model returned invalid confidence for field-0.',
                );
            },
        );


        it(
    'processes more than five fields sequentially in bounded batches',
    async () => {

        const fields:
            SemanticFieldCandidate[] =
            Array.from(
                {
                    length:
                        7,
                },
                (
                    _,
                    index,
                ) => ({
                    candidateId:
                        `field-${index}`,

                    fieldName:
                        `technicalField${index}`,

                    sampleValue:
                        `sample-${index}`,

                    type:
                        'string',

                    path:
                        `root.field${index}`,

                    source:
                        'DOM',

                    extractorId:
                        'test-extractor',
                }),
            );


        const fetchImpl =
            vi.fn()
                .mockImplementation(
                    async (
                        _input,
                        init,
                    ) => {

                        const request =
                            JSON.parse(
                                String(
                                    init?.body,
                                ),
                            ) as {
                                messages: Array<{
                                    role:
                                        string;

                                    content:
                                        string;
                                }>;
                            };


                        const userMessage =
                            request.messages.find(
                                message =>
                                    message.role
                                    === 'user',
                            );


                        if (
                            userMessage === undefined
                        ) {

                            throw new Error(
                                'Missing user message.',
                            );
                        }


                        const parsed =
                            JSON.parse(
                                userMessage.content,
                            ) as {
                                fields: Array<{
                                    candidateId:
                                        string;
                                }>;
                            };


                        return jsonResponse({
                            choices: [
                                {
                                    message: {
                                        content:
                                            JSON.stringify({
                                                suggestions:
                                                    parsed.fields.map(
                                                        field => ({
                                                            candidateId:
                                                                field.candidateId,

                                                            aiRecommendation:
                                                                `Recommendation ${field.candidateId}`,

                                                            description:
                                                                `Description for ${field.candidateId}.`,

                                                            confidence:
                                                                0.9,
                                                        }),
                                                    ),
                                            }),
                                    },
                                },
                            ],
                        });
                    },
                );


        const interpreter =
            new OpenAICompatibleFieldSemanticInterpreter({
                baseUrl:
                    'http://127.0.0.1:8000',

                model:
                    'test-model',

                batchSize:
                    5,

                fetchImpl,
            });


        const result =
            await interpreter.interpret({
                fields,
            });


        /**
         * Seven fields with a batch size of five:
         *
         * request 1 = 5
         * request 2 = 2
         */
        expect(
            fetchImpl,
        ).toHaveBeenCalledTimes(
            2,
        );


        expect(
            result,
        ).toHaveLength(
            7,
        );


        expect(
            result.map(
                suggestion =>
                    suggestion.candidateId,
            ),
        ).toEqual(
            fields.map(
                field =>
                    field.candidateId,
            ),
        );


        const firstRequest =
            JSON.parse(
                String(
                    fetchImpl.mock
                        .calls[0]?.[1]
                        ?.body,
                ),
            ) as {
                messages: Array<{
                    role:
                        string;

                    content:
                        string;
                }>;
            };


        const secondRequest =
            JSON.parse(
                String(
                    fetchImpl.mock
                        .calls[1]?.[1]
                        ?.body,
                ),
            ) as {
                messages: Array<{
                    role:
                        string;

                    content:
                        string;
                }>;
            };


        const firstUserMessage =
            firstRequest.messages.find(
                message =>
                    message.role
                    === 'user',
            );


        const secondUserMessage =
            secondRequest.messages.find(
                message =>
                    message.role
                    === 'user',
            );


        if (
            firstUserMessage === undefined
            || secondUserMessage === undefined
        ) {

            throw new Error(
                'Expected user messages.',
            );
        }


        const firstBatch =
            JSON.parse(
                firstUserMessage.content,
            ) as {
                fields:
                    unknown[];
            };


        const secondBatch =
            JSON.parse(
                secondUserMessage.content,
            ) as {
                fields:
                    unknown[];
            };


        expect(
            firstBatch.fields,
        ).toHaveLength(
            5,
        );


        expect(
            secondBatch.fields,
        ).toHaveLength(
            2,
        );
    },
);

        it(
            'preserves successful batches and continues after one malformed batch',
            async () => {

                const fields:
                    SemanticFieldCandidate[] =
                    Array.from(
                        {
                            length:
                                12,
                        },
                        (
                            _,
                            index,
                        ) => ({
                            candidateId:
                                `field-${index}`,

                            fieldName:
                                `technicalField${index}`,

                            sampleValue:
                                `sample-${index}`,

                            type:
                                'string',

                            path:
                                `root.field${index}`,

                            source:
                                'DOM',

                            extractorId:
                                'test-extractor',
                        }),
                    );


                let callIndex =
                    0;


                const fetchImpl =
                    vi.fn()
                        .mockImplementation(
                            async (
                                _input,
                                init,
                            ) => {

                                const currentCall =
                                    callIndex;

                                callIndex += 1;


                                if (
                                    currentCall === 1
                                ) {

                                    return jsonResponse({
                                        choices: [
                                            {
                                                message: {
                                                    content:
                                                        '{"suggestions":',
                                                },
                                            },
                                        ],
                                    });
                                }


                                const request =
                                    JSON.parse(
                                        String(
                                            init?.body,
                                        ),
                                    ) as {
                                        messages: Array<{
                                            role:
                                                string;

                                            content:
                                                string;
                                        }>;
                                    };


                                const userMessage =
                                    request.messages.find(
                                        message =>
                                            message.role
                                            === 'user',
                                    );


                                if (
                                    userMessage === undefined
                                ) {

                                    throw new Error(
                                        'Missing user message.',
                                    );
                                }


                                const parsed =
                                    JSON.parse(
                                        userMessage.content,
                                    ) as {
                                        fields: Array<{
                                            candidateId:
                                                string;
                                        }>;
                                    };


                                return jsonResponse({
                                    choices: [
                                        {
                                            message: {
                                                content:
                                                    JSON.stringify({
                                                        suggestions:
                                                            parsed.fields.map(
                                                                field => ({
                                                                    candidateId:
                                                                        field.candidateId,

                                                                    aiRecommendation:
                                                                        `Recommendation ${field.candidateId}`,

                                                                    description:
                                                                        `Description for ${field.candidateId}.`,

                                                                    confidence:
                                                                        0.9,
                                                                }),
                                                            ),
                                                    }),
                                            },
                                        },
                                    ],
                                });
                            },
                        );


                const warning =
                    vi.spyOn(
                        console,
                        'warn',
                    )
                        .mockImplementation(
                            () => undefined,
                        );


                try {

                    const interpreter =
                        new OpenAICompatibleFieldSemanticInterpreter({
                            baseUrl:
                                'http://127.0.0.1:8000',

                            model:
                                'test-model',

                            batchSize:
                                5,

                            fetchImpl,
                        });


                    const result =
                        await interpreter.interpret({
                            fields,
                        });


                    expect(
                        fetchImpl,
                    ).toHaveBeenCalledTimes(
                        3,
                    );


                    expect(
                        result.map(
                            suggestion =>
                                suggestion.candidateId,
                        ),
                    ).toEqual([
                        'field-0',
                        'field-1',
                        'field-2',
                        'field-3',
                        'field-4',
                        'field-10',
                        'field-11',
                    ]);


                    expect(
                        warning,
                    ).toHaveBeenCalledOnce();

                } finally {

                    warning.mockRestore();
                }
            },
        );


        it(
            'propagates HTTP failures without producing fake recommendations',
            async () => {

                const fetchImpl =
                    vi.fn()
                        .mockResolvedValue(
                            new Response(
                                'model unavailable',
                                {
                                    status:
                                        503,
                                },
                            ),
                        );


                const interpreter =
                    new OpenAICompatibleFieldSemanticInterpreter({
                        baseUrl:
                            'http://127.0.0.1:8000',

                        model:
                            'Qwen/Qwen3-4B-Instruct-2507',

                        fetchImpl,
                    });


                await expect(
                    interpreter.interpret({
                        fields:
                            createCandidates(),
                    }),
                ).rejects.toThrow(
                    'Semantic model request failed with HTTP 503',
                );
            },
        );
    },
);