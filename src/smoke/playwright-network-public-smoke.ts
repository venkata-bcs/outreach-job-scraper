import {
    PlaywrightRenderer,
} from '../browser/playwright-renderer.js';

import type {
    NetworkResponse,
} from '../core/contracts/browser/network-response.js';

import {
    load,
} from 'cheerio';


const url =
    'https://www.naukri.com/remote-jobs?src=discovery_trendingWdgt_homepage_srch';


/**
 * Avoid printing query parameters because
 * real API URLs can contain identifiers,
 * signatures, tracking parameters, etc.
 */
function sanitizeUrl(
    value:
        string,
): string {

    try {

        const parsed =
            new URL(
                value,
            );


        return (
            parsed.origin
            + parsed.pathname
        );

    } catch {

        return '[invalid-url]';
    }
}


/**
 * We do NOT print response bodies.
 *
 * For valid JSON responses we only inspect
 * their structural top-level keys.
 */
function getJsonTopLevelKeys(
    response:
        NetworkResponse,
): string[] {

    if (
        response.body
        === undefined
    ) {

        return [];
    }


    const contentType =
        response.contentType
            ?.toLowerCase()
        ?? '';


    if (
        !contentType.includes(
            'json',
        )
    ) {

        return [];
    }


    try {

        const parsed:
            unknown =
            JSON.parse(
                response.body,
            );


        if (
            parsed === null
            || Array.isArray(
                parsed,
            )
            || typeof parsed
                !== 'object'
        ) {

            return [];
        }


        return Object
            .keys(
                parsed,
            )
            .slice(
                0,
                20,
            );

    } catch {

        return [];
    }
}

type PageDetails = {

    title:
        string;

    description?:
        string;

    canonical?:
        string;

    robots?:
        string;

    language?:
        string;

    text:
        string;

    headings:
        Array<{
            level:
                string;

            text:
                string;
        }>;

    links:
        Array<{
            text:
                string;

            href:
                string;
        }>;

    images:
        Array<{
            src:
                string;

            alt:
                string;
        }>;

    buttons:
        string[];

    forms:
        Array<{
            action:
                string;

            method:
                string;

            inputs:
                Array<{
                    name:
                        string;

                    type:
                        string;

                    placeholder:
                        string;
                }>;
        }>;

    meta:
        Record<
            string,
            string
        >;

    scripts:
        string[];

    jsonLd:
        unknown[];

    dataAttributes:
        Array<{
            element:
                string;

            attributes:
                Record<
                    string,
                    string
                >;
        }>;

    counts: {
        elements:
            number;

        links:
            number;

        images:
            number;

        forms:
            number;

        inputs:
            number;

        buttons:
            number;

        scripts:
            number;
    };
};


function resolveUrl(
    value:
        string,

    baseUrl:
        string,
): string {

    if (
        value.trim()
            .length === 0
    ) {
        return '';
    }


    try {

        return new URL(
            value,
            baseUrl,
        ).href;

    } catch {

        return value;
    }
}


function extractPageDetails(
    html:
        string,

    baseUrl:
        string,
): PageDetails {

    const $ =
        load(
            html,
        );


    const meta:
        Record<
            string,
            string
        > = {};


    $(
        'meta',
    ).each(
        (
            _,
            element,
        ) => {

            const name =
                $(
                    element,
                ).attr(
                    'name',
                )
                ?? $(
                    element,
                ).attr(
                    'property',
                )
                ?? $(
                    element,
                ).attr(
                    'itemprop',
                );


            const content =
                $(
                    element,
                ).attr(
                    'content',
                );


            if (
                name
                && content
            ) {

                meta[
                    name
                ] =
                    content;
            }
        },
    );


    const headings =
        $(
            'h1, h2, h3, h4, h5, h6',
        )
            .map(
                (
                    _,
                    element,
                ) => ({

                    level:
                        element.tagName
                            .toLowerCase(),

                    text:
                        $(
                            element,
                        )
                            .text()
                            .replace(
                                /\s+/g,
                                ' ',
                            )
                            .trim(),
                }),
            )
            .get()
            .filter(
                heading =>
                    heading.text.length > 0,
            );


    const links =
        $(
            'a[href]',
        )
            .map(
                (
                    _,
                    element,
                ) => {

                    const href =
                        $(
                            element,
                        ).attr(
                            'href',
                        )
                        ?? '';


                    return {

                        text:
                            $(
                                element,
                            )
                                .text()
                                .replace(
                                    /\s+/g,
                                    ' ',
                                )
                                .trim(),

                        href:
                            resolveUrl(
                                href,
                                baseUrl,
                            ),
                    };
                },
            )
            .get();


    const images =
        $(
            'img',
        )
            .map(
                (
                    _,
                    element,
                ) => {

                    const src =
                        $(
                            element,
                        ).attr(
                            'src',
                        )
                        ?? $(
                            element,
                        ).attr(
                            'data-src',
                        )
                        ?? '';


                    return {

                        src:
                            resolveUrl(
                                src,
                                baseUrl,
                            ),

                        alt:
                            $(
                                element,
                            ).attr(
                                'alt',
                            )
                            ?? '',
                    };
                },
            )
            .get();


    const buttons =
        $(
            'button, input[type="button"], input[type="submit"]',
        )
            .map(
                (
                    _,
                    element,
                ) =>
                    $(
                        element,
                    )
                        .text()
                        .trim()
                    || $(
                        element,
                    ).attr(
                        'value',
                    )
                    || $(
                        element,
                    ).attr(
                        'aria-label',
                    )
                    || '',
            )
            .get()
            .filter(
                value =>
                    value.length > 0,
            );


    const forms =
        $(
            'form',
        )
            .map(
                (
                    _,
                    element,
                ) => {

                    const form =
                        $(
                            element,
                        );


                    const inputs =
                        form
                            .find(
                                'input, textarea, select',
                            )
                            .map(
                                (
                                    _,
                                    input,
                                ) => {

                                    const node =
                                        $(
                                            input,
                                        );


                                    return {

                                        name:
                                            node.attr(
                                                'name',
                                            )
                                            ?? '',

                                        type:
                                            node.attr(
                                                'type',
                                            )
                                            ?? input.tagName,

                                        placeholder:
                                            node.attr(
                                                'placeholder',
                                            )
                                            ?? '',
                                    };
                                },
                            )
                            .get();


                    return {

                        action:
                            resolveUrl(
                                form.attr(
                                    'action',
                                )
                                ?? '',
                                baseUrl,
                            ),

                        method:
                            (
                                form.attr(
                                    'method',
                                )
                                ?? 'GET'
                            ).toUpperCase(),

                        inputs,
                    };
                },
            )
            .get();


    const scripts =
        $(
            'script[src]',
        )
            .map(
                (
                    _,
                    element,
                ) =>
                    resolveUrl(
                        $(
                            element,
                        ).attr(
                            'src',
                        )
                        ?? '',
                        baseUrl,
                    ),
            )
            .get()
            .filter(
                src =>
                    src.length > 0,
            );


    const jsonLd:
        unknown[] = [];


    $(
        'script[type="application/ld+json"]',
    ).each(
        (
            _,
            element,
        ) => {

            const content =
                $(
                    element,
                ).text();


            if (
                content.trim()
                    .length === 0
            ) {
                return;
            }


            try {

                jsonLd.push(
                    JSON.parse(
                        content,
                    ),
                );

            } catch {

                /**
                 * Ignore malformed JSON-LD in smoke
                 * diagnostics.
                 */
            }
        },
    );


    const dataAttributes:
        PageDetails[
            'dataAttributes'
        ] = [];


    $(
        '*',
    ).each(
        (
            _,
            element,
        ) => {

            if (
                dataAttributes.length
                >= 200
            ) {
                return;
            }


            /**
             * Cheerio exposes callback nodes as
             * AnyNode.
             *
             * Only element nodes contain HTML
             * attributes and a tag name, so narrow
             * the node before accessing them.
             */
            if (
                !(
                    'attribs'
                    in element
                )
                || !(
                    'name'
                    in element
                )
            ) {

                return;
            }


            const attributes:
                Record<
                    string,
                    string
                > = {};


            for (
                const [
                    name,
                    value,
                ]
                of Object.entries(
                    element.attribs,
                )
            ) {

                if (
                    name.startsWith(
                        'data-',
                    )
                ) {

                    attributes[
                        name
                    ] =
                        value;
                }
            }


            if (
                Object.keys(
                    attributes,
                ).length > 0
            ) {

                dataAttributes.push({

                    element:
                        element.name,

                    attributes,
                });
            }
        },
    );


    /**
     * Remove non-visible-content containers before
     * building the page-text snapshot.
     */
    $(
        'script, style, noscript, template, svg',
    ).remove();


    const text =
        $(
            'body',
        )
            .text()
            .replace(
                /\s+/g,
                ' ',
            )
            .trim();


    return {

        title:
            $(
                'title',
            ).text()
                .trim(),

        description:
            meta.description,

        canonical:
            resolveUrl(
                $(
                    'link[rel="canonical"]',
                ).attr(
                    'href',
                )
                ?? '',
                baseUrl,
            )
            || undefined,

        robots:
            meta.robots,

        language:
            $(
                'html',
            ).attr(
                'lang',
            ),

        text,

        headings,

        links,

        images,

        buttons,

        forms,

        meta,

        scripts,

        jsonLd,

        dataAttributes,

        counts: {

            elements:
                $(
                    '*',
                ).length,

            links:
                links.length,

            images:
                images.length,

            forms:
                forms.length,

            inputs:
                $(
                    'input, textarea, select',
                ).length,

            buttons:
                buttons.length,

            scripts:
                scripts.length,
        },
    };
}


console.log(
    '\n========================================',
);

console.log(
    'PHASE 13 PUBLIC NETWORK SMOKE',
);

console.log(
    '========================================',
);

console.log(
    '\nTarget:',
    url,
);


const renderer =
    new PlaywrightRenderer();


const rendered =
    await renderer.render(
        url,
        {
            /**
             * Do not use networkidle here.
             *
             * Large sites such as Instagram
             * may maintain continuous network
             * activity.
             */
            waitUntil:
                'domcontentloaded',

            /**
             * Allow normal client-side API
             * traffic to occur after initial
             * DOM loading.
             */
            settleTimeMs:
                10_000,

            timeoutMs:
                30_000,

            headless:
                false,

            network:
                {
                    enabled:
                        true,

                    maxResponses:
                        200,

                    maxBodyBytes:
                        1024
                        * 1024,

                    maxTotalBodyBytes:
                        4
                        * 1024
                        * 1024,

                    bodyReadTimeoutMs:
                        2_000,
                },
        },
    );

const pageDetails =
    extractPageDetails(
        rendered.html,
        rendered.finalUrl,
    );


function printSection(
    title:
        string,
): void {

    console.log(
        '\n========================================',
    );

    console.log(
        title,
    );

    console.log(
        '========================================',
    );
}


function truncateForConsole(
    value:
        string,

    maxLength:
        number,
): string {

    if (
        value.length
        <= maxLength
    ) {

        return value;
    }


    return (
        value.slice(
            0,
            maxLength,
        )
        + ` ... [truncated ${value.length - maxLength} chars]`
    );
}


function safeDataAttributeValue(
    name:
        string,

    value:
        string,
): string {

    if (
        /(?:token|secret|auth|authorization|cookie|session|password|signature|api[-_]?key)/i
            .test(
                name,
            )
    ) {

        return '[REDACTED]';
    }


    return truncateForConsole(
        value,
        500,
    );
}


printSection(
    'PAGE RESULT',
);


console.log(
    'Final URL:',
    rendered.finalUrl,
);


console.log(
    'Title:',
    rendered.title
    ?? pageDetails.title
    ?? 'none',
);


console.log(
    'Rendered HTML bytes:',
    Buffer.byteLength(
        rendered.html,
        'utf8',
    ),
);


console.log(
    'Rendered text characters:',
    pageDetails.text.length,
);


console.log(
    'Language:',
    pageDetails.language
    ?? 'unknown',
);


console.log(
    'Description:',
    pageDetails.description
    ?? 'none',
);


console.log(
    'Canonical:',
    pageDetails.canonical
    ?? 'none',
);


console.log(
    'Robots:',
    pageDetails.robots
    ?? 'none',
);


console.log(
    '\nElement counts:',
    pageDetails.counts,
);


/**
 * ----------------------------------------
 * META
 * ----------------------------------------
 */
printSection(
    `META DATA (${Object.keys(pageDetails.meta).length})`,
);


for (
    const [
        name,
        content,
    ]
    of Object.entries(
        pageDetails.meta,
    )
) {

    console.log(
        `${name}:`,
        truncateForConsole(
            content,
            2_000,
        ),
    );
}


/**
 * ----------------------------------------
 * HEADINGS
 * ----------------------------------------
 */
printSection(
    `HEADINGS (${pageDetails.headings.length})`,
);


for (
    const heading
    of pageDetails.headings
) {

    console.log(
        `${heading.level.toUpperCase()}:`,
        heading.text,
    );
}


/**
 * ----------------------------------------
 * LINKS
 * ----------------------------------------
 *
 * Query parameters are intentionally removed
 * from console output.
 */
printSection(
    `LINKS (${pageDetails.links.length})`,
);


for (
    const [
        index,
        link,
    ]
    of pageDetails.links.entries()
) {

    console.log(
        `#${index + 1}`,
        link.text
        || '[no text]',
        '→',
        sanitizeUrl(
            link.href,
        ),
    );
}


/**
 * ----------------------------------------
 * IMAGES
 * ----------------------------------------
 */
printSection(
    `IMAGES (${pageDetails.images.length})`,
);


for (
    const [
        index,
        image,
    ]
    of pageDetails.images.entries()
) {

    console.log(
        `\n#${index + 1}`,
    );

    console.log(
        'ALT:',
        image.alt
        || '[none]',
    );

    console.log(
        'SRC:',
        image.src
            ? sanitizeUrl(
                image.src,
            )
            : '[none]',
    );
}


/**
 * ----------------------------------------
 * BUTTONS
 * ----------------------------------------
 */
printSection(
    `BUTTONS (${pageDetails.buttons.length})`,
);


for (
    const [
        index,
        button,
    ]
    of pageDetails.buttons.entries()
) {

    console.log(
        `#${index + 1}:`,
        button,
    );
}


/**
 * ----------------------------------------
 * FORMS + INPUTS
 * ----------------------------------------
 */
printSection(
    `FORMS (${pageDetails.forms.length})`,
);


for (
    const [
        index,
        form,
    ]
    of pageDetails.forms.entries()
) {

    console.log(
        `\nFORM #${index + 1}`,
    );

    console.log(
        'Method:',
        form.method,
    );

    console.log(
        'Action:',
        form.action
            ? sanitizeUrl(
                form.action,
            )
            : '[none]',
    );

    console.log(
        `Inputs (${form.inputs.length}):`,
    );


    for (
        const [
            inputIndex,
            input,
        ]
        of form.inputs.entries()
    ) {

        console.log(
            `  #${inputIndex + 1}`,
            {
                name:
                    input.name
                    || '[none]',

                type:
                    input.type
                    || '[unknown]',

                placeholder:
                    input.placeholder
                    || '[none]',
            },
        );
    }
}


/**
 * ----------------------------------------
 * SCRIPT SOURCES
 * ----------------------------------------
 *
 * Script bodies are not printed.
 */
printSection(
    `SCRIPT SOURCES (${pageDetails.scripts.length})`,
);


for (
    const [
        index,
        script,
    ]
    of pageDetails.scripts.entries()
) {

    console.log(
        `#${index + 1}:`,
        sanitizeUrl(
            script,
        ),
    );
}


/**
 * ----------------------------------------
 * JSON-LD
 * ----------------------------------------
 *
 * JSON-LD is page-provided structured data,
 * so we show both its top-level shape and a
 * bounded serialized preview.
 */
printSection(
    `JSON-LD BLOCKS (${pageDetails.jsonLd.length})`,
);


for (
    const [
        index,
        item,
    ]
    of pageDetails.jsonLd.entries()
) {

    console.log(
        `\n#${index + 1}`,
    );


    if (
        item !== null
        && typeof item === 'object'
    ) {

        console.log(
            'Top-level keys:',
            Object.keys(
                item,
            ).slice(
                0,
                50,
            ),
        );
    }


    let serialized:
        string;


    try {

        serialized =
            JSON.stringify(
                item,
                null,
                2,
            );

    } catch {

        serialized =
            '[unserializable JSON-LD]';
    }


    console.log(
        truncateForConsole(
            serialized,
            5_000,
        ),
    );
}


/**
 * ----------------------------------------
 * DATA-* ATTRIBUTES
 * ----------------------------------------
 *
 * The extractor already bounds this list to
 * 200 elements. Potentially sensitive values
 * are redacted by attribute name.
 */
printSection(
    `DATA ATTRIBUTES (${pageDetails.dataAttributes.length})`,
);


for (
    const [
        index,
        entry,
    ]
    of pageDetails.dataAttributes.entries()
) {

    const safeAttributes:
        Record<
            string,
            string
        > = {};


    for (
        const [
            name,
            value,
        ]
        of Object.entries(
            entry.attributes,
        )
    ) {

        safeAttributes[
            name
        ] =
            safeDataAttributeValue(
                name,
                value,
            );
    }


    console.log(
        `#${index + 1}`,
        entry.element,
        safeAttributes,
    );
}


/**
 * ----------------------------------------
 * RENDERED PAGE TEXT
 * ----------------------------------------
 *
 * This is text from the final DOM snapshot after
 * JavaScript had time to run. It excludes script,
 * style, noscript, template, and SVG text.
 *
 * Keep the console bounded. The exact rendered HTML
 * is still available in `rendered.html` while this
 * smoke test is running.
 */
printSection(
    'RENDERED PAGE TEXT',
);


console.log(
    truncateForConsole(
        pageDetails.text,
        50_000,
    ),
);


/**
 * ----------------------------------------
 * NETWORK SUMMARY
 * ----------------------------------------
 */
console.log(
    '\n========================================',
);

console.log(
    'NETWORK CAPTURE SUMMARY',
);

console.log(
    '========================================',
);


console.log(
    'Observed responses:',
    rendered.networkCapture
        .observedResponses,
);


console.log(
    'Eligible XHR/fetch:',
    rendered.networkCapture
        .eligibleResponses,
);


console.log(
    'Retained responses:',
    rendered.networkCapture
        .retainedResponses,
);


console.log(
    'Bodies captured:',
    rendered.networkCapture
        .capturedBodies,
);


console.log(
    'Body bytes retained:',
    rendered.networkCapture
        .capturedBodyBytes,
);


console.log(
    'Response limit reached:',
    rendered.networkCapture
        .responseLimitReached,
);


/**
 * ----------------------------------------
 * SIMPLE CLASSIFICATION
 * ----------------------------------------
 */
const jsonResponses =
    rendered.networkResponses
        .filter(
            (
                response,
            ) =>
                response.contentType
                    ?.toLowerCase()
                    .includes(
                        'json',
                    )
                ?? false,
        );


const successfulResponses =
    rendered.networkResponses
        .filter(
            (
                response,
            ) =>
                response.status >= 200
                && response.status < 300,
        );


const failedResponses =
    rendered.networkResponses
        .filter(
            (
                response,
            ) =>
                response.status >= 400,
        );


const bodiesOmitted =
    rendered.networkResponses
        .filter(
            (
                response,
            ) =>
                response.bodyOmittedReason
                !== undefined,
        );


console.log(
    '\nJSON responses:',
    jsonResponses.length,
);


console.log(
    'Successful API responses:',
    successfulResponses.length,
);


console.log(
    '4xx/5xx API responses:',
    failedResponses.length,
);


console.log(
    'Bodies omitted:',
    bodiesOmitted.length,
);


/**
 * ----------------------------------------
 * SAFE API EVIDENCE OUTPUT
 * ----------------------------------------
 *
 * No headers.
 * No bodies.
 * No query strings.
 */
console.log(
    '\n========================================',
);

console.log(
    'CAPTURED API EVIDENCE',
);

console.log(
    '========================================',
);


for (
    const [
        index,
        response,
    ]
    of rendered.networkResponses
        .entries()
) {

    console.log(
        `\n#${index + 1}`,
    );


    console.log(
        'Response ID:',
        response.id,
    );


    console.log(
        'Sequence:',
        response.sequence,
    );


    console.log(
        'Type:',
        response.resourceType,
    );


    console.log(
        'Method:',
        response.method,
    );


    console.log(
        'Status:',
        response.status,
    );


    console.log(
        'Content-Type:',
        response.contentType
        ?? 'unknown',
    );


    console.log(
        'URL:',
        sanitizeUrl(
            response.url,
        ),
    );


    if (
        response.bodyBytes
        !== undefined
    ) {

        console.log(
            'Body bytes:',
            response.bodyBytes,
        );
    }


    if (
        response.bodyOmittedReason
        !== undefined
    ) {

        console.log(
            'Body omitted:',
            response.bodyOmittedReason,
        );
    }


    const keys =
        getJsonTopLevelKeys(
            response,
        );


    if (
        keys.length > 0
    ) {

        console.log(
            'JSON top-level keys:',
            keys.join(
                ', ',
            ),
        );
    }
}


/**
 * ----------------------------------------
 * CONTENT-TYPE DISTRIBUTION
 * ----------------------------------------
 */
const contentTypes =
    new Map<
        string,
        number
    >();


for (
    const response
    of rendered.networkResponses
) {

    const contentType =
        response.contentType
        ?.split(
            ';',
            1,
        )[0]
        ?.trim()
        .toLowerCase()
        ?? 'unknown';


    contentTypes.set(
        contentType,
        (
            contentTypes.get(
                contentType,
            )
            ?? 0
        )
        + 1,
    );
}


console.log(
    '\n========================================',
);

console.log(
    'CONTENT TYPE DISTRIBUTION',
);

console.log(
    '========================================',
);


for (
    const [
        contentType,
        count,
    ]
    of contentTypes
) {

    console.log(
        `${contentType}: ${count}`,
    );
}


/**
 * ----------------------------------------
 * FINAL CHECK
 * ----------------------------------------
 */
console.log(
    '\n========================================',
);

console.log(
    'SMOKE RESULT',
);

console.log(
    '========================================',
);


if (
    rendered.networkCapture
        .eligibleResponses
    === 0
) {

    console.log(
        '⚠️ Browser rendered successfully, but no XHR/fetch responses were observed.',
    );

} else {

    console.log(
        '✅ Real browser XHR/fetch evidence captured.',
    );
}


if (
    rendered.networkCapture
        .retainedResponses
    > 0
) {

    console.log(
        '✅ Network evidence records retained.',
    );
}


if (
    jsonResponses.length > 0
) {

    console.log(
        '✅ Structured JSON network evidence discovered.',
    );

} else {

    console.log(
        'ℹ️ No JSON Content-Type responses were observed during this render window.',
    );
}


console.log(
    '\nPhase 13 public smoke completed.',
);