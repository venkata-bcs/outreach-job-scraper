import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    createScraperRuntime,
} from './create-scraper-runtime.js';


describe(
    'createScraperRuntime',
    () => {

        it(
            'exports the reusable scraper runtime factory without starting it on import',
            () => {

                expect(
                    typeof createScraperRuntime,
                ).toBe(
                    'function',
                );
            },
        );
    },
);