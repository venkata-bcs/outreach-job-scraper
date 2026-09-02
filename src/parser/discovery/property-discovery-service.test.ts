import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    DeterministicExtractor,
} from '../../core/contracts/parser/extractor.js';

import type {
    PropertyDiscoveryInput,
} from '../../core/contracts/parser/property-discovery-input.js';

import {
    PropertyDiscoveryService,
} from './property-discovery-service.js';


const INPUT =
    {} as PropertyDiscoveryInput;


describe(
    'PropertyDiscoveryService',
    () => {

        it(
            'runs every supported extractor and aggregates discovered properties',
            async () => {

                const first:
                    DeterministicExtractor = {

                        id:
                            'first',

                        supports:
                            vi.fn()
                                .mockReturnValue(
                                    true,
                                ),

                        extract:
                            vi.fn()
                                .mockResolvedValue({
                                    discovered: [
                                        {
                                            key:
                                                'title',

                                            path:
                                                'title',

                                            value:
                                                'Example',

                                            source:
                                                'META',

                                            vocabulary:
                                                'HTML_META',

                                            extractorId:
                                                'first',
                                        },
                                    ],

                                    warnings:
                                        [],
                                }),
                    };


                const second:
                    DeterministicExtractor = {

                        id:
                            'second',

                        supports:
                            vi.fn()
                                .mockReturnValue(
                                    true,
                                ),

                        extract:
                            vi.fn()
                                .mockResolvedValue({
                                    discovered: [
                                        {
                                            key:
                                                'heading',

                                            path:
                                                'h1',

                                            value:
                                                'Welcome',

                                            source:
                                                'DOM',

                                            vocabulary:
                                                'OTHER',

                                            extractorId:
                                                'second',
                                        },
                                    ],

                                    warnings:
                                        [],
                                }),
                    };


                const service =
                    new PropertyDiscoveryService([
                        first,
                        second,
                    ]);


                const result =
                    await service.discover(
                        INPUT,
                    );


                expect(
                    result.discovered.map(
                        property =>
                            property.key,
                    ),
                ).toEqual([
                    'title',
                    'heading',
                ]);
            },
        );


        it(
            'does not execute unsupported extractors',
            async () => {

                const extractor:
                    DeterministicExtractor = {

                        id:
                            'unsupported',

                        supports:
                            vi.fn()
                                .mockReturnValue(
                                    false,
                                ),

                        extract:
                            vi.fn()
                                .mockResolvedValue({
                                    discovered:
                                        [],

                                    warnings:
                                        [],
                                }),
                    };


                const service =
                    new PropertyDiscoveryService([
                        extractor,
                    ]);


                await service.discover(
                    INPUT,
                );


                expect(
                    extractor.extract,
                ).not.toHaveBeenCalled();
            },
        );


        it(
            'aggregates extraction warnings in deterministic order',
            async () => {

                const first:
                    DeterministicExtractor = {

                        id:
                            'first',

                        supports:
                            () =>
                                true,

                        extract:
                            async () => ({
                                discovered:
                                    [],

                                warnings: [
                                    {
                                        extractorId:
                                            'first',

                                        code:
                                            'FIRST_WARNING',

                                        message:
                                            'First warning.',
                                    },
                                ],
                            }),
                    };


                const second:
                    DeterministicExtractor = {

                        id:
                            'second',

                        supports:
                            () =>
                                true,

                        extract:
                            async () => ({
                                discovered:
                                    [],

                                warnings: [
                                    {
                                        extractorId:
                                            'second',

                                        code:
                                            'SECOND_WARNING',

                                        message:
                                            'Second warning.',
                                    },
                                ],
                            }),
                    };


                const service =
                    new PropertyDiscoveryService([
                        first,
                        second,
                    ]);


                const result =
                    await service.discover(
                        INPUT,
                    );


                expect(
                    result.warnings.map(
                        warning =>
                            warning.code,
                    ),
                ).toEqual([
                    'FIRST_WARNING',
                    'SECOND_WARNING',
                ]);
            },
        );


        it(
            'protects the extractor registry from external array mutation',
            async () => {

                const first:
                    DeterministicExtractor = {

                        id:
                            'first',

                        supports:
                            () =>
                                true,

                        extract:
                            async () => ({
                                discovered:
                                    [],

                                warnings:
                                    [],
                            }),
                    };


                const secondExtract =
                    vi.fn()
                        .mockResolvedValue({
                            discovered:
                                [],

                            warnings:
                                [],
                        });


                const second:
                    DeterministicExtractor = {

                        id:
                            'second',

                        supports:
                            () =>
                                true,

                        extract:
                            secondExtract,
                    };


                const extractors:
                    DeterministicExtractor[] = [
                        first,
                    ];


                const service =
                    new PropertyDiscoveryService(
                        extractors,
                    );


                /**
                 * Mutating the caller-owned registry after
                 * construction must not change the service.
                 */
                extractors.push(
                    second,
                );


                await service.discover(
                    INPUT,
                );


                expect(
                    secondExtract,
                ).not.toHaveBeenCalled();
            },
        );
    },
);