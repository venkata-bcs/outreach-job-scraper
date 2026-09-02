import type {
    DiscoveredProperty,
} from './discovered-property.js';

import type {
    ExtractionWarning,
} from './extraction-result.js';

import type {
    PropertyDiscoveryInput,
} from './property-discovery-input.js';


export type ExtractorOutput = {

    discovered:
        DiscoveredProperty[];

    warnings:
        ExtractionWarning[];
};


export interface DeterministicExtractor {

    readonly id:
        string;

    supports(
        input:
            PropertyDiscoveryInput,
    ): boolean;

    extract(
        input:
            PropertyDiscoveryInput,
    ): Promise<ExtractorOutput>;
}