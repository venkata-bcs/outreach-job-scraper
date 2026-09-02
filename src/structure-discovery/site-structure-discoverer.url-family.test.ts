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
): BrowserRenderer {

    return {

        async render(
            url:
                string,
        ): Promise<RenderedPage> {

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
                    'URL Family Test',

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

    options:
        ConstructorParameters<
            typeof SiteStructureDiscoverer
        >[1] = {},
) {

    const renderer =
        createRenderer(
            pages,
        );


    const discoverer =
        new SiteStructureDiscoverer(
            renderer,
            options,
        );


    return discoverer.discover(
        startUrl,
    );
}


describe(
    'SiteStructureDiscoverer URL-family limiting',
    () => {

        it(
            'groups same path and same query keys into one structural family',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/find?q=one">
                                            One
                                        </a>

                                        <a href="/find?q=two">
                                            Two
                                        </a>

                                        <a href="/find?q=three">
                                            Three
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxUrlFamilyMembersPerParent:
                                2,
                        },
                    );


                expect(
                    tree.root.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'One',
                    'Two',
                ]);
            },
        );


        it(
            'ignores query values when determining family identity',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/browse?a=1&b=2">
                                            First
                                        </a>

                                        <a href="/browse?b=9&a=8">
                                            Second
                                        </a>

                                        <a href="/browse?a=5&b=6">
                                            Third
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxUrlFamilyMembersPerParent:
                                2,
                        },
                    );


                expect(
                    tree.root.children.length,
                ).toBe(
                    2,
                );
            },
        );


        it(
            'keeps different query-key shapes in separate families',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/find?q=one">
                                            Query One
                                        </a>

                                        <a href="/find?q=two">
                                            Query Two
                                        </a>

                                        <a href="/find?tag=one">
                                            Tag One
                                        </a>

                                        <a href="/find?tag=two">
                                            Tag Two
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxUrlFamilyMembersPerParent:
                                1,
                        },
                    );


                expect(
                    tree.root.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Query One',
                    'Tag One',
                ]);
            },
        );


        it(
            'keeps different paths in separate families',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/alpha?q=1">
                                            Alpha One
                                        </a>

                                        <a href="/alpha?q=2">
                                            Alpha Two
                                        </a>

                                        <a href="/beta?q=1">
                                            Beta One
                                        </a>

                                        <a href="/beta?q=2">
                                            Beta Two
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxUrlFamilyMembersPerParent:
                                1,
                        },
                    );


                expect(
                    tree.root.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Alpha One',
                    'Beta One',
                ]);
            },
        );


        it(
            'maintains family limits independently for different parents',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/parent-a">
                                            Parent A
                                        </a>

                                        <a href="/parent-b">
                                            Parent B
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/parent-a': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/shared?q=1">
                                                A One
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/shared?q=2">
                                                A Two
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/shared?q=3">
                                                A Three
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/parent-b': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/shared?q=4">
                                                B Four
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/shared?q=5">
                                                B Five
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/shared?q=6">
                                                B Six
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

                            maxPages:
                                10,

                            maxUrlFamilyMembersPerParent:
                                2,
                        },
                    );


                const parentA =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Parent A',
                    );


                const parentB =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Parent B',
                    );


                expect(
                    parentA?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'A One',
                    'A Two',
                ]);


                expect(
                    parentB?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'B Four',
                    'B Five',
                ]);
            },
        );


        it(
            'does not apply URL-family limiting to URLs without query parameters',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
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
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxUrlFamilyMembersPerParent:
                                1,
                        },
                    );


                expect(
                    tree.root.children.length,
                ).toBe(
                    4,
                );
            },
        );


        it(
            'does not globally reserve a URL rejected only by a parent family limit',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/parent-a">
                                            Parent A
                                        </a>

                                        <a href="/parent-b">
                                            Parent B
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/parent-a': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/shared?q=1">
                                                A One
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/shared?q=2">
                                                A Two Rejected
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://www.example.com/parent-b': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/shared?q=2">
                                                B Two Accepted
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

                            maxPages:
                                10,

                            maxUrlFamilyMembersPerParent:
                                1,
                        },
                    );


                const parentA =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Parent A',
                    );


                const parentB =
                    tree.root.children.find(
                        node =>
                            node.label
                            === 'Parent B',
                    );


                expect(
                    parentA?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'A One',
                ]);


                expect(
                    parentB?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'B Two Accepted',
                ]);
            },
        );


        it(
            'limits URL families during recursive transactional discovery',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/section">
                                            Section
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.com/section': {
                                html: `
                                    <main>
                                        <h2>
                                            <a href="/entry?q=1">
                                                Entry One
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/entry?q=2">
                                                Entry Two
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/entry?q=3">
                                                Entry Three
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="/entry?q=4">
                                                Entry Four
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

                            maxUrlFamilyMembersPerParent:
                                2,
                        },
                    );


                const section =
                    tree.root.children[0];


                expect(
                    section?.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'Entry One',
                    'Entry Two',
                ]);
            },
        );


        it(
            'honors a configurable family-member limit',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/collection?k=1">
                                            One
                                        </a>

                                        <a href="/collection?k=2">
                                            Two
                                        </a>

                                        <a href="/collection?k=3">
                                            Three
                                        </a>

                                        <a href="/collection?k=4">
                                            Four
                                        </a>

                                        <a href="/collection?k=5">
                                            Five
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxUrlFamilyMembersPerParent:
                                3,
                        },
                    );


                expect(
                    tree.root.children.map(
                        node =>
                            node.label,
                    ),
                ).toEqual([
                    'One',
                    'Two',
                    'Three',
                ]);
            },
        );


        it(
            'still enforces maxNodes as the final global ceiling',
            async () => {

                const startUrl =
                    'https://www.example.com/';


                const tree =
                    await discover(
                        {

                            [startUrl]: {
                                html: `
                                    <nav>
                                        <a href="/find?q=1">
                                            One
                                        </a>

                                        <a href="/find?q=2">
                                            Two
                                        </a>

                                        <a href="/find?q=3">
                                            Three
                                        </a>

                                        <a href="/other">
                                            Other
                                        </a>
                                    </nav>
                                `,
                            },
                        },
                        startUrl,
                        {
                            maxDepth:
                                0,

                            maxNodes:
                                3,

                            maxUrlFamilyMembersPerParent:
                                10,
                        },
                    );


                expect(
                    tree.nodeCount,
                ).toBe(
                    3,
                );


                expect(
                    tree.root.children.length,
                ).toBe(
                    2,
                );
            },
        );
    },
);