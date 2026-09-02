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
    StructureNode,
} from '../core/contracts/structure/structure-node.js';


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
                    'Branch Host Test',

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
        StructureNode,

    label:
        string,
): StructureNode | undefined {

    return node.children.find(
        child =>
            child.label === label,
    );
}


describe(
    'SiteStructureDiscoverer branch-aware recursive traversal',
    () => {

        it(
            'root discovers multiple sibling hosts under same registrable domain',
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
                                        <a href="https://www.example.test/contact">
                                            Contact
                                        </a>

                                        <a href="https://help.example.test/faq">
                                            FAQ
                                        </a>

                                        <a href="https://seller.example.test/dashboard">
                                            Dashboard
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/contact': {

                                html: `
                                    <main>
                                        <p>
                                            Contact page
                                        </p>
                                    </main>
                                `,
                            },

                            'https://help.example.test/faq': {

                                html: `
                                    <main>
                                        <p>
                                            FAQ page
                                        </p>
                                    </main>
                                `,
                            },

                            'https://seller.example.test/dashboard': {

                                html: `
                                    <main>
                                        <p>
                                            Dashboard page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                expect(
                    tree.root.children,
                ).toHaveLength(
                    3,
                );


                const contact =
                    findChild(
                        tree.root,
                        'Contact',
                    );


                const faq =
                    findChild(
                        tree.root,
                        'FAQ',
                    );


                const dashboard =
                    findChild(
                        tree.root,
                        'Dashboard',
                    );


                expect(
                    contact,
                ).toBeDefined();


                expect(
                    contact?.url,
                ).toBe(
                    'https://www.example.test/contact',
                );


                expect(
                    faq,
                ).toBeDefined();


                expect(
                    faq?.url,
                ).toBe(
                    'https://help.example.test/faq',
                );


                expect(
                    dashboard,
                ).toBeDefined();


                expect(
                    dashboard?.url,
                ).toBe(
                    'https://seller.example.test/dashboard',
                );
            },
        );


        it(
            'recursion stays on established branch host',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="https://help.example.test/faq">
                                            FAQ
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://help.example.test/faq': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://help.example.test/support">
                                                Support
                                            </a>
                                        </h2>

                                        <h2>
                                            <a href="https://seller.example.test/tools">
                                                Seller Tools
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://help.example.test/support': {

                                html: `
                                    <main>
                                        <p>
                                            Support page
                                        </p>
                                    </main>
                                `,
                            },

                            'https://seller.example.test/tools': {

                                html: `
                                    <main>
                                        <p>
                                            Seller tools page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const faq =
                    findChild(
                        tree.root,
                        'FAQ',
                    );


                expect(
                    faq,
                ).toBeDefined();


                expect(
                    faq?.children,
                ).toHaveLength(
                    2,
                );


                const support =
                    findChild(
                        faq!,
                        'Support',
                    );


                const sellerTools =
                    findChild(
                        faq!,
                        'Seller Tools',
                    );


                expect(
                    support,
                ).toBeDefined();


                expect(
                    support?.url,
                ).toBe(
                    'https://help.example.test/support',
                );


                expect(
                    sellerTools,
                ).toBeDefined();


                expect(
                    sellerTools?.url,
                ).toBe(
                    'https://seller.example.test/tools',
                );


                /**
                 * Support is on the same host as FAQ,
                 * so it should be recursively rendered.
                 */
                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/support',
                );


                /**
                 * Seller Tools is on a sibling host,
                 * so it should NOT be recursively rendered.
                 */
                expect(
                    renderCalls,
                ).not.toContain(
                    'https://seller.example.test/tools',
                );
            },
        );


        it(
            'sibling-host link retained as leaf node',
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
                                        <a href="https://help.example.test/faq">
                                            FAQ
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://help.example.test/faq': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://seller.example.test/tools">
                                                Seller Tools
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://seller.example.test/tools': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://seller.example.test/products">
                                                Products
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const faq =
                    findChild(
                        tree.root,
                        'FAQ',
                    );


                const sellerTools =
                    findChild(
                        faq!,
                        'Seller Tools',
                    );


                /**
                 * Sibling-host link appears in the tree.
                 */
                expect(
                    sellerTools,
                ).toBeDefined();


                /**
                 * But has no children because it was not
                 * recursively rendered.
                 */
                expect(
                    sellerTools?.children,
                ).toHaveLength(
                    0,
                );
            },
        );


        it(
            'same-host recursive descendants allowed',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="https://help.example.test/faq">
                                            FAQ
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://help.example.test/faq': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://help.example.test/support">
                                                Support
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://help.example.test/support': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://help.example.test/contact">
                                                Contact
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'https://help.example.test/contact': {

                                html: `
                                    <main>
                                        <p>
                                            Contact page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const faq =
                    findChild(
                        tree.root,
                        'FAQ',
                    );


                const support =
                    findChild(
                        faq!,
                        'Support',
                    );


                const contact =
                    findChild(
                        support!,
                        'Contact',
                    );


                expect(
                    faq,
                ).toBeDefined();


                expect(
                    support,
                ).toBeDefined();


                expect(
                    contact,
                ).toBeDefined();


                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/faq',
                );


                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/support',
                );


                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/contact',
                );
            },
        );


        it(
            'redirect to same branch host allowed',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="https://help.example.test/old-faq">
                                            FAQ
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://help.example.test/old-faq': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://help.example.test/support">
                                                Support
                                            </a>
                                        </h2>
                                    </main>
                                `,

                                finalUrl:
                                    'https://help.example.test/new-faq',
                            },

                            'https://help.example.test/support': {

                                html: `
                                    <main>
                                        <p>
                                            Support page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const faq =
                    findChild(
                        tree.root,
                        'FAQ',
                    );


                const support =
                    findChild(
                        faq!,
                        'Support',
                    );


                /**
                 * Redirected page was rendered and
                 * children discovered.
                 */
                expect(
                    support,
                ).toBeDefined();


                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/old-faq',
                );


                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/support',
                );
            },
        );


        it(
            'redirect to sibling host stops recursive traversal',
            async () => {

                const startUrl =
                    'https://www.example.test/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="https://help.example.test/forum">
                                            Forum
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://help.example.test/forum': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="https://community.example.test/topics">
                                                Topics
                                            </a>
                                        </h2>
                                    </main>
                                `,

                                finalUrl:
                                    'https://community.example.test/forum',
                            },

                            'https://community.example.test/topics': {

                                html: `
                                    <main>
                                        <p>
                                            Topics page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const forum =
                    findChild(
                        tree.root,
                        'Forum',
                    );


                /**
                 * Forum node exists.
                 */
                expect(
                    forum,
                ).toBeDefined();


                /**
                 * But it has no children because the
                 * redirect went to a sibling host.
                 */
                expect(
                    forum?.children,
                ).toHaveLength(
                    0,
                );


                /**
                 * Forum was attempted to render.
                 */
                expect(
                    renderCalls,
                ).toContain(
                    'https://help.example.test/forum',
                );


                /**
                 * But the redirected sibling-host content
                 * was not traversed.
                 */
                expect(
                    renderCalls,
                ).not.toContain(
                    'https://community.example.test/topics',
                );
            },
        );


        it(
            'root external registrable domain still rejected',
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
                                        <a href="https://www.example.test/contact">
                                            Contact
                                        </a>

                                        <a href="https://other.test/">
                                            External
                                        </a>
                                    </nav>
                                `,
                            },

                            'https://www.example.test/contact': {

                                html: `
                                    <main>
                                        <p>
                                            Contact page
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                /**
                 * Only the same-registrable-domain link
                 * is added.
                 */
                expect(
                    tree.root.children,
                ).toHaveLength(
                    1,
                );


                expect(
                    tree.root.children[0]?.label,
                ).toBe(
                    'Contact',
                );
            },
        );


        it(
            'localhost behavior preserved',
            async () => {

                const startUrl =
                    'http://localhost:3000/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="http://localhost:3000/api">
                                            API
                                        </a>

                                        <a href="http://localhost:3000/docs">
                                            Docs
                                        </a>
                                    </nav>
                                `,
                            },

                            'http://localhost:3000/api': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="http://localhost:3000/api/users">
                                                Users
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'http://localhost:3000/api/users': {

                                html: `
                                    <main>
                                        <p>
                                            Users API
                                        </p>
                                    </main>
                                `,
                            },

                            'http://localhost:3000/docs': {

                                html: `
                                    <main>
                                        <p>
                                            Documentation
                                        </p>
                                    </main>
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


                const api =
                    findChild(
                        tree.root,
                        'API',
                    );


                const users =
                    findChild(
                        api!,
                        'Users',
                    );


                expect(
                    api,
                ).toBeDefined();


                expect(
                    users,
                ).toBeDefined();


                expect(
                    renderCalls,
                ).toContain(
                    'http://localhost:3000/api',
                );


                expect(
                    renderCalls,
                ).toContain(
                    'http://localhost:3000/api/users',
                );
            },
        );


        it(
            'IP address behavior preserved',
            async () => {

                const startUrl =
                    'http://127.0.0.1:8080/';


                const {
                    tree,
                    renderCalls,
                } =
                    await discoverPages(
                        {

                            [startUrl]: {

                                html: `
                                    <nav>
                                        <a href="http://127.0.0.1:8080/admin">
                                            Admin
                                        </a>
                                    </nav>
                                `,
                            },

                            'http://127.0.0.1:8080/admin': {

                                html: `
                                    <main>
                                        <h2>
                                            <a href="http://127.0.0.1:8080/admin/users">
                                                Users
                                            </a>
                                        </h2>
                                    </main>
                                `,
                            },

                            'http://127.0.0.1:8080/admin/users': {

                                html: `
                                    <main>
                                        <p>
                                            Admin users
                                        </p>
                                    </main>
                                `,
                            },
                        },
                        startUrl,
                    );


                const admin =
                    findChild(
                        tree.root,
                        'Admin',
                    );


                const users =
                    findChild(
                        admin!,
                        'Users',
                    );


                expect(
                    admin,
                ).toBeDefined();


                expect(
                    users,
                ).toBeDefined();


                expect(
                    renderCalls,
                ).toContain(
                    'http://127.0.0.1:8080/admin',
                );


                expect(
                    renderCalls,
                ).toContain(
                    'http://127.0.0.1:8080/admin/users',
                );
            },
        );
    },
);