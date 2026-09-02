import {
    loadEnvFile,
} from 'node:process';


interface OpenRouterResponse {

    model?:
        string;

    choices?: Array<{
        message?: {
            content?:
                string | null;
        };
    }>;

    usage?: {
        prompt_tokens?:
            number;

        completion_tokens?:
            number;

        total_tokens?:
            number;

        completion_tokens_details?: {
            reasoning_tokens?:
                number;
        };
    };

    error?: {
        message?:
            string;
    };
}


async function main() {

    loadEnvFile(
        '.env.local',
    );


    const apiKey =
        process.env
            .OPENROUTER_API_KEY;


    const model =
        process.env
            .OPENROUTER_MODEL
        ?? 'stealth/ox-alpha';


    if (
        apiKey === undefined
        || apiKey.trim().length === 0
    ) {

        throw new Error(
            'OPENROUTER_API_KEY is missing.',
        );
    }


    const controller =
        new AbortController();


    const timeout =
        setTimeout(
            () => {
                controller.abort();
            },
            30_000,
        );


    try {

        const response =
            await fetch(
                'https://openrouter.ai/api/v1/chat/completions',
                {
                    method:
                        'POST',

                    headers: {
                        Authorization:
                            `Bearer ${apiKey}`,

                        'Content-Type':
                            'application/json',
                    },

                    signal:
                        controller.signal,

                    body:
                        JSON.stringify({
                            model,

                            messages: [
                                {
                                    role:
                                        'system',

                                    content:
                                        (
                                            'You interpret scraped data fields. '
                                            + 'Return ONLY one compact JSON object '
                                            + 'with exactly these keys: '
                                            + 'recommendedTitle and description. '
                                            + 'Do not use markdown. '
                                            + 'Keep the description short.'
                                        ),
                                },

                                {
                                    role:
                                        'user',

                                    content:
                                        JSON.stringify({
                                            fieldName:
                                                'yield',

                                            sampleValues: [
                                                '250-300 Glass/hr',
                                            ],
                                        }),
                                },
                            ],

                            reasoning: {
                                effort:
                                    'low',
                            },

                            temperature:
                                0.1,

                            max_tokens:
                                356,
                        }),
                },
            );


        const data =
            (
                await response.json()
            ) as OpenRouterResponse;


        console.log(
            '\n==============================',
        );

        console.log(
            'OPENROUTER OX ALPHA SMOKE TEST',
        );

        console.log(
            '==============================\n',
        );


        console.log(
            'HTTP status:',
            response.status,
        );


        console.log(
            'Requested model:',
            model,
        );


        console.log(
            'Returned model:',
            data.model
            ?? 'unknown',
        );


        if (
            !response.ok
        ) {

            console.log(
                '\nError:',
                data.error?.message
                ?? 'Unknown OpenRouter error',
            );


            process.exitCode =
                1;

            return;
        }


        const content =
            data.choices?.[0]
                ?.message
                ?.content;


        console.log(
            '\nResponse:\n',
        );


        console.log(
            content
            ?? '[empty response]',
        );


        console.log(
            '\nToken usage:\n',
        );


       console.table([
    {
        input:
            data.usage
                ?.prompt_tokens
            ?? 0,

        reasoning:
            data.usage
                ?.completion_tokens_details
                ?.reasoning_tokens
            ?? 0,

        output:
            data.usage
                ?.completion_tokens
            ?? 0,

        total:
            data.usage
                ?.total_tokens
            ?? 0,
    },
]);


    } finally {

        clearTimeout(
            timeout,
        );
    }
}


main()
    .catch(
        error => {

            if (
                error instanceof Error
                && error.name
                    === 'AbortError'
            ) {

                console.error(
                    'OpenRouter request timed out after 30 seconds.',
                );

            } else {

                console.error(
                    error,
                );
            }


            process.exitCode =
                1;
        },
    );