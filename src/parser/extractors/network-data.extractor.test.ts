import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    NetworkResponse,
} from '../../core/contracts/browser/network-response.js';

import {
    DefaultNetworkDataExtractor,
} from './network-data.extractor.js';


function createResponse(
    body?:
        string,

    overrides:
        Partial<NetworkResponse> = {},
): NetworkResponse {

    const bodyBytes =
        typeof body === 'string'
            ? Buffer.byteLength(
                body,
                'utf8',
            )
            : 0;


    return {

        id:
            'test-capture:0',

        sequence:
            0,

        url:
            'https://example.test/api/data',

        method:
            'GET',

        status:
            200,

        resourceType:
            'fetch',

        headers:
            {},

        contentType:
            'application/json',

        body,

        bodyBytes,

        ...overrides,

    } as NetworkResponse;
}


function valuesByPath(
    responses:
        readonly NetworkResponse[],
) {

    const extractor =
        new DefaultNetworkDataExtractor();


    const result =
        extractor.extract(
            responses,
        );


    return {
        result,
        map:
            new Map(
                result.discovered.map(
                    (property) => [
                        property.path,
                        property.value,
                    ],
                ),
            ),
    };
}


describe(
    'DefaultNetworkDataExtractor',
    () => {

        it(
            'extracts arbitrary primitive properties from JSON',
            () => {

                const {
                    result,
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                name:
                                    'Universal Item',
                                count:
                                    42,
                                active:
                                    true,
                            }),
                        ),
                    ]);


                expect(
                    map.get(
                        '$.name',
                    ),
                ).toBe(
                    'Universal Item',
                );


                expect(
                    map.get(
                        '$.count',
                    ),
                ).toBe(
                    42,
                );


                expect(
                    map.get(
                        '$.active',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.discovered.every(
                        (property) =>
                            property.source
                            === 'NETWORK',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.discovered.every(
                        (property) =>
                            property.extractorId
                            === 'network',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
    'suppresses exact duplicate evidence from the same network response origin',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const response =
            createResponse(
                JSON.stringify({
                    product: {
                        name:
                            'Phone',
                    },
                }),
                {
                    id:
                        'capture-duplicate:1',

                    sequence:
                        1,
                },
            );


        const result =
            extractor.extract([
                response,
                response,
            ]);


        const matches =
            result.discovered.filter(
                property =>
                    property.path
                    === '$.product.name',
            );


        expect(
            matches,
        ).toHaveLength(
            1,
        );


        expect(
            matches[0]
                ?.value,
        ).toBe(
            'Phone',
        );


        expect(
            matches[0]
                ?.sourceRef,
        ).toBe(
            'capture-duplicate:1',
        );
    },
);



        it(
    'preserves identical evidence from different network responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([

                createResponse(
                    JSON.stringify({
                        product: {
                            name:
                                'Phone',
                        },
                    }),
                    {
                        id:
                            'capture-a:1',

                        sequence:
                            1,
                    },
                ),

                createResponse(
                    JSON.stringify({
                        product: {
                            name:
                                'Phone',
                        },
                    }),
                    {
                        id:
                            'capture-b:2',

                        sequence:
                            2,
                    },
                ),
            ]);


        const matches =
            result.discovered.filter(
                property =>
                    property.path
                    === '$.product.name',
            );


        expect(
            matches,
        ).toHaveLength(
            2,
        );


        expect(
            matches.map(
                property =>
                    property.sourceRef,
            ),
        ).toEqual([
            'capture-a:1',
            'capture-b:2',
        ]);
    },
);


        it(
    'preserves identical values discovered at different paths',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    JSON.stringify({
                        items: [
                            {
                                name:
                                    'Phone',
                            },
                            {
                                name:
                                    'Phone',
                            },
                        ],
                    }),
                    {
                        id:
                            'capture-array:1',

                        sequence:
                            1,
                    },
                ),
            ]);


        const matches =
            result.discovered.filter(
                property =>
                    property.key
                    === 'name'
                    && property.value
                    === 'Phone',
            );


        expect(
            matches,
        ).toHaveLength(
            2,
        );


        expect(
            matches.map(
                property =>
                    property.path,
            ),
        ).toEqual([
            '$.items[0].name',
            '$.items[1].name',
        ]);
    },
);


        it(
    'does not treat different value types as duplicate evidence',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([

                createResponse(
                    JSON.stringify({
                        price:
                            24999,
                    }),
                    {
                        id:
                            'capture-type:1',

                        sequence:
                            1,
                    },
                ),

                createResponse(
                    JSON.stringify({
                        price:
                            '24999',
                    }),
                    {
                        /**
                         * Deliberately use the same
                         * provenance identity to prove
                         * that the typed value itself
                         * participates in the
                         * fingerprint.
                         */
                        id:
                            'capture-type:1',

                        sequence:
                            1,
                    },
                ),
            ]);


        const matches =
            result.discovered.filter(
                property =>
                    property.path
                    === '$.price',
            );


        expect(
            matches,
        ).toHaveLength(
            2,
        );


        expect(
            matches.map(
                property =>
                    property.value,
            ),
        ).toEqual([
            24999,
            '24999',
        ]);
    },
);


        it(
    'preserves structural context for nested object properties',
    () => {

        const {
            result,
        } =
            valuesByPath([
                createResponse(
                    JSON.stringify({
                        data: {
                            seller: {
                                name:
                                    'Acme',
                            },
                        },
                    }),
                ),
            ]);


        const property =
            result.discovered.find(
                (item) =>
                    item.path
                    === '$.data.seller.name',
            );


        expect(
            property,
        ).toBeDefined();


        /**
         * The raw leaf key remains unchanged.
         */
        expect(
            property?.key,
        ).toBe(
            'name',
        );


        expect(
            property?.contextSegments,
        ).toEqual([
            'data',
            'seller',
        ]);
    },
);


        it(
    'omits array indexes from structural context',
    () => {

        const {
            result,
        } =
            valuesByPath([
                createResponse(
                    JSON.stringify({
                        users: [
                            {
                                profile: {
                                    name:
                                        'John',
                                },
                            },
                        ],
                    }),
                ),
            ]);


        const property =
            result.discovered.find(
                (item) =>
                    item.path
                    === '$.users[0].profile.name',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.contextSegments,
        ).toEqual([
            'users',
            'profile',
        ]);


        expect(
            property?.contextSegments,
        ).not.toContain(
            '0',
        );
    },
);


        it(
    'preserves full semantic ancestry for deeply nested properties',
    () => {

        const {
            result,
        } =
            valuesByPath([
                createResponse(
                    JSON.stringify({
                        payload: {
                            article: {
                                author: {
                                    name:
                                        'Jane',
                                },
                            },
                        },
                    }),
                ),
            ]);


        const property =
            result.discovered.find(
                (item) =>
                    item.path
                    === '$.payload.article.author.name',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.contextSegments,
        ).toEqual([
            'payload',
            'article',
            'author',
        ]);
    },
);


        it(
    'preserves context through a data wrapper without endpoint-specific logic',
    () => {

        const {
            result,
        } =
            valuesByPath([
                createResponse(
                    JSON.stringify({
                        data: {
                            product: {
                                title:
                                    'Phone',
                            },
                        },
                    }),
                ),
            ]);


        const property =
            result.discovered.find(
                (item) =>
                    item.path
                    === '$.data.product.title',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.key,
        ).toBe(
            'title',
        );


        expect(
            property?.contextSegments,
        ).toEqual([
            'data',
            'product',
        ]);
    },
);



        it(
    'preserves exact indexed paths while context remains index-free',
    () => {

        const {
            result,
        } =
            valuesByPath([
                createResponse(
                    JSON.stringify({
                        groups: [
                            {
                                users: [
                                    {
                                        profile: {
                                            name:
                                                'Alice',
                                        },
                                    },
                                ],
                            },
                        ],
                    }),
                ),
            ]);


        const property =
            result.discovered.find(
                (item) =>
                    item.value
                    === 'Alice',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.path,
        ).toBe(
            '$.groups[0].users[0].profile.name',
        );


        expect(
            property?.contextSegments,
        ).toEqual([
            'groups',
            'users',
            'profile',
        ]);
    },
);



        it(
    'links discovered properties to their originating network response',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const response =
            createResponse(
                JSON.stringify({
                    data: {
                        name:
                            'Alpha',
                        count:
                            10,
                    },
                }),
                {
                    id:
                        'capture-a:7',

                    sequence:
                        7,
                },
            );


        const result =
            extractor.extract([
                response,
            ]);


        expect(
            result.discovered,
        ).not.toHaveLength(
            0,
        );


        expect(
            result.discovered.every(
                (property) =>
                    property.sourceRef
                    === 'capture-a:7',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
    'preserves distinct provenance when separate responses expose the same path',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([

                createResponse(
                    JSON.stringify({
                        data: {
                            name:
                                'First',
                        },
                    }),
                    {
                        id:
                            'capture-a:0',

                        sequence:
                            0,
                    },
                ),

                createResponse(
                    JSON.stringify({
                        data: {
                            name:
                                'Second',
                        },
                    }),
                    {
                        id:
                            'capture-a:1',

                        sequence:
                            1,
                    },
                ),
            ]);


        const names =
            result.discovered.filter(
                (property) =>
                    property.path
                    === '$.data.name',
            );


        expect(
            names,
        ).toHaveLength(
            2,
        );


        expect(
            names.map(
                (property) =>
                    property.sourceRef,
            ),
        ).toEqual([
            'capture-a:0',
            'capture-a:1',
        ]);


        expect(
            names.map(
                (property) =>
                    property.value,
            ),
        ).toEqual([
            'First',
            'Second',
        ]);
    },
);

        it(
            'extracts deeply nested arbitrary objects',
            () => {

                const {
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                account: {
                                    statistics: {
                                        total:
                                            9876,
                                    },
                                },
                            }),
                        ),
                    ]);


                expect(
                    map.get(
                        '$.account.statistics.total',
                    ),
                ).toBe(
                    9876,
                );
            },
        );


        it(
            'traverses arrays of objects using indexed paths',
            () => {

                const {
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                records: [
                                    {
                                        name:
                                            'Alpha',
                                    },
                                    {
                                        name:
                                            'Beta',
                                    },
                                ],
                            }),
                        ),
                    ]);


                expect(
                    map.get(
                        '$.records[0].name',
                    ),
                ).toBe(
                    'Alpha',
                );


                expect(
                    map.get(
                        '$.records[1].name',
                    ),
                ).toBe(
                    'Beta',
                );
            },
        );


        it(
            'preserves bounded string arrays as one property',
            () => {

                const {
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                tags: [
                                    'one',
                                    'two',
                                    'three',
                                ],
                            }),
                        ),
                    ]);


                expect(
                    map.get(
                        '$.tags',
                    ),
                ).toEqual([
                    'one',
                    'two',
                    'three',
                ]);
            },
        );


        it(
            'traverses non-string primitive arrays with indexed paths',
            () => {

                const {
                    result,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                values: [
                                    10,
                                    20,
                                    true,
                                ],
                            }),
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            key:
                                'values',
                            path:
                                '$.values[0]',
                            value:
                                10,
                        }),

                        expect.objectContaining({
                            key:
                                'values',
                            path:
                                '$.values[1]',
                            value:
                                20,
                        }),

                        expect.objectContaining({
                            key:
                                'values',
                            path:
                                '$.values[2]',
                            value:
                                true,
                        }),
                    ]),
                );
            },
        );


        it(
            'supports top-level arrays of structured objects',
            () => {

                const {
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify([
                                {
                                    id:
                                        'A',
                                },
                                {
                                    id:
                                        'B',
                                },
                            ]),
                        ),
                    ]);


                expect(
                    map.get(
                        '$[0].id',
                    ),
                ).toBe(
                    'A',
                );


                expect(
                    map.get(
                        '$[1].id',
                    ),
                ).toBe(
                    'B',
                );
            },
        );


        it(
            'handles GraphQL-shaped JSON without GraphQL-specific logic',
            () => {

                const {
                    result,
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                data: {
                                    user: {
                                        __typename:
                                            'User',
                                        id:
                                            '123',
                                        followers:
                                            450,
                                    },
                                },
                            }),
                            {
                                url:
                                    'https://example.test/anything',
                                contentType:
                                    'text/javascript',
                            },
                        ),
                    ]);


                expect(
                    map.get(
                        '$.data.user.id',
                    ),
                ).toBe(
                    '123',
                );


                expect(
                    map.get(
                        '$.data.user.followers',
                    ),
                ).toBe(
                    450,
                );


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === '__typename',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it.each([
            [
                'while(1)',
                'while(1);{"data":{"value":1}}',
            ],

            [
                'while(true)',
                'while ( true ) ; {"data":{"value":2}}',
            ],

            [
                'for(;;)',
                'for(;;);{"data":{"value":3}}',
            ],

            [
                'XSSI prefix',
                `)]}'
{"data":{"value":4}}`,
            ],

            [
                'BOM plus guard',
                '\uFEFFwhile(1);{"data":{"value":5}}',
            ],
        ])(
            'safely strips %s transport guards',
            (
                _name,
                body,
            ) => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            body,
                        ),
                    ]);


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'value',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.warnings,
                ).toHaveLength(
                    0,
                );
            },
        );


        


        it.each([
            'text/javascript',
            'text/html',
            'application/octet-stream',
            undefined,
        ])(
            'does not trust Content-Type: %s',
            (
                contentType,
            ) => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            '{"universal":true}',
                            {
                                contentType,
                            },
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            key:
                                'universal',
                            value:
                                true,
                        }),
                    ]),
                );
            },
        );


        it(
            'quietly ignores ordinary JavaScript instead of creating warning noise',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            `
                            function hello() {
                                console.log('hello');
                            }
                            `,
                            {
                                contentType:
                                    'text/javascript',
                            },
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    [],
                );


                expect(
                    result.warnings,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'warns when a body looks like JSON but is malformed',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            '{"user":{"name":"Alice"',
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    [],
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            extractorId:
                                'network',
                            code:
                                'NETWORK_MALFORMED_JSON',
                        }),
                    ]),
                );
            },
        );


        it(
            'ignores missing and empty bodies',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            undefined,
                        ),

                        createResponse(
                            '',
                        ),

                        createResponse(
                            '   ',
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    [],
                );


                expect(
                    result.warnings,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'ignores null and blank-string values',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                nullable:
                                    null,
                                blank:
                                    '   ',
                                useful:
                                    'value',
                            }),
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual([
                    expect.objectContaining({
                        key:
                            'useful',
                        value:
                            'value',
                    }),
                ]);
            },
        );


        it(
            'creates valid paths for unusual JSON property names',
            () => {

                const {
                    map,
                } =
                    valuesByPath([
                        createResponse(
                            JSON.stringify({
                                'product.name':
                                    'Phone',
                                'sale-price':
                                    100,
                                normal:
                                    true,
                            }),
                        ),
                    ]);


                expect(
                    map.get(
                        '$["product.name"]',
                    ),
                ).toBe(
                    'Phone',
                );


                expect(
                    map.get(
                        '$["sale-price"]',
                    ),
                ).toBe(
                    100,
                );


                expect(
                    map.get(
                        '$.normal',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'bounds the number of network responses inspected',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxResponses:
                            1,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            '{"first":1}',
                        ),

                        createResponse(
                            '{"second":2}',
                        ),
                    ]);


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'first',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'second',
                    ),
                ).toBe(
                    false,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_RESPONSE_LIMIT_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'bounds discovered properties per response',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxPropertiesPerResponse:
                            2,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                a:
                                    1,
                                b:
                                    2,
                                c:
                                    3,
                            }),
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toHaveLength(
                    2,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_RESPONSE_PROPERTY_LIMIT_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'enforces the total discovered-property budget',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxTotalProperties:
                            3,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                a:
                                    1,
                                b:
                                    2,
                            }),
                        ),

                        createResponse(
                            JSON.stringify({
                                c:
                                    3,
                                d:
                                    4,
                            }),
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toHaveLength(
                    3,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_TOTAL_PROPERTY_LIMIT_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'bounds recursive traversal depth',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxDepth:
                            2,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                a: {
                                    b: {
                                        c:
                                            1,
                                    },
                                },
                                shallow:
                                    2,
                            }),
                        ),
                    ]);


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'c',
                    ),
                ).toBe(
                    false,
                );


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'shallow',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_DEPTH_LIMIT_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'bounds total traversal nodes per response',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxNodesPerResponse:
                            2,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                a:
                                    1,
                                b:
                                    2,
                                c:
                                    3,
                            }),
                        ),
                    ]);


                expect(
                    result.discovered.length,
                ).toBeLessThan(
                    3,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_NODE_LIMIT_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'rejects a retained body above the extractor body limit',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxBodyBytes:
                            5,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            '{"a":1}',
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    [],
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_BODY_TOO_LARGE',
                        }),
                    ]),
                );
            },
        );


        it(
            'enforces the combined body inspection budget',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxTotalBodyBytes:
                            10,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            '{"a":1}',
                        ),

                        createResponse(
                            '{"b":2}',
                        ),
                    ]);


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'a',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    result.discovered.some(
                        (property) =>
                            property.key
                            === 'b',
                    ),
                ).toBe(
                    false,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_TOTAL_BODY_BUDGET_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'bounds large arrays without losing the bounded prefix',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxArrayItems:
                            2,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                values: [
                                    10,
                                    20,
                                    30,
                                    40,
                                ],
                            }),
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            path:
                                '$.values[0]',
                            value:
                                10,
                        }),

                        expect.objectContaining({
                            path:
                                '$.values[1]',
                            value:
                                20,
                        }),
                    ]),
                );


                expect(
                    result.discovered.some(
                        (property) =>
                            property.path
                            === '$.values[2]',
                    ),
                ).toBe(
                    false,
                );


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_ARRAY_LIMIT_REACHED',
                        }),
                    ]),
                );
            },
        );


        it(
            'skips exceptionally large string leaves safely',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor({
                        maxStringLength:
                            4,
                    });


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                short:
                                    'abcd',
                                oversized:
                                    'abcde',
                            }),
                        ),
                    ]);


                expect(
                    result.discovered,
                ).toEqual([
                    expect.objectContaining({
                        key:
                            'short',
                        value:
                            'abcd',
                    }),
                ]);


                expect(
                    result.warnings,
                ).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            code:
                                'NETWORK_STRING_TOO_LARGE',
                        }),
                    ]),
                );
            },
        );


        it(
            'does not mutate the supplied network evidence',
            () => {

                const responses = [
                    createResponse(
                        JSON.stringify({
                            data: {
                                value:
                                    123,
                            },
                        }),
                    ),
                ];


                const before =
                    JSON.stringify(
                        responses,
                    );


                const extractor =
                    new DefaultNetworkDataExtractor();


                extractor.extract(
                    responses,
                );


                expect(
                    JSON.stringify(
                        responses,
                    ),
                ).toBe(
                    before,
                );
            },
        );


        it(
    'keeps the maximum safe integer as a number',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"id":9007199254740991}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.id',
            );


        expect(
            property?.value,
        ).toBe(
            9007199254740991,
        );


        expect(
            typeof property?.value,
        ).toBe(
            'number',
        );
    },
);


        it(
    'preserves an unsafe positive integer exactly as a string',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"id":9007199254740992}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.id',
            );


        expect(
            property?.value,
        ).toBe(
            '9007199254740992',
        );


        expect(
            typeof property?.value,
        ).toBe(
            'string',
        );
    },
);



        it(
    'preserves a very large 64-bit integer identifier exactly',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"id":9223372036854775807}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.id',
            );


        expect(
            property?.value,
        ).toBe(
            '9223372036854775807',
        );
    },
);

        it(
    'keeps the negative safe integer boundary as a number',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"id":-9007199254740991}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.id',
            );


        expect(
            property?.value,
        ).toBe(
            -9007199254740991,
        );


        expect(
            typeof property?.value,
        ).toBe(
            'number',
        );
    },
);


        it(
    'preserves an unsafe negative integer exactly as a string',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"id":-9007199254740992}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.id',
            );


        expect(
            property?.value,
        ).toBe(
            '-9007199254740992',
        );
    },
);


        it(
    'keeps an ordinary decimal as a number',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"price":24999.95}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.price',
            );


        expect(
            property?.value,
        ).toBe(
            24999.95,
        );


        expect(
            typeof property?.value,
        ).toBe(
            'number',
        );
    },
);


        it(
    'leaves a numeric-looking JSON string unchanged',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"id":"9223372036854775807"}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.id',
            );


        expect(
            property?.value,
        ).toBe(
            '9223372036854775807',
        );
    },
);


        it(
    'preserves an unsafe integer through nested array traversal',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"users":[{"id":9223372036854775807}]}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.users[0].id',
            );


        expect(
            property?.value,
        ).toBe(
            '9223372036854775807',
        );


        expect(
            property?.contextSegments,
        ).toEqual([
            'users',
        ]);
    },
);


        it(
    'keeps the last value when JSON contains duplicate object keys',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"name":"first","name":"second"}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.name',
            );


        expect(
            property?.value,
        ).toBe(
            'second',
        );
    },
);


        it(
    'extracts legitimate double-underscore properties',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"product":{"__typename":"Product"}}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.product.__typename',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.key,
        ).toBe(
            '__typename',
        );


        expect(
            property?.value,
        ).toBe(
            'Product',
        );


        expect(
            property?.contextSegments,
        ).toEqual([
            'product',
        ]);
    },
);


        it(
    'does not treat ordinary double-underscore keys as framework noise',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"entity":{"__id":"abc-123"}}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.entity.__id',
            );


        expect(
            property?.value,
        ).toBe(
            'abc-123',
        );
    },
);


        
        it(
    'traverses legitimate double-underscore object branches',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"__metadata":{"version":4}}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.__metadata.version',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.value,
        ).toBe(
            4,
        );


        expect(
            property?.contextSegments,
        ).toEqual([
            '__metadata',
        ]);
    },
);


        it(
    'does not traverse the __proto__ branch',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"safe":"yes","__proto__":{"polluted":"yes"}}',
                ),
            ]);


        expect(
            result.discovered.some(
                item =>
                    item.path
                    === '$.__proto__.polluted',
            ),
        ).toBe(
            false,
        );


        expect(
            result.discovered.some(
                item =>
                    item.path
                    === '$.safe',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
    'redacts sensitive credential values from network evidence',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"access_token":"super-secret-token"}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.access_token',
            );


        expect(
            property?.value,
        ).toBe(
            '[REDACTED]',
        );


        expect(
            property?.snippet,
        ).toBe(
            '[REDACTED]',
        );
    },
);


        it(
    'recognizes common credential key naming styles',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    [
                        '{',
                        '"apiKey":"abc123",',
                        '"client_secret":"xyz789"',
                        '}',
                    ].join(
                        '',
                    ),
                ),
            ]);


        const apiKey =
            result.discovered.find(
                item =>
                    item.path
                    === '$.apiKey',
            );


        const clientSecret =
            result.discovered.find(
                item =>
                    item.path
                    === '$.client_secret',
            );


        expect(
            apiKey?.value,
        ).toBe(
            '[REDACTED]',
        );


        expect(
            clientSecret?.value,
        ).toBe(
            '[REDACTED]',
        );
    },
);


it(
    'does not redact ordinary fields that only resemble sensitive names',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"secretary":"Jane Smith"}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.secretary',
            );


        expect(
            property?.value,
        ).toBe(
            'Jane Smith',
        );
    },
);


        it(
    'does not expose the raw credential through emitted evidence metadata',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const secret =
            'very-private-token-123';


        const result =
            extractor.extract([
                createResponse(
                    JSON.stringify({
                        refresh_token:
                            secret,
                    }),
                ),
            ]);


        const serializedEvidence =
            JSON.stringify(
                result.discovered,
            );


        expect(
            serializedEvidence.includes(
                secret,
            ),
        ).toBe(
            false,
        );


        expect(
            serializedEvidence.includes(
                '[REDACTED]',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
    'redacts sensitive string-array values as a whole',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"cookie":["session=abc","tracking=xyz"]}',
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.cookie',
            );


        expect(
            property?.value,
        ).toBe(
            '[REDACTED]',
        );


        expect(
            property?.snippet,
        ).toBe(
            '[REDACTED]',
        );
    },
);

it(
    'removes query parameters and fragments from warning response URLs',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"broken":',
                    {
                        url:
                            'https://api.example.com/data'
                            + '?access_token=secret-token'
                            + '&signature=private-signature'
                            + '#details',
                    },
                ),
            ]);


        const warning =
            result.warnings.find(
                item =>
                    item.code
                    === 'NETWORK_MALFORMED_JSON',
            );


        expect(
            warning,
        ).toBeDefined();


        expect(
            warning?.message,
        ).toContain(
            'https://api.example.com/data',
        );


        expect(
            warning?.message,
        ).not.toContain(
            'secret-token',
        );


        expect(
            warning?.message,
        ).not.toContain(
            'private-signature',
        );


        expect(
            warning?.message,
        ).not.toContain(
            '#details',
        );
    },
);


        it(
    'removes embedded URL credentials from warning diagnostics',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"broken":',
                    {
                        url:
                            'https://user:password123'
                            + '@api.example.com/data',
                    },
                ),
            ]);


        const warning =
            result.warnings.find(
                item =>
                    item.code
                    === 'NETWORK_MALFORMED_JSON',
            );


        expect(
            warning?.message,
        ).toContain(
            'https://api.example.com/data',
        );


        expect(
            warning?.message,
        ).not.toContain(
            'user:',
        );


        expect(
            warning?.message,
        ).not.toContain(
            'password123',
        );
    },
);


        it(
    'does not echo malformed raw URLs into warnings',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const secret =
            'very-secret-token';


        const result =
            extractor.extract([
                createResponse(
                    '{"broken":',
                    {
                        url:
                            `not a valid url?token=${secret}`,
                    },
                ),
            ]);


        const warning =
            result.warnings.find(
                item =>
                    item.code
                    === 'NETWORK_MALFORMED_JSON',
            );


        expect(
            warning?.message,
        ).toContain(
            '[invalid URL]',
        );


        expect(
            warning?.message,
        ).not.toContain(
            secret,
        );
    },
);


        it(
    'preserves safe endpoint identity in warning diagnostics',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"broken":',
                    {
                        url:
                            'https://api.example.com'
                            + '/v1/products/details',
                    },
                ),
            ]);


        const warning =
            result.warnings.find(
                item =>
                    item.code
                    === 'NETWORK_MALFORMED_JSON',
            );


        expect(
            warning?.message,
        ).toContain(
            'https://api.example.com/v1/products/details',
        );
    },
);


        it(
    'does not extract evidence from HTTP 500 responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"message":"internal failure","code":500}',
                    {
                        status:
                            500,
                    },
                ),
            ]);


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);


        it(
    'does not extract evidence from HTTP 404 responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"error":"not found","requestedId":"123"}',
                    {
                        status:
                            404,
                    },
                ),
            ]);


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);



        it(
    'does not extract evidence from HTTP 401 responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"message":"authentication required"}',
                    {
                        status:
                            401,
                    },
                ),
            ]);


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);

        it(
    'does not extract evidence from HTTP 429 responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"message":"too many requests","retryAfter":60}',
                    {
                        status:
                            429,
                    },
                ),
            ]);


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);

        it(
    'does not extract evidence from HTTP redirect responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"location":"https://example.com/new"}',
                    {
                        status:
                            302,
                    },
                ),
            ]);


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);

        it(
    'continues extracting normal HTTP 200 network evidence',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    '{"product":{"name":"Phone"}}',
                    {
                        status:
                            200,
                    },
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.product.name',
            );


        expect(
            property?.value,
        ).toBe(
            'Phone',
        );
    },
);


        it(
    'does not reject a successful response merely because it contains an error field',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    [
                        '{',
                        '"data":{"name":"Phone"},',
                        '"error":null',
                        '}',
                    ].join(
                        '',
                    ),
                    {
                        status:
                            200,
                    },
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.data.name',
            );


        expect(
            property?.value,
        ).toBe(
            'Phone',
        );
    },
);


        it(
    'preserves useful data from successful GraphQL-shaped responses that also contain errors',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract([
                createResponse(
                    [
                        '{',
                        '"data":{',
                        '"product":{"name":"Phone"}',
                        '},',
                        '"errors":[',
                        '{"message":"optional field unavailable"}',
                        ']',
                        '}',
                    ].join(
                        '',
                    ),
                    {
                        status:
                            200,
                    },
                ),
            ]);


        const property =
            result.discovered.find(
                item =>
                    item.path
                    === '$.data.product.name',
            );


        expect(
            property,
        ).toBeDefined();


        expect(
            property?.value,
        ).toBe(
            'Phone',
        );
    },
);


        it(
    'extracts network evidence from the same page hostname',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://www.example.com/product',

                responses: [
                    createResponse(
                        '{"name":"Phone"}',
                        {
                            url:
                                'https://www.example.com/api/product',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.path
                    === '$.name'
                    && property.value
                    === 'Phone',
            ),
        ).toBe(
            true,
        );
    },
);

        it(
    'extracts evidence from a subdomain of the same registrable domain',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://www.example.com/product',

                responses: [
                    createResponse(
                        '{"name":"Phone"}',
                        {
                            url:
                                'https://api.example.com/product',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.path
                    === '$.name',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
    'recognizes multi-label public suffix subdomains as first-party',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://www.example.co.uk/product',

                responses: [
                    createResponse(
                        '{"name":"Phone"}',
                        {
                            url:
                                'https://api.example.co.uk/data',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.value
                    === 'Phone',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
    'does not extract evidence from a confirmed third-party domain',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://www.example.com/product',

                responses: [
                    createResponse(
                        '{"campaign":"tracking-data"}',
                        {
                            url:
                                'https://analytics.tracker.com/collect',
                        },
                    ),
                ],
            });


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);


        it(
    'keeps first-party evidence while ignoring third-party responses',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://shop.example.com/product',

                responses: [

                    createResponse(
                        '{"product":{"name":"Phone"}}',
                        {
                            id:
                                'capture:first-party',

                            sequence:
                                1,

                            url:
                                'https://api.example.com/product',
                        },
                    ),

                    createResponse(
                        '{"campaign":"abc"}',
                        {
                            id:
                                'capture:third-party',

                            sequence:
                                2,

                            url:
                                'https://analytics.other.com/event',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.path
                    === '$.product.name',
            ),
        ).toBe(
            true,
        );


        expect(
            result.discovered.some(
                property =>
                    property.path
                    === '$.campaign',
            ),
        ).toBe(
            false,
        );
    },
);


        it(
    'does not merge separate tenants on a private suffix',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://tenant-a.github.io/page',

                responses: [
                    createResponse(
                        '{"name":"Wrong Tenant"}',
                        {
                            url:
                                'https://tenant-b.github.io/api',
                        },
                    ),
                ],
            });


        expect(
            result.discovered,
        ).toEqual(
            [],
        );
    },
);


        it(
    'keeps responses belonging to the same private-suffix tenant',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://tenant-a.github.io/page',

                responses: [
                    createResponse(
                        '{"name":"Correct Tenant"}',
                        {
                            url:
                                'https://tenant-a.github.io/api',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.value
                    === 'Correct Tenant',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
    'keeps evidence when response-party classification is unknown',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'https://example.com/page',

                responses: [
                    createResponse(
                        '{"name":"Phone"}',
                        {
                            url:
                                'not a valid url',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.value
                    === 'Phone',
            ),
        ).toBe(
            true,
        );
    },
);

        it(
    'treats matching localhost hostnames as first-party',
    () => {

        const extractor =
            new DefaultNetworkDataExtractor();


        const result =
            extractor.extract({
                pageUrl:
                    'http://localhost:3000/page',

                responses: [
                    createResponse(
                        '{"name":"Local Data"}',
                        {
                            url:
                                'http://localhost:8080/api',
                        },
                    ),
                ],
            });


        expect(
            result.discovered.some(
                property =>
                    property.value
                    === 'Local Data',
            ),
        ).toBe(
            true,
        );
    },
);


        it(
            'keeps snippets bounded to fifty characters',
            () => {

                const extractor =
                    new DefaultNetworkDataExtractor();


                const result =
                    extractor.extract([
                        createResponse(
                            JSON.stringify({
                                description:
                                    'x'.repeat(
                                        200,
                                    ),
                            }),
                        ),
                    ]);


                expect(
                    result.discovered[0]
                        ?.snippet
                        ?.length,
                ).toBeLessThanOrEqual(
                    50,
                );
            },
        );
    },
);