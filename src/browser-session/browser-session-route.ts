import type {
    IncomingMessage,
    ServerResponse,
} from 'node:http';

import {
    BrowserSessionError,
} from './browser-session-error.js';

import type {
    BrowserSessionHandoffService,
} from './browser-session-handoff-service.js';


const BASE_PATH =
    '/api/browser-session';

const MAX_REQUEST_BODY_BYTES =
    64 * 1024;


type StartBody = {
    url?:
        unknown;
};


function sendJson(
    response:
        ServerResponse,

    statusCode:
        number,

    body:
        unknown,
): void {

    const payload =
        Buffer.from(
            JSON.stringify(
                body,
            ),
            'utf8',
        );


    response.writeHead(
        statusCode,
        {
            'content-type':
                'application/json; charset=utf-8',

            'content-length':
                String(
                    payload.length,
                ),

            'cache-control':
                'no-store',
        },
    );


    response.end(
        payload,
    );
}


async function readJsonBody(
    request:
        IncomingMessage,
): Promise<StartBody> {

    const chunks:
        Buffer[] =
        [];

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
            > MAX_REQUEST_BODY_BYTES
        ) {

            throw new Error(
                'Browser-session request body is too large.',
            );
        }


        chunks.push(
            buffer,
        );
    }


    const raw =
        Buffer.concat(
            chunks,
        )
            .toString(
                'utf8',
            )
            .trim();


    if (
        raw.length
        === 0
    ) {

        return {};
    }


    const parsed:
        unknown =
        JSON.parse(
            raw,
        );


    if (
        parsed === null
        || Array.isArray(
            parsed,
        )
        || typeof parsed
            !== 'object'
    ) {

        throw new Error(
            'Browser-session request body must be a JSON object.',
        );
    }


    return parsed;
}


function normalizeHttpUrl(
    value:
        unknown,
): string {

    if (
        typeof value
        !== 'string'
        || value.trim()
            .length
            === 0
    ) {

        throw new Error(
            'A non-empty url is required.',
        );
    }


    const parsed =
        new URL(
            value.trim(),
        );


    if (
        parsed.protocol
            !== 'http:'
        && parsed.protocol
            !== 'https:'
    ) {

        throw new Error(
            'Only HTTP(S) URLs are supported.',
        );
    }


    parsed.hash =
        '';


    return parsed.toString();
}


function sessionIdFromPath(
    pathname:
        string,

    suffix:
        '/status'
        | '/resume',
): string | null {

    if (
        !pathname.endsWith(
            suffix,
        )
    ) {

        return null;
    }


    const raw =
        pathname.slice(
            BASE_PATH.length,
            -suffix.length,
        );


    if (
        !raw.startsWith(
            '/',
        )
    ) {

        return null;
    }


    const sessionId =
        decodeURIComponent(
            raw.slice(
                1,
            ),
        )
            .trim();


    if (
        sessionId.length
            === 0
        || sessionId.includes(
            '/',
        )
    ) {

        return null;
    }


    return sessionId;
}


function closeSessionIdFromPath(
    pathname:
        string,
): string | null {

    if (
        !pathname.startsWith(
            `${BASE_PATH}/`,
        )
    ) {

        return null;
    }


    const sessionId =
        decodeURIComponent(
            pathname.slice(
                BASE_PATH.length
                + 1,
            ),
        )
            .trim();


    if (
        sessionId.length
            === 0
        || sessionId.includes(
            '/',
        )
    ) {

        return null;
    }


    return sessionId;
}


function resultStatusCode(
    decision:
        string,
): number {

    switch (
        decision
    ) {

        case 'ALLOW':
            return 200;

        case 'USER_ACTION_REQUIRED':
            return 202;

        case 'DENY':
            return 422;

        default:
            return 500;
    }
}


function errorStatusCode(
    error:
        unknown,
): number {

    if (
        !(error
            instanceof BrowserSessionError)
    ) {

        return 400;
    }


    switch (
        error.code
    ) {

        case 'SESSION_NOT_FOUND':
            return 404;

        case 'SESSION_EXPIRED':
        case 'SESSION_CLOSED':
            return 410;

        case 'SESSION_LIMIT_REACHED':
            return 429;

        case 'INVALID_SESSION_OPTIONS':
            return 500;

        case 'SESSION_LAUNCH_FAILED':
            return 500;
    }
}


/**
 * API:
 *
 * POST   /api/browser-session/start
 * GET    /api/browser-session/:id/status
 * POST   /api/browser-session/:id/resume
 * DELETE /api/browser-session/:id
 */
export async function tryHandleBrowserSessionRequest(
    request:
        IncomingMessage,

    response:
        ServerResponse,

    service:
        BrowserSessionHandoffService,
): Promise<boolean> {

    const requestUrl =
        new URL(
            request.url
            ?? '/',

            'http://127.0.0.1',
        );


    if (
        requestUrl.pathname
            === `${BASE_PATH}/start`
    ) {

        if (
            request.method
                !== 'POST'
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


        try {

            const body =
                await readJsonBody(
                    request,
                );


            const url =
                normalizeHttpUrl(
                    body.url,
                );


            const result =
                await service.start(
                    url,
                );


            sendJson(
                response,
                resultStatusCode(
                    result.evaluation.decision,
                ),
                result,
            );

        } catch (
            error
        ) {

            sendJson(
                response,
                errorStatusCode(
                    error,
                ),
                {
                    error:
                        error instanceof Error
                            ? error.message
                            : 'Unable to start browser session.',

                    ...(
                        error
                            instanceof BrowserSessionError
                            ? {
                                code:
                                    error.code,
                            }
                            : {}
                    ),
                },
            );
        }


        return true;
    }


    const statusSessionId =
        sessionIdFromPath(
            requestUrl.pathname,
            '/status',
        );


    if (
        statusSessionId
        !== null
    ) {

        if (
            request.method
                !== 'GET'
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


        try {

            sendJson(
                response,
                200,
                await service.status(
                    statusSessionId,
                ),
            );

        } catch (
            error
        ) {

            sendJson(
                response,
                errorStatusCode(
                    error,
                ),
                {
                    error:
                        error instanceof Error
                            ? error.message
                            : 'Unable to inspect browser session.',

                    ...(
                        error
                            instanceof BrowserSessionError
                            ? {
                                code:
                                    error.code,
                            }
                            : {}
                    ),
                },
            );
        }


        return true;
    }


    const resumeSessionId =
        sessionIdFromPath(
            requestUrl.pathname,
            '/resume',
        );


    if (
        resumeSessionId
        !== null
    ) {

        if (
            request.method
                !== 'POST'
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


        try {

            const result =
                await service.resume(
                    resumeSessionId,
                );


            sendJson(
                response,
                resultStatusCode(
                    result.evaluation.decision,
                ),
                result,
            );

        } catch (
            error
        ) {

            sendJson(
                response,
                errorStatusCode(
                    error,
                ),
                {
                    error:
                        error instanceof Error
                            ? error.message
                            : 'Unable to resume browser session.',

                    ...(
                        error
                            instanceof BrowserSessionError
                            ? {
                                code:
                                    error.code,
                            }
                            : {}
                    ),
                },
            );
        }


        return true;
    }


    const closeSessionId =
        closeSessionIdFromPath(
            requestUrl.pathname,
        );


    if (
        closeSessionId
        !== null
    ) {

        if (
            request.method
                !== 'DELETE'
        ) {

            return false;
        }


        const closed =
            await service.close(
                closeSessionId,
            );


        sendJson(
            response,
            closed
                ? 200
                : 404,
            {
                closed,
            },
        );


        return true;
    }


    return false;
}
