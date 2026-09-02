import type {
    ContinuationDiscoveryInput,
    ContinuationDiscoveryResult,
} from './continuation-discovery.js';


export interface ContinuationDiscoverer {

    discover(
        input:
            ContinuationDiscoveryInput,
    ): Promise<ContinuationDiscoveryResult>;
}