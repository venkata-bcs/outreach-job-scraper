import type {
    IncomingMessage,
    ServerResponse,
} from 'node:http';

import type {
    RequestedField,
    RequestedFieldType,
} from '../core/contracts/scrape-job.js';

import type {
    SelectedTargetInput,
    SelectedTargetScrapeInput,
    SelectedTargetScrapeSubmission,
} from './selected-target-scrape-service.js';


const SCRAPE_SELECTED_PATH =
    '/api/structure/scrape-selected';


const MAX_BODY_BYTES =
    256 * 1024;


const MAX_TARGETS =
    200;


const MAX_REQUESTED_FIELDS =
    100;


const REQUESTED_FIELD_TYPES =
    new Set<RequestedFieldType>([
        'string',
        'number',
        'boolean',
        'array',
    ]);


type StructureScrapeRequestBody = {

    targets?:
        unknown;

    requestedFields?:
        unknown;
};


/**
 * Minimal dependency required by this HTTP route.
 *
 * SelectedTargetScrapeService satisfies this
 * interface directly.
 */
export type StructureScrapeSubmissionPort = {

    submit(
        input:
            SelectedTargetScrapeInput,
    ): Promise<
        SelectedTargetScrapeSubmission
    >;
};


class StructureScrapeRequestError
    extends Error {

    constructor(
        message:
            string,
    ) {

        super(
            message,
        );


        this.name =
            'StructureScrapeRequestError';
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


function requireNonEmptyString(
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

        throw new StructureScrapeRequestError(
            message,
        );
    }


    return value;
}


function parseHttpUrl(
    value:
        unknown,
): string {

    const url =
        requireNonEmptyString(
            value,
            'Each target URL must be a non-empty string.',
        );


    let parsed:
        URL;


    try {

        parsed =
            new URL(
                url,
            );

    } catch {

        throw new StructureScrapeRequestError(
            `Invalid target URL: ${url}`,
        );
    }


    if (
        parsed.protocol !== 'http:'
        && parsed.protocol !== 'https:'
    ) {

        throw new StructureScrapeRequestError(
            'Target URLs must use HTTP(S).',
        );
    }


    /**
     * Preserve the structure-discovery URL exactly
     * as supplied.
     *
     * RequestManager remains responsible for its
     * own URL normalization.
     */
    return url;
}


function parseOptionalStringArray(
    value:
        unknown,

    propertyName:
        string,
): string[] | undefined {

    if (
        value === undefined
    ) {

        return undefined;
    }


    if (
        !Array.isArray(
            value,
        )
    ) {

        throw new StructureScrapeRequestError(
            `${propertyName} must be an array of strings.`,
        );
    }


    const result:
        string[] = [];


    for (
        const item
        of value
    ) {

        if (
            typeof item !== 'string'
        ) {

            throw new StructureScrapeRequestError(
                `${propertyName} must contain only strings.`,
            );
        }


        result.push(
            item,
        );
    }


    return result;
}


function parseRequestedField(
    value:
        unknown,

    index:
        number,
): RequestedField {

    if (
        !isRecord(
            value,
        )
    ) {

        throw new StructureScrapeRequestError(
            `requestedFields[${index}] must be an object.`,
        );
    }


    const name =
        requireNonEmptyString(
            value.name,
            `requestedFields[${index}].name is required.`,
        );


    if (
        typeof value.type !== 'string'
        || !REQUESTED_FIELD_TYPES.has(
            value.type as RequestedFieldType,
        )
    ) {

        throw new StructureScrapeRequestError(
            `requestedFields[${index}].type must be `
            + 'string, number, boolean, or array.',
        );
    }


    const type =
        value.type as RequestedFieldType;


    if (
        value.description !== undefined
        && typeof value.description
            !== 'string'
    ) {

        throw new StructureScrapeRequestError(
            `requestedFields[${index}].description must be a string.`,
        );
    }


    if (
        value.required !== undefined
        && typeof value.required
            !== 'boolean'
    ) {

        throw new StructureScrapeRequestError(
            `requestedFields[${index}].required must be a boolean.`,
        );
    }


    const aliases =
        parseOptionalStringArray(
            value.aliases,
            `requestedFields[${index}].aliases`,
        );


    const paths =
        parseOptionalStringArray(
            value.paths,
            `requestedFields[${index}].paths`,
        );


    const field:
        RequestedField = {

        name,

        type,
    };


    if (
        value.description !== undefined
    ) {

        field.description =
            value.description;
    }


    if (
        aliases !== undefined
    ) {

        field.aliases =
            aliases;
    }


    if (
        paths !== undefined
    ) {

        field.paths =
            paths;
    }


    if (
        value.required !== undefined
    ) {

        field.required =
            value.required;
    }


    return field;
}


function parseTarget(
    value:
        unknown,

    index:
        number,
): SelectedTargetInput {

    if (
        !isRecord(
            value,
        )
    ) {

        throw new StructureScrapeRequestError(
            `targets[${index}] must be an object.`,
        );
    }


    return {

        nodeId:
            requireNonEmptyString(
                value.nodeId,
                `targets[${index}].nodeId is required.`,
            ),

        label:
            requireNonEmptyString(
                value.label,
                `targets[${index}].label is required.`,
            ),

        url:
            parseHttpUrl(
                value.url,
            ),
    };
}


/**
 * Validate the public HTTP payload before it reaches
 * SelectedTargetScrapeService / RequestManager.
 *
 * This validation is generic and has no knowledge of
 * any website type or business domain.
 */
export function parseStructureScrapeRequest(
    rawBody:
        unknown,
): SelectedTargetScrapeInput {

    if (
        !isRecord(
            rawBody,
        )
    ) {

        throw new StructureScrapeRequestError(
            'Request body must be a JSON object.',
        );
    }


    const body =
        rawBody as StructureScrapeRequestBody;


    if (
        !Array.isArray(
            body.targets,
        )
        || body.targets.length === 0
    ) {

        throw new StructureScrapeRequestError(
            'targets must contain at least one selected target.',
        );
    }


    if (
        body.targets.length
        > MAX_TARGETS
    ) {

        throw new StructureScrapeRequestError(
            `A maximum of ${MAX_TARGETS} targets may be submitted at once.`,
        );
    }


    if (
        !Array.isArray(
            body.requestedFields,
        )
        || body.requestedFields.length
            === 0
    ) {

        throw new StructureScrapeRequestError(
            'requestedFields must contain at least one field.',
        );
    }


    if (
        body.requestedFields.length
        > MAX_REQUESTED_FIELDS
    ) {

        throw new StructureScrapeRequestError(
            `A maximum of ${MAX_REQUESTED_FIELDS} requested fields may be submitted at once.`,
        );
    }


    const seenNodeIds =
        new Set<string>();


    const targets =
        body.targets.map(
            (
                target,
                index,
            ) => {

                const parsedTarget =
                    parseTarget(
                        target,
                        index,
                    );


                if (
                    seenNodeIds.has(
                        parsedTarget.nodeId,
                    )
                ) {

                    throw new StructureScrapeRequestError(
                        `Duplicate target nodeId: ${parsedTarget.nodeId}`,
                    );
                }


                seenNodeIds.add(
                    parsedTarget.nodeId,
                );


                return parsedTarget;
            },
        );


    const requestedFields =
        body.requestedFields.map(
            (
                field,
                index,
            ) =>
                parseRequestedField(
                    field,
                    index,
                ),
        );


    return {

        targets,

        requestedFields,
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

            throw new StructureScrapeRequestError(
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

        throw new StructureScrapeRequestError(
            'Request body is required.',
        );
    }


    try {

        return JSON.parse(
            text,
        );

    } catch {

        throw new StructureScrapeRequestError(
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


/**
 * Handle only:
 *
 * POST /api/structure/scrape-selected
 *
 * Return false when the request belongs to some
 * other server route.
 */
export async function tryHandleStructureScrapeRequest(
    request:
        IncomingMessage,

    response:
        ServerResponse,

    submissionPort:
        StructureScrapeSubmissionPort,
): Promise<boolean> {

    const requestUrl =
        new URL(
            request.url
            ?? '/',

            'http://127.0.0.1',
        );


    if (
        requestUrl.pathname
        !== SCRAPE_SELECTED_PATH
    ) {

        return false;
    }


    if (
        request.method !== 'POST'
    ) {

        response.writeHead(
            405,
            {
                'content-type':
                    'application/json; charset=utf-8',

                'cache-control':
                    'no-store',

                'allow':
                    'POST',

                'x-content-type-options':
                    'nosniff',
            },
        );


        response.end(
            JSON.stringify({
                error:
                    'Method not allowed.',
            }),
        );


        return true;
    }


    let input:
        SelectedTargetScrapeInput;


    try {

        const rawBody =
            await readJsonBody(
                request,
            );


        input =
            parseStructureScrapeRequest(
                rawBody,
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
                        : 'Invalid scrape request.',
            },
        );


        return true;
    }


    try {

        const submission =
            await submissionPort
                .submit(
                    input,
                );


        /**
         * Jobs have been accepted into the scraper
         * lifecycle, but processing can continue
         * asynchronously.
         */
        sendJson(
            response,
            202,
            submission,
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
                        : 'Unable to submit scrape jobs.',
            },
        );
    }


    return true;
}