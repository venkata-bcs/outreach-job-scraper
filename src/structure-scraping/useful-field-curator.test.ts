import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    DiscoveredProperty,
} from '../core/contracts/parser/discovered-property.js';

import {
    UsefulFieldCurator,
} from './useful-field-curator.js';


function discovered(
    overrides:
        Partial<DiscoveredProperty>
        & Pick<
            DiscoveredProperty,
            | 'key'
            | 'path'
            | 'value'
        >,
): DiscoveredProperty {

    return {

        source:
            'DOM',

        vocabulary:
            'OTHER',

        extractorId:
            'dom',

        ...overrides,
    };
}


describe(
    'UsefulFieldCurator',
    () => {

        it(
            'keeps meaningful valued properties',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'title',

                            path:
                                'title',

                            value:
                                'Example Website',

                            source:
                                'META',

                            extractorId:
                                'meta',
                        }),
                        discovered({
                            key:
                                'heading',

                            path:
                                'main > h1',

                            value:
                                'Welcome to Example',
                        }),
                    ]);


                expect(
                    result.map(
                        item =>
                            item.fieldName,
                    ),
                ).toEqual([
                    'title',
                    'heading',
                ]);
            },
        );


        it(
            'hides empty and empty-like values',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'first',

                            path:
                                '#first',

                            value:
                                '',
                        }),
                        discovered({
                            key:
                                'second',

                            path:
                                '#second',

                            value:
                                'N/A',
                        }),
                        discovered({
                            key:
                                'third',

                            path:
                                '#third',

                            value:
                                'undefined',
                        }),
                    ]);


                expect(
                    result,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'hides mirrored low-value key/value pairs',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'user',

                            path:
                                '#user',

                            value:
                                'user',
                        }),
                    ]);


                expect(
                    result,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'hides technical DOM presentation properties',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'class',

                            path:
                                'body > div',

                            value:
                                'flex items-center',
                        }),
                        discovered({
                            key:
                                'style',

                            path:
                                'body > div',

                            value:
                                'display:block',
                        }),
                    ]);


                expect(
                    result,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'does not advertise giant container text',
            () => {

                const curator =
                    new UsefulFieldCurator({
                        maxStringLength:
                            100,
                    });


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'container',

                            path:
                                '.container',

                            value:
                                'x'.repeat(
                                    101,
                                ),
                        }),
                    ]);


                expect(
                    result,
                ).toEqual(
                    [],
                );
            },
        );


        it(
            'groups repeated occurrences of one field',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'rating',

                            path:
                                '.first-rating',

                            value:
                                4.8,
                        }),
                        discovered({
                            key:
                                'rating',

                            path:
                                '.second-rating',

                            value:
                                4.6,
                        }),
                        discovered({
                            key:
                                'rating',

                            path:
                                '.third-rating',

                            value:
                                4.7,
                        }),
                    ]);


                expect(
                    result,
                ).toHaveLength(
                    1,
                );


                expect(
                    result[0]
                        ?.occurrenceCount,
                ).toBe(
                    3,
                );
            },
        );


        it(
            'suppresses duplicate visible values from multiple evidence sources',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'title',

                            path:
                                'title',

                            value:
                                'Example Website',

                            source:
                                'META',

                            extractorId:
                                'meta',
                        }),
                        discovered({
                            key:
                                'og:title',

                            path:
                                'meta[property="og:title"]',

                            value:
                                'Example Website',

                            source:
                                'META',

                            extractorId:
                                'meta',
                        }),
                    ]);


                expect(
                    result,
                ).toHaveLength(
                    1,
                );
            },
        );


        it(
            'infers supported requested-field types from real values',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const result =
                    curator.curate([
                        discovered({
                            key:
                                'title',

                            path:
                                '#title',

                            value:
                                'Example',
                        }),
                        discovered({
                            key:
                                'count',

                            path:
                                '#count',

                            value:
                                42,
                        }),
                        discovered({
                            key:
                                'available',

                            path:
                                '#available',

                            value:
                                true,
                        }),
                    ]);


                const types =
                    Object.fromEntries(
                        result.map(
                            item => [
                                item.fieldName,
                                item.type,
                            ],
                        ),
                    );


                expect(
                    types.title,
                ).toBe(
                    'string',
                );


                expect(
                    types.count,
                ).toBe(
                    'number',
                );


                expect(
                    types.available,
                ).toBe(
                    'boolean',
                );
            },
        );

        it(
    'hides browser and document configuration metadata',
    () => {

        const curator =
            new UsefulFieldCurator();


        const result =
            curator.curate([
                discovered({
                    key:
                        'viewport',

                    path:
                        'meta[name="viewport"]:eq(0)',

                    value:
                        'width=device-width, initial-scale=1',

                    source:
                        'META',

                    extractorId:
                        'meta',
                }),
            ]);


        expect(
            result,
        ).toEqual(
            [],
        );
    },
);


        it(
            'converts chosen suggestions into RequestedField without manual user input',
            () => {

                const curator =
                    new UsefulFieldCurator();


                const suggestions =
                    curator.curate([
                        discovered({
                            key:
                                'title',

                            path:
                                'title',

                            value:
                                'Example Website',

                            source:
                                'META',

                            extractorId:
                                'meta',
                        }),
                    ]);


                const fields =
                    curator.toRequestedFields(
                        suggestions,
                    );


                expect(
                    fields,
                ).toEqual([
                    {
                        name:
                            'title',

                        type:
                            'string',

                        paths: [
                            'title',
                        ],

                        required:
                            true,
                    },
                ]);
            },
        );
    },
);