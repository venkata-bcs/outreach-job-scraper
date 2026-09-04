export type BrowserSessionErrorCode =
    | 'INVALID_SESSION_OPTIONS'
    | 'SESSION_NOT_FOUND'
    | 'SESSION_EXPIRED'
    | 'SESSION_CLOSED'
    | 'SESSION_LIMIT_REACHED'
    | 'SESSION_LAUNCH_FAILED';


export class BrowserSessionError
extends Error {

    constructor(
        readonly code:
            BrowserSessionErrorCode,

        message:
            string,

        options?:
            {
                cause?: unknown;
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
            'BrowserSessionError';
    }
}
