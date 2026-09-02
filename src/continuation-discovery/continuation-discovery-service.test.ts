import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    ContinuationDiscoverer,
} from './contracts/continuation-discoverer.js';

import {
    ContinuationDiscoveryService,
} from './continuation-discovery-service.js';


describe(
    'ContinuationDiscoveryService',
    () => {

        it(
            'merges standard relation and ordinal evidence for the same action',
            async () => {

                const service =
                    new ContinuationDiscoveryService();


                const result =
                    await service.discover({
                        html: `
                            <main>

                                <nav>

                                    <span>
                                        <a href="/state-1">
                                            1
                                        </a>
                                    </span>

                                    <span
                                        aria-current="page"
                                    >
                                        2
                                    </span>

                                    <span>
                                        <a
                                            href="/state-3"
                                            rel="next"
                                        >
                                            3
                                        </a>
                                    </span>

                                    <span>
                                        <a href="/state-4">
                                            4
                                        </a>
                                    </span>

                                </nav>

                            </main>
                        `,

                        currentUrl:
                            'https://example.test/root',
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );


                const candidate =
                    result.candidates[0];


                if (
                    candidate?.action.kind
                    !== 'NAVIGATE'
                ) {

                    throw new Error(
                        'Expected navigation candidate.',
                    );
                }


                expect(
                    candidate.action.href,
                ).toBe(
                    '/state-3',
                );


                expect(
                    candidate.confidence,
                ).toBe(
                    1,
                );


                expect(
                    candidate.evidence.some(
                        evidence =>
                            evidence.type
                            === 'STANDARD_RELATION',
                    ),
                ).toBe(
                    true,
                );


                expect(
                    candidate.evidence.some(
                        evidence =>
                            evidence.type
                            === 'STRUCTURAL_SEQUENCE',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'keeps different action elements separate even when destinations match',
            async () => {

                const service =
                    new ContinuationDiscoveryService();


                const result =
                    await service.discover({
                        html: `
                            <main>

                                <a
                                    rel="next"
                                    href="/same-target"
                                >
                                    Alpha
                                </a>


                                <nav>

                                    <span>
                                        <a href="/one">
                                            1
                                        </a>
                                    </span>

                                    <span
                                        aria-current="page"
                                    >
                                        2
                                    </span>

                                    <span>
                                        <a href="/same-target">
                                            3
                                        </a>
                                    </span>

                                </nav>

                            </main>
                        `,
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    2,
                );


                expect(
                    result.candidates.every(
                        candidate =>
                            candidate.action.kind
                            === 'NAVIGATE',
                    ),
                ).toBe(
                    true,
                );
            },
        );


        it(
            'orders candidates by confidence',
            async () => {

                const weakDetector:
                    ContinuationDiscoverer = {

                    async discover() {

                        return {
                            candidates: [
                                {
                                    candidateId:
                                        'weak',

                                    action: {
                                        kind:
                                            'ACTIVATE',

                                        elementPath:
                                            'html > body > button:nth-of-type(1)',
                                    },

                                    evidence: [
                                        {
                                            type:
                                                'STRUCTURAL_SEQUENCE',

                                            signal:
                                                'WEAK_SIGNAL',

                                            confidence:
                                                0.5,
                                        },
                                    ],

                                    confidence:
                                        0.5,
                                },
                            ],
                        };
                    },
                };


                const strongDetector:
                    ContinuationDiscoverer = {

                    async discover() {

                        return {
                            candidates: [
                                {
                                    candidateId:
                                        'strong',

                                    action: {
                                        kind:
                                            'ACTIVATE',

                                        elementPath:
                                            'html > body > button:nth-of-type(2)',
                                    },

                                    evidence: [
                                        {
                                            type:
                                                'STRUCTURAL_SEQUENCE',

                                            signal:
                                                'STRONG_SIGNAL',

                                            confidence:
                                                0.9,
                                        },
                                    ],

                                    confidence:
                                        0.9,
                                },
                            ],
                        };
                    },
                };


                const service =
                    new ContinuationDiscoveryService([
                        weakDetector,
                        strongDetector,
                    ]);


                const result =
                    await service.discover({
                        html:
                            '<main></main>',
                    });


                expect(
                    result.candidates.map(
                        candidate =>
                            candidate.candidateId,
                    ),
                ).toEqual([
                    'strong',
                    'weak',
                ]);
            },
        );


        it(
            'deduplicates repeated evidence from multiple detectors',
            async () => {

                const first:
                    ContinuationDiscoverer = {

                    async discover() {

                        return {
                            candidates: [
                                {
                                    candidateId:
                                        'first',

                                    action: {
                                        kind:
                                            'ACTIVATE',

                                        elementPath:
                                            'html > body > button:nth-of-type(1)',
                                    },

                                    evidence: [
                                        {
                                            type:
                                                'STRUCTURAL_SEQUENCE',

                                            signal:
                                                'SAME_SIGNAL',

                                            confidence:
                                                0.7,
                                        },
                                    ],

                                    confidence:
                                        0.7,
                                },
                            ],
                        };
                    },
                };


                const second:
                    ContinuationDiscoverer = {

                    async discover() {

                        return {
                            candidates: [
                                {
                                    candidateId:
                                        'second',

                                    action: {
                                        kind:
                                            'ACTIVATE',

                                        elementPath:
                                            'html > body > button:nth-of-type(1)',
                                    },

                                    evidence: [
                                        {
                                            type:
                                                'STRUCTURAL_SEQUENCE',

                                            signal:
                                                'SAME_SIGNAL',

                                            confidence:
                                                0.9,
                                        },
                                    ],

                                    confidence:
                                        0.9,
                                },
                            ],
                        };
                    },
                };


                const service =
                    new ContinuationDiscoveryService([
                        first,
                        second,
                    ]);


                const result =
                    await service.discover({
                        html:
                            '<main></main>',
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    1,
                );


                expect(
                    result.candidates[0]
                        ?.evidence,
                ).toEqual([
                    {
                        type:
                            'STRUCTURAL_SEQUENCE',

                        signal:
                            'SAME_SIGNAL',

                        confidence:
                            0.9,
                    },
                ]);


                expect(
                    result.candidates[0]
                        ?.confidence,
                ).toBe(
                    0.9,
                );
            },
        );


        it(
            'keeps scroll actions for different containers separate',
            async () => {

                const detector:
                    ContinuationDiscoverer = {

                    async discover() {

                        return {
                            candidates: [
                                {
                                    candidateId:
                                        'scroll-a',

                                    action: {
                                        kind:
                                            'SCROLL_FORWARD',

                                        containerPath:
                                            'html > body > main:nth-of-type(1)',
                                    },

                                    evidence:
                                        [],

                                    confidence:
                                        0.6,
                                },

                                {
                                    candidateId:
                                        'scroll-b',

                                    action: {
                                        kind:
                                            'SCROLL_FORWARD',

                                        containerPath:
                                            'html > body > aside:nth-of-type(1)',
                                    },

                                    evidence:
                                        [],

                                    confidence:
                                        0.6,
                                },
                            ],
                        };
                    },
                };


                const service =
                    new ContinuationDiscoveryService([
                        detector,
                    ]);


                const result =
                    await service.discover({
                        html:
                            '<main></main>',
                    });


                expect(
                    result.candidates,
                ).toHaveLength(
                    2,
                );
            },
        );
    },
);