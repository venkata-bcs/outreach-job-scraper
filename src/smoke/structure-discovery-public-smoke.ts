import {
    PlaywrightRenderer,
} from '../browser/playwright-renderer.js';

import {
    SiteStructureDiscoverer,
} from '../structure-discovery/site-structure-discoverer.js';


const url =
    process.argv[
        2
    ];


if (
    url === undefined
) {

    console.error(
        'Usage:',
    );

    console.error(
        'npx tsx src/smoke/structure-discovery-public-smoke.ts https://example.com',
    );


    process.exitCode =
        1;

} else {

    const renderer =
        new PlaywrightRenderer();


    const discoverer =
        new SiteStructureDiscoverer(
            renderer,
            {
                maxNodes:
                    100,

                minConfidence:
                    0.45,
            },
        );


    const result =
        await discoverer.discover(
            url,
        );


    console.log(
        JSON.stringify(
            result,
            null,
            2,
        ),
    );
}