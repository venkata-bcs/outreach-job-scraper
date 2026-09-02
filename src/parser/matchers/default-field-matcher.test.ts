import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    DiscoveredProperty,
} from '../../core/contracts/parser/discovered-property.js';

import type {
    RequestedField,
} from '../../core/contracts/scrape-job.js';

import {
    DefaultFieldMatcher,
} from './default-field-matcher.js';


function discovered(
    overrides:
        Partial<DiscoveredProperty>
        & Pick<
            DiscoveredProperty,
            'key'
            | 'path'
            | 'value'
        >,
): DiscoveredProperty {

    return {

        source:
            'JSON_LD',

        vocabulary:
            'SCHEMA_ORG',

        extractorId:
            'json-ld',

        ...overrides,
    };
}


function requested(
    overrides:
        Partial<RequestedField>
        & Pick<
            RequestedField,
            'name'
        >,
): RequestedField {

    return {

        type:
            'string',

        ...overrides,
    };
}


describe(
    'DefaultFieldMatcher',
    () => {

        it(
            'gives explicit path matches highest confidence',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({

                                name:
                                    'productPrice',

                                type:
                                    'number',

                                paths: [
                                    '$.offers.price',
                                ],
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'price',

                                path:
                                    '$.offers.price',

                                value:
                                    24999,
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0],
                ).toEqual(
                    expect.objectContaining({

                        field:
                            'productPrice',

                        value:
                            24999,

                        confidence:
                            1,
                    }),
                );
            },
        );


                it(
            'matches a composite requested field using structural context',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'sellerName',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.seller.name',

                                value:
                                    'Acme',

                                contextSegments: [
                                    'data',
                                    'seller',
                                ],
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0],
                ).toEqual(
                    expect.objectContaining({

                        field:
                            'sellerName',

                        value:
                            'Acme',

                        confidence:
                            0.93,
                    }),
                );
            },
        );        

                it(
            'rejects a contextual composite when the semantic owner does not match',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'sellerName',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.author.name',

                                value:
                                    'Jane',

                                contextSegments: [
                                    'data',
                                    'author',
                                ],
                            }),
                        ],
                    );


                expect(
                    result,
                ).toEqual(
                    [],
                );
            },
        );


                it(
            'uses structural context to disambiguate identical generic keys',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'authorName',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.seller.name',

                                value:
                                    'Acme',

                                contextSegments: [
                                    'data',
                                    'seller',
                                ],
                            }),

                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.author.name',

                                value:
                                    'Jane',

                                contextSegments: [
                                    'data',
                                    'author',
                                ],
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0],
                ).toEqual(
                    expect.objectContaining({

                        field:
                            'authorName',

                        value:
                            'Jane',

                        confidence:
                            0.93,
                    }),
                );
            },
        );


                it(
            'supports snake case requested fields in contextual matching',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'seller_name',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.seller.name',

                                value:
                                    'Acme',

                                contextSegments: [
                                    'data',
                                    'seller',
                                ],
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    0.93,
                );
            },
        );


                it(
            'does not apply contextual inference to a single-token requested field',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'name',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.seller.name',

                                value:
                                    'Acme',

                                contextSegments: [
                                    'data',
                                    'seller',
                                ],
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                /**
                 * Existing exact-name behavior must
                 * remain stronger and unchanged.
                 */
                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    0.98,
                );
            },
        );


                it(
            'requires contextual tokens to match the nearest semantic ancestry suffix',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'sellerName',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.seller.profile.name',

                                value:
                                    'Profile Name',

                                contextSegments: [
                                    'seller',
                                    'profile',
                                ],
                            }),
                        ],
                    );


                /**
                 * "seller" exists somewhere in the
                 * ancestry, but it is not the nearest
                 * semantic owner of "name".
                 */
                expect(
                    result,
                ).toEqual(
                    [],
                );
            },
        );


                it(
            'keeps exact-name matches stronger than contextual composite matches',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'sellerName',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'sellerName',

                                path:
                                    '$.sellerName',

                                value:
                                    'Direct Seller',
                            }),

                            discovered({

                                key:
                                    'name',

                                path:
                                    '$.data.seller.name',

                                value:
                                    'Context Seller',

                                contextSegments: [
                                    'data',
                                    'seller',
                                ],
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    2,
                );


                const exactCandidate =
                    result.find(
                        candidate =>
                            candidate.value
                            === 'Direct Seller',
                    );


                const contextualCandidate =
                    result.find(
                        candidate =>
                            candidate.value
                            === 'Context Seller',
                    );


                expect(
                    exactCandidate
                        ?.confidence,
                ).toBe(
                    0.98,
                );


                expect(
                    contextualCandidate
                        ?.confidence,
                ).toBe(
                    0.93,
                );


                expect(
                    exactCandidate!
                        .confidence,
                ).toBeGreaterThan(
                    contextualCandidate!
                        .confidence,
                );
            },
        );


        it(
            'treats paths with and without the JSON root prefix as equivalent',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({

                                name:
                                    'price',

                                paths: [
                                    'offers.price',
                                ],
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'unrelatedKey',

                                path:
                                    '$.offers.price',

                                value:
                                    '24999',
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    1,
                );
            },
        );


        it(
            'matches an exact requested field name',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'price',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'price',

                                path:
                                    '$.price',

                                value:
                                    500,
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    0.98,
                );
            },
        );


        it(
            'matches an explicit alias case-insensitively',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({

                                name:
                                    'businessName',

                                aliases: [
                                    'name',
                                ],
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'NAME',

                                path:
                                    '$.name',

                                value:
                                    'Acme',
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0],
                ).toEqual(
                    expect.objectContaining({

                        field:
                            'businessName',

                        value:
                            'Acme',

                        confidence:
                            0.95,
                    }),
                );
            },
        );


        it(
            'matches normalized field names',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'jobTitle',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'job_title',

                                path:
                                    '$.job_title',

                                value:
                                    'Backend Developer',
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    0.90,
                );
            },
        );


        it(
            'matches a conservative synonym',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'headline',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'title',

                                path:
                                    '$.title',

                                value:
                                    'Breaking News',
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    0.85,
                );
            },
        );


        it(
            'returns all matching properties as candidates',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'price',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'price',

                                path:
                                    '$.offers.price',

                                value:
                                    999,
                            }),

                            discovered({

                                key:
                                    'price',

                                path:
                                    '[itemscope]:eq(0) '
                                    + '[itemprop="price"]:eq(0)',

                                value:
                                    '999',

                                source:
                                    'MICRODATA',

                                extractorId:
                                    'microdata',
                            }),
                        ],
                    );


                expect(
                    result,
                ).toHaveLength(
                    2,
                );


                expect(
                    result.every(
                        candidate =>
                            candidate.field
                            === 'price',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'uses only the highest priority rule for one property',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({

                                name:
                                    'price',

                                aliases: [
                                    'price',
                                ],

                                paths: [
                                    '$.offers.price',
                                ],
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'price',

                                path:
                                    '$.offers.price',

                                value:
                                    499,
                            }),
                        ],
                    );


                /**
                 * This property technically matches:
                 *
                 * path
                 * exact name
                 * alias
                 * normalized name
                 *
                 * It must still produce only ONE
                 * candidate using the strongest rule.
                 */
                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.confidence,
                ).toBe(
                    1,
                );
            },
        );


        it(
            'preserves discovered provenance in FieldEvidence',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                const result =
                    matcher.match(

                        [
                            requested({
                                name:
                                    'title',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'title',

                                path:
                                    'meta[property="og:title"]:eq(0)',

                                value:
                                    'Example Product',

                                source:
                                    'META',

                                vocabulary:
                                    'OPEN_GRAPH',

                                extractorId:
                                    'meta',

                                snippet:
                                    'Example Product',
                            }),
                        ],
                    );


                expect(
                    result[0]
                        ?.evidence,
                ).toEqual({

                    extractorId:
                        'meta',

                    source:
                        'META',

                    vocabulary:
                        'OPEN_GRAPH',

                    location:
                        'meta[property="og:title"]:eq(0)',

                    snippet:
                        'Example Product',
                });
            },
        );


        it(
            'returns an empty array when there are no matches or inputs are empty',
            () => {

                const matcher =
                    new DefaultFieldMatcher();


                expect(
                    matcher.match(
                        [],
                        [],
                    ),
                ).toEqual(
                    [],
                );


                expect(
                    matcher.match(

                        [
                            requested({
                                name:
                                    'salary',
                            }),
                        ],

                        [
                            discovered({

                                key:
                                    'author',

                                path:
                                    '$.author',

                                value:
                                    'Jane Doe',
                            }),
                        ],
                    ),
                ).toEqual(
                    [],
                );
            },
        );
    },
);