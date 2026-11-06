/**
 * Universal browser-navigation retry policy.
 *
 * IMPORTANT:
 * - no domains
 * - no URL patterns
 * - no website names
 * - no selectors
 * - no access bypassing
 *
 * Only known transient browser transport failures are retryable.
 */

const RETRYABLE_NAVIGATION_ERROR_CODES =
    new Set<string>([
        'ERR_HTTP2_PROTOCOL_ERROR',
        'ERR_QUIC_PROTOCOL_ERROR',
        'ERR_CONNECTION_RESET',
        'ERR_CONNECTION_CLOSED',
        'ERR_CONNECTION_ABORTED',
        'ERR_EMPTY_RESPONSE',
        'ERR_NETWORK_CHANGED',
        'ERR_SOCKET_NOT_CONNECTED',
        'ERR_TIMED_OUT',
    ]);


export function getBrowserNavigationErrorCode(
    error:
        unknown,
): string | undefined {

    const message =
        error instanceof Error
            ? error.message
            : String(
                error
                ?? '',
            );


    const match =
        message.match(
            /net::(ERR_[A-Z0-9_]+)/u,
        );


    return match?.[1];
}


export function isRetryableBrowserNavigationError(
    error:
        unknown,
): boolean {

    const code =
        getBrowserNavigationErrorCode(
            error,
        );


    if (
        code === undefined
    ) {

        return false;
    }


    return RETRYABLE_NAVIGATION_ERROR_CODES.has(
        code,
    );
}
