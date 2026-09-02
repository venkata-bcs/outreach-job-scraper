import {
    chromium,
} from 'playwright';

import {
    ContinuationDiscoveryService,
} from '../src/continuation-discovery/continuation-discovery-service.js';


async function main() {

    const url =
        process.argv[2];


    if (
        typeof url !== 'string'
        || url.trim().length === 0
    ) {

        throw new Error(
            'Provide a URL as the first argument.',
        );
    }


    const browser =
        await chromium.launch({
            headless:
                true,
        });


    try {

        const page =
            await browser.newPage();


        await page.goto(
            url,
            {
                waitUntil:
                    'domcontentloaded',

                timeout:
                    60_000,
            },
        );


        await page.waitForTimeout(
            3_000,
        );


        const html =
            await page.content();


        const service =
            new ContinuationDiscoveryService();


        const result =
            await service.discover({
                html,

                currentUrl:
                    page.url(),
            });


        console.log(
            '\n==============================',
        );

        console.log(
            'CONTINUATION DISCOVERY RESULT',
        );

        console.log(
            '==============================\n',
        );


        console.log(
            `Current URL: ${page.url()}`,
        );

        console.log(
            `Candidates: ${result.candidates.length}`,
        );


        console.log(
            '\n--- CONTINUATION CANDIDATES ---\n',
        );


        console.table(
            result.candidates.map(
                (
                    candidate,
                    index,
                ) => {

                    let destination =
                        '';


                    let elementPath =
                        '';


                    if (
                        candidate.action.kind
                        === 'NAVIGATE'
                    ) {

                        destination =
                            candidate.action
                                .resolvedHref
                            ?? candidate.action
                                .href;

                        elementPath =
                            candidate.action
                                .elementPath;

                    } else if (
                        candidate.action.kind
                        === 'ACTIVATE'
                    ) {

                        elementPath =
                            candidate.action
                                .elementPath;

                    } else {

                        elementPath =
                            candidate.action
                                .containerPath
                            ?? ':document';
                    }


                    return {
                        rank:
                            index + 1,

                        candidateId:
                            candidate.candidateId,

                        kind:
                            candidate.action.kind,

                        confidence:
                            candidate.confidence,

                        destination,

                        evidenceCount:
                            candidate.evidence.length,

                        evidence:
                            candidate.evidence
                                .map(
                                    item =>
                                        `${item.type}:${item.signal}`,
                                )
                                .join(
                                    ' | ',
                                ),

                        elementPath,
                    };
                },
            ),
        );


        console.log(
            '\n--- EVIDENCE DETAILS ---\n',
        );


        result.candidates.forEach(
            (
                candidate,
                index,
            ) => {

                console.log(
                    `Candidate ${index + 1}: ${candidate.candidateId}`,
                );


                console.table(
                    candidate.evidence.map(
                        evidence => ({
                            type:
                                evidence.type,

                            signal:
                                evidence.signal,

                            confidence:
                                evidence.confidence,
                        }),
                    ),
                );


                console.log(
                    '',
                );
            },
        );


    } finally {

        await browser.close();
    }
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