import type {
    NetworkCaptureSummary,
} from './network-capture-summary.js';

import type {
    NetworkResponse,
} from './network-response.js';

import type {
    PageStateDiagnostics,
} from '../../../page-state/contracts/page-state.js';


export type RenderedPage = {
    /**
     * Final browser URL after redirects
     * and browser-side navigation.
     */
    finalUrl: string;

    /**
     * Complete rendered DOM snapshot.
     */
    html: string;

    /**
     * Rendered document title.
     */
    title?: string;

    /**
     * Browser API/network evidence.
     *
     * Phase 13:
     * xhr + fetch responses only.
     */
    networkResponses:
        NetworkResponse[];

    /**
     * Diagnostics describing what the
     * network collector observed/retained.
     */
    networkCapture:
        NetworkCaptureSummary;

    pageState?:
        PageStateDiagnostics;

    /** Present only when RenderOptions.screenshot was requested. */
    screenshot?:
        Buffer;
};
