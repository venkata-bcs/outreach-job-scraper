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
                    'Recursive Structure Test',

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


function findChild(
    node:
        {
            children:
                readonly {
                    label:
                        string;

                    children:
                        readonly unknown[];
                }[];
        },

    label:
        string,
) {

    return node.children.find(
        child =>
            child.label === label,
    );
}


describe(
    'SiteStructureDiscoverer recursive discovery',
    () => {

        it(
            'discovers child and grandchild pages recursively',
            async () => {

                const startUrl =
                    'https://www.example.com/';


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
                                    </nav>
                                `,
                            },

                            'https://www.example.com/alpha': {

    html: `
        <main>
            <h2>
                <a href="/beta">
                    Beta
                </a>
            </h2>
        </main>
    `,
},

                            'https://www.example.com/beta': {

    html: `
        <main>
            <h2>
                <a href="/gamma">
                    Gamma
                </a>
            </h2>
        </main>
    `,
},

                            'https://www.example.com/gamma': {

                                html: `
                                    <main>
                                        <p>
                                            Leaf page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const alpha =
                    tree.root.children[0];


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
            'renders recursively discovered pages in breadth-first order',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    renderCalls,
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

                            'https://www.example.com/alpha': {

    html: `
        <main>
            <h2>
                <a href="/alpha-one">
                    Alpha One
                </a>
            </h2>
        </main>
    `,
},

                            'https://www.example.com/beta': {

    html: `
        <main>
            <h2>
                <a href="/beta-one">
                    Beta One
                </a>
            </h2>
        </main>
    `,
},
                            'https://www.example.com/alpha-one': {

                                html:
                                    '<main></main>',
                            },

                            'https://www.example.com/beta-one': {

                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                    );


                expect(
                    renderCalls,
                ).toEqual([
                    'https://www.example.com/',
                    'https://www.example.com/alpha',
                    'https://www.example.com/beta',
                    'https://www.example.com/alpha-one',
                    'https://www.example.com/beta-one',
                ]);
            },
        );


        it(
            'does not render child pages when maxDepth is zero',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/alpha">
                                            Alpha
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,
                        },
                    );


                expect(
                    tree.root.children[0]
                        ?.label,
                ).toBe(
                    'Alpha',
                );


                expect(
                    renderCalls,
                ).toEqual([
                    startUrl,
                ]);
            },
        );


        it(
            'enforces maxPages including the root render',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    renderCalls,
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

                            'https://www.example.com/alpha': {

                                html:
                                    '<main></main>',
                            },

                            'https://www.example.com/beta': {

                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                        {
                            maxPages:
                                2,
                        },
                    );


                expect(
                    renderCalls,
                ).toEqual([
                    startUrl,
                    'https://www.example.com/alpha',
                ]);
            },
        );


        it(
            'continues sibling discovery when one child page fails to render',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                    renderCalls,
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

                            'https://www.example.com/alpha': {

                                html:
                                    '',

                                error:
                                    new Error(
                                        'Synthetic render failure.',
                                    ),
                            },

                            'https://www.example.com/beta': {

    html: `
        <main>
            <h2>
                <a href="/beta-one">
                    Beta One
                </a>
            </h2>
        </main>
    `,
},

                            'https://www.example.com/beta-one': {

                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                    );


                const alpha =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Alpha',
                    );


                const beta =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Beta',
                    );


                expect(
                    alpha,
                ).toBeDefined();


                expect(
                    beta?.children[0]
                        ?.label,
                ).toBe(
                    'Beta One',
                );


                expect(
                    renderCalls,
                ).toEqual([
                    startUrl,
                    'https://www.example.com/alpha',
                    'https://www.example.com/beta',
                    'https://www.example.com/beta-one',
                ]);
            },
        );


        it(
            'prevents recursive cycles between previously discovered URLs',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/alpha">
                                            Alpha
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/alpha': {

    html: `
        <nav>
            <a href="/">
                Home Again
            </a>
        </nav>

        <main>
            <h2>
                <a href="/beta">
                    Beta
                </a>
            </h2>
        </main>
    `,
},

'https://www.example.com/beta': {

                                html: `
                                    <nav>
                                        <a href="/alpha">
                                            Alpha Again
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                    );
                


                const alpha =
                    tree.root.children[0];


                const beta =
                    alpha?.children[0];


                expect(
                    alpha?.label,
                ).toBe(
                    'Alpha',
                );


                expect(
                    beta?.label,
                ).toBe(
                    'Beta',
                );


                expect(
                    beta?.children,
                ).toEqual(
                    [],
                );


                expect(
                    renderCalls,
                ).toEqual([
                    startUrl,
                    'https://www.example.com/alpha',
                    'https://www.example.com/beta',
                ]);
            },
        );


        it(
            'accepts a recursive same-host redirect and discovers from its final page',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/alpha">
                                            Alpha
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/alpha': {

    finalUrl:
        'https://www.example.com/alpha-final',

    html: `
        <main>
            <h2>
                <a href="/child">
                    Child
                </a>
            </h2>
        </main>
    `,
},
                        },
                        startUrl,
                        {
                            maxDepth:
                                1,
                        },
                    );


                const alpha =
                    tree.root.children[0];


                const child =
                    alpha?.children[0];


                expect(
                    child?.label,
                ).toBe(
                    'Child',
                );


                expect(
                    child?.url,
                ).toBe(
                    'https://www.example.com/child',
                );


                expect(
                    renderCalls,
                ).toEqual([
                    startUrl,
                    'https://www.example.com/alpha',
                ]);
            },
        );


        it(
            'does not continue recursive discovery after an external redirect',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/alpha">
                                            Alpha
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/alpha': {

                                finalUrl:
                                    'https://external-example.net/landing',

                                html: `
                                    <nav>
                                        <a href="https://external-example.net/child">
                                            External Child
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                1,
                        },
                    );


                const alpha =
                    tree.root.children[0];


                expect(
                    alpha?.children,
                ).toEqual(
                    [],
                );


                expect(
                    renderCalls,
                ).toEqual([
                    startUrl,
                    'https://www.example.com/alpha',
                ]);
            },
        );


        it(
            'does not attach already discovered global navigation siblings beneath a child page',
            async () => {

                const startUrl =
                    'https://www.example.com/';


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

                            'https://www.example.com/alpha': {

                                html: `
                                    <nav>
                                        <a href="/beta">
                                            Beta
                                        </a>
                                    </nav>

                                    <main>
                                        <h2>
                                            <a href="/alpha-one">
                                                Alpha One
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/beta': {

                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                        {
                            maxPages:
                                2,
                        },
                    );


                const alpha =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Alpha',
                    );


                expect(
                    alpha?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Alpha One',
                ]);
            },
        );


        it(
            'suppresses the final URL of a same-site redirect from becoming a duplicate descendant',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="/alias">
                                            Alias
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/alias': {

                                finalUrl:
                                    'https://www.example.com/canonical',

                                html: `
    <nav>

        <a href="/canonical">
            Canonical Self
        </a>

    </nav>

    <main>

        <h2>
            <a href="/child">
                Child
            </a>
        </h2>

    </main>
`,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                1,
                        },
                    );


                const alias =
                    tree.root.children[0];


                expect(
                    alias?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Child',
                ]);
            },
        );
    },
);