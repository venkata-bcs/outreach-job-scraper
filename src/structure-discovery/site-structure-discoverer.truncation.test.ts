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

import type {
    StructureTree,
} from '../core/contracts/structure/structure-tree.js';


type PageFixture = {

    html:
        string;

    finalUrl?:
        string;

    error?:
        Error;
};


function createMultiPageRenderer(
    pages:
        Readonly<Record<string, PageFixture>>,

    renderCalls:
        string[],
): BrowserRenderer {

    return {

        async render(
            url:
                string,
        ): Promise<RenderedPage> {

            renderCalls.push(
                url,
            );


            const fixture =
                pages[
                    url
                ];


            if (
                fixture === undefined
            ) {

                throw new Error(
                    `No synthetic page fixture exists for ${url}.`,
                );
            }


            if (
                fixture.error !== undefined
            ) {

                throw fixture.error;
            }


            return {

                finalUrl:
                    fixture.finalUrl
                    ?? url,

                html:
                    fixture.html,

                title:
                    'Truncation Test',

                networkResponses:
                    [],

                networkCapture:
                    {} as RenderedPage[
                        'networkCapture'
                    ],
            };
        },
    };
}


async function discoverPages(
    pages:
        Readonly<Record<string, PageFixture>>,

    startUrl:
        string,

    options:
        SiteStructureDiscoveryOptions = {},
) {

    const renderCalls:
        string[] = [];


    const renderer =
        createMultiPageRenderer(
            pages,
            renderCalls,
        );


    const discoverer =
        new SiteStructureDiscoverer(
            renderer,
            options,
        );


    const tree =
        await discoverer.discover(
            startUrl,
        );


    return {

        tree,

        renderCalls,
    };
}


describe(
    'SiteStructureDiscoverer truncation / completeness diagnostics',
    () => {

        it(
            'complete discovery when no limits reached',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/page1">
                                            Page 1
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxNodes:
                                100,
                            maxPages:
                                50,
                            maxDepth:
                                4,
                        },
                    );


                expect(
                    tree.completeness.status,
                ).toBe(
                    'COMPLETE',
                );
            },
        );


        it(
            'truncated by maxDepth limit',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/page1">
                                            Page 1
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1': {

                                html: `
                                    <nav>
                                        <a href="/page1/page2">
                                            Page 2
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1/page2': {

                                html: `
                                    <nav>
                                        <a href="/page1/page2/page3">
                                            Page 3
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1/page2/page3': {

                                html: `
                                    <nav>
                                        <a href="/page1/page2/page3/page4">
                                            Page 4
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                2,
                            maxPages:
                                50,
                            maxNodes:
                                100,
                        },
                    );


                expect(
                    tree.completeness.status,
                ).toBe(
                    'TRUNCATED',
                );


                expect(
                    tree.completeness.status === 'TRUNCATED'
                        ? tree.completeness.reasons
                        : [],
                ).toContainEqual(
                    expect.objectContaining({
                        type:
                            'DEPTH_LIMIT_REACHED',
                        limit:
                            2,
                    }),
                );
            },
        );


        it(
            'truncated by maxNodes limit',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/page1">
                                            Page 1
                                        </a>

                                        <a href="/page2">
                                            Page 2
                                        </a>

                                        <a href="/page3">
                                            Page 3
                                        </a>

                                        <a href="/page4">
                                            Page 4
                                        </a>

                                        <a href="/page5">
                                            Page 5
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxNodes:
                                3,
                            maxPages:
                                50,
                            maxDepth:
                                4,
                        },
                    );


                expect(
                    tree.completeness.status,
                ).toBe(
                    'TRUNCATED',
                );


                expect(
                    tree.completeness.status === 'TRUNCATED'
                        ? tree.completeness.reasons
                        : [],
                ).toContainEqual(
                    expect.objectContaining({
                        type:
                            'NODE_LIMIT_REACHED',
                        limit:
                            3,
                    }),
                );
            },
        );


        it(
            'truncated by maxPages limit',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/page1">
                                            Page 1
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1': {

                                html: `
                                    <nav>
                                        <a href="/page2">
                                            Page 2
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page2': {

                                html: `
                                    <nav>
                                        <a href="/page3">
                                            Page 3
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page3': {

                                html: `
                                    <nav>
                                        <a href="/page4">
                                            Page 4
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxPages:
                                2,
                            maxNodes:
                                100,
                            maxDepth:
                                4,
                        },
                    );


                expect(
                    tree.completeness.status,
                ).toBe(
                    'TRUNCATED',
                );


                expect(
                    tree.completeness.status === 'TRUNCATED'
                        ? tree.completeness.reasons
                        : [],
                ).toContainEqual(
                    expect.objectContaining({
                        type:
                            'PAGE_RENDER_LIMIT_REACHED',
                        limit:
                            2,
                    }),
                );
            },
        );


        it(
            'truncated by URL-family limiting',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/search?q=alpha">
                                            Alpha
                                        </a>

                                        <a href="/search?q=beta">
                                            Beta
                                        </a>

                                        <a href="/search?q=gamma">
                                            Gamma
                                        </a>

                                        <a href="/search?q=delta">
                                            Delta
                                        </a>

                                        <a href="/search?q=epsilon">
                                            Epsilon
                                        </a>

                                        <a href="/search?q=zeta">
                                            Zeta
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxUrlFamilyMembersPerParent:
                                3,
                            maxNodes:
                                100,
                            maxPages:
                                50,
                            maxDepth:
                                4,
                        },
                    );


                expect(
                    tree.completeness.status,
                ).toBe(
                    'TRUNCATED',
                );


                expect(
                    tree.completeness.status === 'TRUNCATED'
                        ? tree.completeness.reasons
                        : [],
                ).toContainEqual(
                    expect.objectContaining({
                        type:
                            'URL_FAMILY_LIMIT_REACHED',
                        limit:
                            3,
                    }),
                );


                const urlFamilyReason =
                    tree.completeness.status === 'TRUNCATED'
                        ? tree.completeness.reasons.find(
                            reason =>
                                reason.type === 'URL_FAMILY_LIMIT_REACHED',
                        )
                        : undefined;


                expect(
                    urlFamilyReason,
                ).toBeDefined();


                if (
                    urlFamilyReason?.type
                    === 'URL_FAMILY_LIMIT_REACHED'
                ) {

                    expect(
                        urlFamilyReason.suppressedCount,
                    ).toBeGreaterThan(
                        0,
                    );
                }
            },
        );


        it(
            'multiple truncation reasons can co-exist',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/page1">
                                            Page 1
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1': {

                                html: `
                                    <nav>
                                        <a href="/page1/page2">
                                            Page 2
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1/page2': {

                                html: `
                                    <nav>
                                        <a href="/page1/page2/page3">
                                            Page 3
                                        </a>

                                        <a href="/page1/page2/page4">
                                            Page 4
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/page1/page2/page3': {

                                html:
                                    '<main>Page 3</main>',
                            },

                            'https://www.example.test/page1/page2/page4': {

                                html:
                                    '<main>Page 4</main>',
                            },
                        },
                        startUrl,
                        {
                            /**
                             * Root render = 1.
                             * Page 1 render = 2.
                             * Page 2 render = 3, which reaches maxPages.
                             *
                             * Page 2 also discovers depth-3 descendants while
                             * maxDepth is 2, so depth truncation is real.
                             *
                             * With maxNodes 4:
                             * root + page1 + page2 + first depth-3 child = 4.
                             * The second depth-3 child then hits the node bound.
                             */
                            maxPages:
                                3,

                            maxDepth:
                                2,

                            maxNodes:
                                4,
                        },
                    );


                expect(
                    tree.completeness.status,
                ).toBe(
                    'TRUNCATED',
                );


                const reasons =
                    tree.completeness.status === 'TRUNCATED'
                        ? tree.completeness.reasons
                        : [];


                const reasonTypes =
                    reasons.map(
                        reason =>
                            reason.type,
                    );


                expect(
                    reasonTypes,
                ).toContain(
                    'DEPTH_LIMIT_REACHED',
                );


                expect(
                    reasonTypes,
                ).toContain(
                    'PAGE_RENDER_LIMIT_REACHED',
                );


                expect(
                    reasonTypes,
                ).toContain(
                    'NODE_LIMIT_REACHED',
                );


                expect(
                    reasons,
                ).toHaveLength(
                    new Set(
                        reasonTypes,
                    ).size,
                );
            },
        );


        it(
            'StructureTree contains completeness property',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/page1">
                                            Page 1
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                    );


                expect(
                    tree,
                ).toHaveProperty(
                    'completeness',
                );


                expect(
                    tree.completeness,
                ).toHaveProperty(
                    'status',
                );


                expect(
                    [
                        'COMPLETE',
                        'TRUNCATED',
                    ],
                ).toContain(
                    tree.completeness.status,
                );
            },
        );


        it(
            'no regression to existing structure discovery behavior',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/alpha">
                                            Alpha
                                        </a>

                                        <a href="/beta">
                                            Beta
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                    );


                expect(
                    tree.root.children,
                ).toHaveLength(
                    2,
                );


                expect(
                    tree.root.children[0]?.label,
                ).toBe(
                    'Alpha',
                );


                expect(
                    tree.root.children[1]?.label,
                ).toBe(
                    'Beta',
                );


                expect(
                    tree.nodeCount,
                ).toBe(
                    3,
                );


                expect(
                    tree.scrapeableCount,
                ).toBe(
                    3,
                );
            },
        );
    },
);