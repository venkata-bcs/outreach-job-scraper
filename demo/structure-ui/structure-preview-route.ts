import type {
    IncomingMessage,
    ServerResponse,
} from 'node:http';

import type {
    PagePreviewService,
} from './page-preview-service.js';

import {
    PagePreviewError,
} from './page-preview-service.js';


const PREVIEW_PATH =
    '/api/structure/preview';

const MAX_REQUEST_BODY_BYTES =
    64 * 1024;


type PreviewRequestBody = {
    url?:
        unknown;

    sessionId?:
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
): Promise<PreviewRequestBody> {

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
            > MAX_REQUEST_BODY_BYTES
        ) {

            throw new Error(
                'Preview request body is too large.',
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
        raw.length === 0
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
            'Preview request body must be a JSON object.',
        );
    }


    return parsed;
}


/**
 * Small isolated route handler for the structure-preview
 * feature.
 *
 * Returns true only when this request belongs to the
 * preview endpoint. Existing server routes remain untouched.
 */
export async function tryHandleStructurePreviewRequest(
    request:
        IncomingMessage,

    response:
        ServerResponse,

    previewService:
        PagePreviewService,
): Promise<boolean> {

    const requestUrl =
        new URL(
            request.url
            ?? '/',

            'http://127.0.0.1',
        );


    if (
        requestUrl.pathname
        !== PREVIEW_PATH
    ) {

        return false;
    }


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


        if (
            typeof body.url
            !== 'string'
            || body.url.trim()
                .length === 0
        ) {

            sendJson(
                response,
                400,
                {
                    error:
                        'A non-empty url is required.',
                },
            );


            return true;
        }


        let sessionId:
            string
            | undefined;


        if (
            body.sessionId
            !== undefined
        ) {

            if (
                typeof body.sessionId
                    !== 'string'
                || body.sessionId.trim()
                    .length
                    === 0
                || body.sessionId.length
                    > 256
            ) {

                sendJson(
                    response,
                    400,
                    {
                        error:
                            'sessionId must be a non-empty string when provided.',
                    },
                );


                return true;
            }


            sessionId =
                body.sessionId.trim();
        }


        const screenshot =
            await previewService.capture(
                body.url,
                {
                    ...(
                        sessionId
                            === undefined
                            ? {}
                            : {
                                browserSessionId:
                                    sessionId,
                            }
                    ),
                },
            );


        response.writeHead(
            200,
            {
                'content-type':
                    'image/png',

                'content-length':
                    String(
                        screenshot.length,
                    ),

                'cache-control':
                    'no-store',

                'x-content-type-options':
                    'nosniff',
            },
        );


        response.end(
            screenshot,
        );


        return true;

    } catch (
        error
    ) {

        sendJson(
            response,
            error instanceof PagePreviewError
            && error.code === 'UNUSABLE_PAGE_STATE'
                ? 422
                : 500,
            {
                error:
                    error instanceof Error
                        ? error.message
                        : 'Unable to generate page preview.',

                ...(error instanceof PagePreviewError
                    ? {
                        code:
                            error.code,
                    }
                    : {}),
            },
        );


        return true;
    }
}
