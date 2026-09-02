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
} from './site-structure-discoverer.js';


type PageFixture = {
    html:
        string;

    finalUrl?:
        string;
};


function createRenderer(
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
                    `Missing fixture for ${url}.`,
                );
            }


            return {

                finalUrl:
                    fixture.finalUrl
                    ?? url,

                html:
                    fixture.html,

                title:
                    'Parent Inference Test',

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


async function discover(
    pages:
        Readonly<Record<string, PageFixture>>,

    startUrl:
        string,
) {

    const renderCalls:
        string[] = [];


    const renderer =
        createRenderer(
            pages,
            renderCalls,
        );


    const discoverer =
        new SiteStructureDiscoverer(
            renderer,
            {
                maxDepth:
                    4,

                maxPages:
                    20,

                maxNodes:
                    100,
            },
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
    'SiteStructureDiscoverer recursive parent inference',
    () => {

        it(
            'rejects unrelated semantic-navigation links as recursive children',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/alpha/">
                                                Alpha
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/alpha/': {
                                html: `
                                    <nav>
                                        <a href="/unrelated/">
                                            Unrelated
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                    );


                const alpha =
                    tree.root.children[0];


                expect(
                    alpha?.label,
                ).toBe(
                    'Alpha',
                );


                expect(
                    alpha?.children,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'accepts strong main-content heading relationship',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/alpha/">
                                                Alpha
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/alpha/': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/beta/">
                                                Beta
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/beta/': {
                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                    );


                const alpha =
                    tree.root.children[0];


                expect(
                    alpha?.children[0]
                        ?.label,
                ).toBe(
                    'Beta',
                );
            },
        );


        it(
            'accepts URL-local recursive navigation relationship',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/section/">
                                            Section
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/section/': {
                                html: `
                                    <nav>
                                        <a href="/section/details/">
                                            Details
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/section/details/': {
                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                    );


                const section =
                    tree.root.children[0];


                expect(
                    section?.children[0]
                        ?.label,
                ).toBe(
                    'Details',
                );
            },
        );


        it(
            'does not treat same-path query variations as hierarchy',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/search">
                                            Search
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/search': {
                                html: `
                                    <nav>
                                        <a href="/search?q=alpha">
                                            Alpha Query
                                        </a>

                                        <a href="/search?q=beta">
                                            Beta Query
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                    );


                const search =
                    tree.root.children[0];


                expect(
                    search?.children,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'rejects cross-host navigation-only parenting',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/alpha/">
                                                Alpha
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/alpha/': {
                                html: `
                                    <nav>
                                        <a href="https://help.example.com/topic/">
                                            Help Topic
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                    );


                const alpha =
                    tree.root.children[0];


                expect(
                    alpha?.children,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'allows strong main-content relationship across same-site subdomains',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/alpha/">
                                                Alpha
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/alpha/': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://help.example.com/topic/">
                                                Help Topic
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://help.example.com/topic/': {
                                html:
                                    '<main></main>',
                            },
                        },
                        startUrl,
                    );


                const alpha =
                    tree.root.children[0];


                expect(
                    alpha?.children[0]
                        ?.label,
                ).toBe(
                    'Help Topic',
                );
            },
        );


        it(
            'does not let rejected recursive candidates reserve their URL globally',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const {
                    tree,
                } =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/alpha/">
                                            Alpha
                                        </a>

                                        <a href="/beta/">
                                            Beta
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/alpha/': {
                                html: `
                                    <nav>
                                        <a href="/shared/">
                                            Shared Weak
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/beta/': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/shared/">
                                                Shared Strong
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/shared/': {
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
                    alpha?.children,
                ).toEqual(
                    [],
                );


                expect(
                    beta?.children[0]
                        ?.label,
                ).toBe(
                    'Shared Strong',
                );
            },
        );
    },
);