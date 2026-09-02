import type {
    RecordDiscoveryResult,
} from './record-discovery.js';


export interface RecordDiscoveryInput {

    /**
     * Rendered HTML.
     *
     * The discoverer receives page evidence only.
     * It must not make domain-specific decisions.
     */
    html:
        string;

    /**
     * Used only as provenance.
     *
     * Detection must never depend on hostname,
     * route name or URL keywords.
     */
    url?:
        string;
}


export interface RecordDiscoverer {

    discover(
        input:
            RecordDiscoveryInput,
    ): Promise<
        RecordDiscoveryResult
    >;
}