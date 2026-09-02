import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';

import {
    SiteStructureDiscoverer,
    type SiteStructureDiscoveryOptions,
} from './site-structure-discoverer.js';


function createRenderer(
    html:
        string,

    finalUrl:
        string = 'https://www.example.com/',
): BrowserRenderer {

    return {

        async render(): Promise<RenderedPage> {

            return {

                finalUrl,

                html,

                title:
                    'Synthetic Structure Test',

                networkResponses:
                    [],

                /**
                 * Structure discovery does not consume
                 * network-capture diagnostics.
                 *
                 * This test double intentionally supplies
                 * only the contract boundary required by
                 * RenderedPage.
                 */
                networkCapture:
                    {} as RenderedPage[
                        'networkCapture'
                    ],
            };
        },
    };
}


async function discover(
    html:
        string,

    options:
        SiteStructureDiscoveryOptions = {},

    finalUrl:
        string = 'https://www.example.com/',
) {

    const renderer =
        createRenderer(
            html,
            finalUrl,
        );


    const discoverer =
        new SiteStructureDiscoverer(
            renderer,
            options,
        );


    return discoverer.discover(
        finalUrl,
    );
}


describe(
    'SiteStructureDiscoverer',
    () => {

        it(
            'discovers links from semantic navigation',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>
                                <nav>
                                    <a href="/alpha">
                                        Alpha
                                    </a>
                                </nav>
                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.root.children[0],
                ).toMatchObject({

                    label:
                        'Alpha',

                    url:
                        'https://www.example.com/alpha',

                    scrapeable:
                        true,

                    depth:
                        1,

                    parentId:
                        result.root.id,
                });
            },
        );


        it(
            'preserves nested list hierarchy without assuming fixed depth',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <nav>

                                    <ul>

                                        <li>

                                            <a href="/alpha">
                                                Alpha
                                            </a>

                                            <ul>

                                                <li>

                                                    <a href="/alpha/beta">
                                                        Beta
                                                    </a>

                                                    <ul>

                                                        <li>
                                                            <a href="/alpha/beta/gamma">
                                                                Gamma
                                                            </a>
                                                        </li>

                                                    </ul>

                                                </li>

                                            </ul>

                                        </li>

                                    </ul>

                                </nav>

                            </body>
                        </html>
                    `);


                const alpha =
                    result.root.children[0];


                const beta =
                    alpha?.children[0];


                const gamma =
                    beta?.children[0];


                expect(
                    alpha?.label,
                ).toBe(
                    'Alpha',
                );


                expect(
                    alpha?.depth,
                ).toBe(
                    1,
                );


                expect(
                    beta?.label,
                ).toBe(
                    'Beta',
                );


                expect(
                    beta?.depth,
                ).toBe(
                    2,
                );


                expect(
                    beta?.parentId,
                ).toBe(
                    alpha?.id,
                );


                expect(
                    gamma?.label,
                ).toBe(
                    'Gamma',
                );


                expect(
                    gamma?.depth,
                ).toBe(
                    3,
                );


                expect(
                    gamma?.parentId,
                ).toBe(
                    beta?.id,
                );
            },
        );


        it(
            'uses header navigation when semantic navigation is absent',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <header>

                                    <a href="/alpha">
                                        Alpha
                                    </a>

                                    <a href="/beta">
                                        Beta
                                    </a>

                                </header>

                                <main>
                                    <p>
                                        Main content
                                    </p>
                                </main>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Alpha',
                    'Beta',
                ]);
            },
        );


        it(
            'discovers repeated linked cards from principal page content',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <main>

                                    <section>

                                        <article>
                                            <a href="/alpha">
                                                <h2>
                                                    Alpha
                                                </h2>
                                            </a>
                                        </article>

                                        <article>
                                            <a href="/beta">
                                                <h2>
                                                    Beta
                                                </h2>
                                            </a>
                                        </article>

                                        <article>
                                            <a href="/gamma">
                                                <h2>
                                                    Gamma
                                                </h2>
                                            </a>
                                        </article>

                                    </section>

                                </main>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Alpha',
                    'Beta',
                    'Gamma',
                ]);


                expect(
                    result.root.children.every(
                        node =>
                            node.evidence.some(
                                evidence =>
                                    evidence.type
                                    === 'REPEATED_NAVIGATION_GROUP',
                            ),
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'discovers a heading-associated main-content link without card repetition',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <main>

                                    <h2>
                                        <a href="/alpha">
                                            Alpha
                                        </a>
                                    </h2>

                                </main>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.root.children[0]
                        ?.label,
                ).toBe(
                    'Alpha',
                );


                expect(
                    result.root.children[0]
                        ?.evidence.some(
                            evidence =>
                                evidence.type
                                === 'HEADING_LINK_GROUP',
                        ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'accepts another hostname on the same registrable site',
            async () => {

                const result =
                    await discover(
                        `
                            <html>
                                <body>

                                    <nav>
                                        <a href="https://api.example.com/alpha">
                                            Alpha
                                        </a>
                                    </nav>

                                </body>
                            </html>
                        `,
                        {},
                        'https://www.example.com/',
                    );


                expect(
                    result.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.root.children[0]
                        ?.url,
                ).toBe(
                    'https://api.example.com/alpha',
                );
            },
        );


        it(
            'rejects confirmed third-party navigation targets',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <nav>
                                    <a href="https://unrelated-example.net/alpha">
                                        External Alpha
                                    </a>
                                </nav>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toEqual(
                    [],
                );


                expect(
                    result.nodeCount,
                ).toBe(
                    1,
                );
            },
        );


        it(
            'keeps separate tenants on a private suffix isolated',
            async () => {

                const result =
                    await discover(
                        `
                            <html>
                                <body>

                                    <nav>

                                        <a href="https://tenant-b.github.io/alpha">
                                            Other Tenant
                                        </a>

                                    </nav>

                                </body>
                            </html>
                        `,
                        {},
                        'https://tenant-a.github.io/',
                    );


                expect(
                    result.root.children,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'suppresses duplicate normalized URLs',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <nav>

                                    <a href="/alpha">
                                        Alpha First
                                    </a>

                                    <a href="/alpha">
                                        Alpha Duplicate
                                    </a>

                                </nav>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.root.children[0]
                        ?.label,
                ).toBe(
                    'Alpha First',
                );
            },
        );


        it(
            'does not create separate scrape targets for URL fragments',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <nav>

                                    <a href="/alpha#section-one">
                                        Alpha One
                                    </a>

                                    <a href="/alpha#section-two">
                                        Alpha Two
                                    </a>

                                </nav>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.root.children[0]
                        ?.url,
                ).toBe(
                    'https://www.example.com/alpha',
                );
            },
        );


        it(
            'falls through from empty semantic navigation to main-content discovery',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <nav>
                                </nav>

                                <main>

                                    <h2>
                                        <a href="/alpha">
                                            Alpha
                                        </a>
                                    </h2>

                                </main>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.root.children[0]
                        ?.label,
                ).toBe(
                    'Alpha',
                );
            },
        );


        it(
            'does not promote an ordinary weak inline main-content link into website structure',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <main>

                                    <p>
                                        Read
                                        <a href="/alpha">
                                            this reference
                                        </a>
                                        for additional information.
                                    </p>

                                </main>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children,
                ).toEqual(
                    [],
                );


                expect(
                    result.nodeCount,
                ).toBe(
                    1,
                );
            },
        );


        it(
            'preserves arbitrary website labels without business-domain assumptions',
            async () => {

                const result =
                    await discover(`
                        <html>
                            <body>

                                <main>

                                    <h2>
                                        <a href="/quantum-flux">
                                            Quantum Flux Archive
                                        </a>
                                    </h2>

                                </main>

                            </body>
                        </html>
                    `);


                expect(
                    result.root.children[0]
                        ?.label,
                ).toBe(
                    'Quantum Flux Archive',
                );


                expect(
                    result.root.children[0]
                        ?.url,
                ).toBe(
                    'https://www.example.com/quantum-flux',
                );
            },
        );


        it(
            'enforces the configured global structure-node limit',
            async () => {

                const result =
                    await discover(
                        `
                            <html>
                                <body>

                                    <nav>

                                        <a href="/one">
                                            One
                                        </a>

                                        <a href="/two">
                                            Two
                                        </a>

                                        <a href="/three">
                                            Three
                                        </a>

                                        <a href="/four">
                                            Four
                                        </a>

                                        <a href="/five">
                                            Five
                                        </a>

                                    </nav>

                                </body>
                            </html>
                        `,
                        {
                            maxNodes:
                                3,
                        },
                    );


                /**
                 * maxNodes includes the root.
                 *
                 * Therefore:
                 *
                 * Root + 2 discovered children = 3.
                 */
                expect(
                    result.nodeCount,
                ).toBe(
                    3,
                );


                expect(
                    result.scrapeableCount,
                ).toBe(
                    3,
                );


                expect(
                    result.root.children,
                ).toHaveLength(
                    2,
                );
            },
        );
    },
);