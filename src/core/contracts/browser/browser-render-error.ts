import type {
    PageState,
} from '../../../page-state/contracts/page-state.js';


export type BrowserRenderErrorCode =
    | 'INVALID_OPTIONS'
    | 'BROWSER_LAUNCH_FAILED'
    | 'SESSION_UNAVAILABLE'
    | 'NAVIGATION_FAILED'
    | 'PAGE_STATE_BLOCKED'
    | 'TIMEOUT'
    | 'RENDER_FAILED';


export class BrowserRenderError
extends Error {

    readonly code:
        BrowserRenderErrorCode;

    readonly url:
        string;

    readonly pageState:
        PageState
        | undefined;

    readonly documentStatusCode:
        number
        | undefined;


    constructor(
        code:
            BrowserRenderErrorCode,

        url:
            string,

        message:
            string,

        options?:
            {
                cause?: unknown;

                pageState?:
                    PageState;

                documentStatusCode?:
                    number;
            },
    ) {

        super(
            message,
            {
                cause:
                    options?.cause,
            },
        );


        this.name =
            'BrowserRenderError';


        this.code =
            code;


        this.url =
            url;


        this.pageState =
            options?.pageState;


        this.documentStatusCode =
            options?.documentStatusCode;
    }
}
