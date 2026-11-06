import {
    chromium,
    type Response,
} from 'playwright';

import {
    PageStateClassifier,
} from '../src/page-state/page-state-classifier.js';


const inputUrl =
    process.argv[2]
        ?.trim();


if (
    inputUrl === undefined
    || inputUrl.length === 0
) {

    console.error(
        'Usage: npx tsx tools/diagnose-access-page.ts "https://example.com/"',
    );


    process.exit(
        1,
    );
}


let parsed:
    URL;


try {

    parsed =
        new URL(
            inputUrl,
        );

} catch {

    console.error(
        'Please provide a valid absolute HTTP(S) URL.',
    );


    process.exit(
        1,
    );
}


if (
    parsed.protocol !== 'http:'
    && parsed.protocol !== 'https:'
) {

    console.error(
        'Only HTTP(S) URLs are supported.',
    );


    process.exit(
        1,
    );
}


const classifier =
    new PageStateClassifier();


const browser =
    await chromium.launch({
        headless:
            false,
    });


try {

    const context =
        await browser.newContext();


    const page =
        await context.newPage();


    let documentStatusCode =
        0;


    page.on(
        'response',
        (
            response:
                Response,
        ) => {

            if (
                response.request()
                    .resourceType()
                    === 'document'
                && response.frame()
                    === page.mainFrame()
            ) {

                documentStatusCode =
                    response.status();
            }
        },
    );


    const startedAt =
        Date.now();


    let navigationError:
        string
        | undefined;


    try {

        await page.goto(
            parsed.toString(),
            {
                timeout:
                    30_000,

                waitUntil:
                    'domcontentloaded',
            },
        );

    } catch (
        error
    ) {

        navigationError =
            error instanceof Error
                ? error.message
                : String(
                    error,
                );
    }


    await page.waitForTimeout(
        250,
    );


    const html =
        await page.content();

    const finalUrl =
        page.url();

    const title =
        await page.title();


    const classification =
        await classifier.classify(
            html,
            finalUrl,
            documentStatusCode
            || 200,
        );


    const result = {
        requestedUrl:
            parsed.toString(),

        finalUrl,

        documentStatusCode,

        title,

        navigationDurationMs:
            Date.now()
            - startedAt,

        navigationError:
            navigationError
            ?? null,

        pageState:
            classification.state,

        confidence:
            classification.confidence,

        safeActionCount:
            classification.safeActions.length,

        metrics:
            classification.metrics,

        htmlBytes:
            Buffer.byteLength(
                html,
                'utf8',
            ),
    };


    console.log(
        '\n=== Agentic Loop Access Diagnostic ===\n',
    );


    console.log(
        JSON.stringify(
            result,
            null,
            2,
        ),
    );


    console.log(
        '\nNo page body, cookies, tokens, or form values were printed.',
    );

} finally {

    await browser.close();
}
