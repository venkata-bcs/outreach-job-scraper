// src/request-manager/url-utils.ts

import {
    Request,
} from '@crawlee/core';

import {
    createHash,
    randomUUID,
} from 'node:crypto';

import type {
    RequestedField,
} from '../core/contracts/scrape-job.js';


/**
 * Validate that a URL is syntactically valid
 * and uses an HTTP protocol that our scraper
 * currently supports.
 */
export function validateUrl(
    input:
        string,
): URL {

    let url:
        URL;


    try {

        url =
            new URL(
                input,
            );

    } catch {

        throw new Error(
            `Invalid URL: ${input}`,
        );
    }


    if (
        url.protocol !== 'http:'
        && url.protocol !== 'https:'
    ) {

        throw new Error(
            `Unsupported URL protocol: ${url.protocol}`,
        );
    }


    return url;
}


/**
 * Extract normalized hostname.
 */
export function getDomain(
    input:
        string,
): string {

    return validateUrl(
        input,
    )
        .hostname
        .toLowerCase();
}


/**
 * Let Crawlee generate the normalized base
 * unique key for the URL.
 *
 * This keeps URL identity rules aligned with
 * Crawlee rather than creating another
 * independent URL-normalization algorithm.
 */
export function getBaseUniqueKey(
    url:
        string,
): string {

    const request =
        new Request({
            url,
        });


    return request.uniqueKey;
}


/**
 * Create our current time-bucketed queue key.
 *
 * IMPORTANT:
 *
 * This represents URL/time identity only.
 *
 * Scrape-job intent such as requestedFields is
 * added separately by
 * createScrapeJobDeduplicationKey().
 *
 * This is NOT a true sliding deduplication window.
 */
export function createDeduplicationKey(
    url:
        string,

    windowMs:
        number,

    forceRefresh =
        false,

    nowMs =
        Date.now(),
): string {

    if (
        !Number.isSafeInteger(
            windowMs,
        )
        || windowMs <= 0
    ) {

        throw new Error(
            'deduplicationWindowMs must be a positive safe integer.',
        );
    }


    const baseKey =
        getBaseUniqueKey(
            url,
        );


    /**
     * forceRefresh intentionally creates a
     * completely unique queue identity.
     */
    if (
        forceRefresh
    ) {

        return (
            `${baseKey}`
            + `:force:`
            + randomUUID()
        );
    }


    const timeBucket =
        Math.floor(
            nowMs
            / windowMs,
        );


    return (
        `${baseKey}`
        + `:window:`
        + `${timeBucket}`
    );
}


/**
 * Build a deterministic fingerprint for the
 * universal requested-field schema.
 *
 * The raw field configuration is NOT placed
 * inside the Crawlee uniqueKey.
 *
 * Instead it is serialized with a stable
 * property order and hashed.
 *
 * This prevents potentially long descriptions,
 * paths or aliases from leaking into queue keys.
 */
export function createRequestedFieldsFingerprint(
    requestedFields:
        readonly RequestedField[],
): string {

    const canonicalFields =
        requestedFields.map(
            field => ({

                name:
                    field.name,

                type:
                    field.type,

                description:
                    field.description
                    ?? null,

                aliases:
                    field.aliases
                    ?? [],

                paths:
                    field.paths
                    ?? [],

                required:
                    field.required
                    ?? false,
            }),
        );


    return createHash(
        'sha256',
    )
        .update(
            JSON.stringify(
                canonicalFields,
            ),
            'utf8',
        )
        .digest(
            'hex',
        );
}


/**
 * Create the queue identity for one logical
 * scrape intent.
 *
 * Identity currently consists of:
 *
 * normalized URL
 * +
 * requested-field schema
 * +
 * deduplication time bucket
 *
 * Therefore:
 *
 * same URL + same schema
 *     -> duplicate inside the same bucket
 *
 * same URL + different schema
 *     -> different scrape job
 *
 * forceRefresh
 *     -> always unique
 */
export function createScrapeJobDeduplicationKey(
    url:
        string,

    requestedFields:
        readonly RequestedField[],

    windowMs:
        number,

    forceRefresh =
        false,

    nowMs =
        Date.now(),
): string {

    const baseKey =
        createDeduplicationKey(
            url,
            windowMs,
            forceRefresh,
            nowMs,
        );


    /**
     * forceRefresh is already globally unique,
     * so no schema suffix is required.
     */
    if (
        forceRefresh
    ) {

        return baseKey;
    }


    const schemaFingerprint =
        createRequestedFieldsFingerprint(
            requestedFields,
        );


    return (
        `${baseKey}`
        + `:schema:`
        + schemaFingerprint
    );
}