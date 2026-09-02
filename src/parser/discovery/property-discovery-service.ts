import type {
    DiscoveredProperty,
} from '../../core/contracts/parser/discovered-property.js';

import type {
    ExtractionWarning,
} from '../../core/contracts/parser/extraction-result.js';

import type {
    DeterministicExtractor,
    ExtractorOutput,
} from '../../core/contracts/parser/extractor.js';

import type {
    PropertyDiscoveryInput,
} from '../../core/contracts/parser/property-discovery-input.js';


/**
 * Runs deterministic property discovery without
 * performing requested-field matching.
 *
 * This service is shared by:
 *
 * 1. ParserOrchestrator
 * 2. Structure UI target analysis
 *
 * Therefore there is only ONE deterministic
 * discovery implementation.
 */
export class PropertyDiscoveryService {

    private readonly extractors:
        readonly DeterministicExtractor[];


    constructor(
        extractors:
            readonly DeterministicExtractor[],
    ) {

        /**
         * Protect the internal extractor registry from
         * caller-side array mutation.
         */
        this.extractors = [
            ...extractors,
        ];
    }


    async discover(
        input:
            PropertyDiscoveryInput,
    ): Promise<ExtractorOutput> {

        const discovered:
            DiscoveredProperty[] = [];


        const warnings:
            ExtractionWarning[] = [];


        /**
         * Sequential execution is intentional.
         *
         * It preserves deterministic ordering across:
         *
         * JSON-LD
         * META
         * MICRODATA
         * DOM
         *
         * Parallelization can be considered later only
         * if profiling demonstrates a real benefit.
         */
        for (
            const extractor
            of this.extractors
        ) {

            if (
                !extractor.supports(
                    input,
                )
            ) {

                continue;
            }


            const output =
                await extractor.extract(
                    input,
                );


            discovered.push(
                ...output.discovered,
            );


            warnings.push(
                ...output.warnings,
            );
        }


        return {

            discovered,

            warnings,
        };
    }
}