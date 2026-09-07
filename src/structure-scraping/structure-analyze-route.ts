import type {
    IncomingMessage,
    ServerResponse,
} from 'node:http';

import type {
    TargetAnalysisInput,
    TargetAnalysisResult,
} from './target-analysis-service.js';


const ANALYZE_TARGET_PATH =
    '/api/structure/analyze-target';


const MAX_BODY_BYTES =
    64 * 1024;


export type StructureTargetAnalysisPort = {

    analyze(
        input:
            TargetAnalysisInput,
    ): Promise<
        TargetAnalysisResult
    >;
};


class StructureAnalyzeRequestError
    extends Error {

    constructor(
        message:
            string,
    ) {

        super(
            message,
        );


        this.name =
            'StructureAnalyzeRequestError';
    }
}


function isRecord(
    value:
        unknown,
): value is Record<
    string,
    unknown
> {

    return (
        typeof value === 'object'
        && value !== null
        && !Array.isArray(
            value,
        )
    );
}


function requireString(
    value:
        unknown,

    message:
        string,
): string {

    if (
        typeof value !== 'string'
        || value.trim()
            .length === 0
    ) {

        throw new StructureAnalyzeRequestError(
            message,
        );
    }


    return value.trim();
}


function requireHttpUrl(
    value:
        unknown,
): string {

    const raw =
        requireString(
            value,
            'target.url is required.',
        );


    let parsed:
        URL;


    try {

        parsed =
            new URL(
                raw,
            );

    } catch {

        throw new StructureAnalyzeRequestError(
            `Invalid target URL: ${raw}`,
        );
    }


    if (
        parsed.protocol !== 'http:'
        && parsed.protocol !== 'https:'
    ) {

        throw new StructureAnalyzeRequestError(
            'target.url must use HTTP(S).',
        );
    }


    return raw;
}


export function parseStructureAnalyzeRequest(
    rawBody:
        unknown,
): TargetAnalysisInput {

    if (
        !isRecord(
            rawBody,
        )
    ) {

        throw new StructureAnalyzeRequestError(
            'Request body must be a JSON object.',
        );
    }


    if (
        !isRecord(
            rawBody.target,
        )
    ) {

        throw new StructureAnalyzeRequestError(
            'target is required.',
        );
    }


    const target =
        rawBody.target;


    return {

        nodeId:
            requireString(
                target.nodeId,
                'target.nodeId is required.',
            ),

        label:
            requireString(
                target.label,
                'target.label is required.',
            ),

        url:
            requireHttpUrl(
                target.url,
            ),

        ...(
            rawBody.sessionId === undefined
                ? {}
                : {
                    browserSessionId:
                        requireString(
                            rawBody.sessionId,
                            'sessionId must be a non-empty string when provided.',
                        ),
                }
        ),

        ...(rawBody.debug === true
            ? {
                debug:
                    true,
            }
            : {}),
    };
}


async function readJsonBody(
    request:
        IncomingMessage,
): Promise<unknown> {

    const chunks:
        Buffer[] = [];


    let totalBytes =
        0;


    for await (
        const chunk
        of request
    ) {

        const buffer =
            Buffer.isBuffer(
                chunk,
            )
                ? chunk
                : Buffer.from(
                    chunk,
                );


        totalBytes +=
            buffer.length;


        if (
            totalBytes
            > MAX_BODY_BYTES
        ) {

            throw new StructureAnalyzeRequestError(
                'Request body is too large.',
            );
        }


        chunks.push(
            buffer,
        );
    }


    const text =
        Buffer.concat(
            chunks,
        )
            .toString(
                'utf8',
            );


    if (
        text.trim()
            .length === 0
    ) {

        throw new StructureAnalyzeRequestError(
            'Request body is required.',
        );
    }


    try {

        return JSON.parse(
            text,
        );

    } catch {

        throw new StructureAnalyzeRequestError(
            'Request body must contain valid JSON.',
        );
    }
}


function sendJson(
    response:
        ServerResponse,

    statusCode:
        number,

    body:
        unknown,
): void {

    response.writeHead(
        statusCode,
        {
            'content-type':
                'application/json; charset=utf-8',

            'cache-control':
                'no-store',

            'x-content-type-options':
                'nosniff',
        },
    );


    response.end(
        JSON.stringify(
            body,
        ),
    );
}


export async function tryHandleStructureAnalyzeRequest(
    request:
        IncomingMessage,

    response:
        ServerResponse,

    analysisPort:
        StructureTargetAnalysisPort,
): Promise<boolean> {

    const requestUrl =
        new URL(
            request.url
            ?? '/',

            'http://127.0.0.1',
        );


    if (
        requestUrl.pathname
        !== ANALYZE_TARGET_PATH
    ) {

        return false;
    }


    if (
        request.method !== 'POST'
    ) {

        sendJson(
            response,
            405,
            {
                error:
                    'Method not allowed.',
            },
        );


        return true;
    }


    let input:
        TargetAnalysisInput;


    try {

        input =
            parseStructureAnalyzeRequest(
                await readJsonBody(
                    request,
                ),
            );

    } catch (
        error
    ) {

        sendJson(
            response,
            400,
            {
                error:
                    error instanceof Error
                        ? error.message
                        : 'Invalid analysis request.',
            },
        );


        return true;
    }


    try {

        const result =
            await analysisPort
                .analyze(
                    input,
                );


        sendJson(
            response,
            200,
            result,
        );

    } catch (
        error
    ) {

        sendJson(
            response,
            500,
            {
                error:
                    error instanceof Error
                        ? error.message
                        : 'Unable to analyze target.',
            },
        );
    }


    return true;
}