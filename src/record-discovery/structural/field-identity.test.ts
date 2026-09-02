import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    createKeyValueFieldKey,
    normalizeFieldLabelIdentity,
} from './field-identity.js';


describe(
    'field identity',
    () => {

        it(
            'normalizes case and whitespace deterministically',
            () => {

                expect(
                    normalizeFieldLabelIdentity(
                        '  Alpha   Mode  ',
                    ),
                ).toBe(
                    'alpha mode',
                );


                expect(
                    createKeyValueFieldKey(
                        'ALPHA MODE',
                    ),
                ).toBe(
                    createKeyValueFieldKey(
                        ' alpha   mode ',
                    ),
                );
            },
        );


        it(
            'normalizes conservative punctuation spacing',
            () => {

                expect(
                    createKeyValueFieldKey(
                        'Alpha / Beta',
                    ),
                ).toBe(
                    createKeyValueFieldKey(
                        'Alpha/Beta',
                    ),
                );


                expect(
                    createKeyValueFieldKey(
                        'Gamma:',
                    ),
                ).toBe(
                    createKeyValueFieldKey(
                        'Gamma',
                    ),
                );
            },
        );


        it(
            'keeps different observed labels distinct',
            () => {

                expect(
                    createKeyValueFieldKey(
                        'Alpha Mode',
                    ),
                ).not.toBe(
                    createKeyValueFieldKey(
                        'Alpha Level',
                    ),
                );
            },
        );


        it(
            'rejects empty labels',
            () => {

                expect(
                    () =>
                        createKeyValueFieldKey(
                            '   ',
                        ),
                ).toThrow(
                    'Cannot create field identity from an empty label.',
                );
            },
        );
    },
);