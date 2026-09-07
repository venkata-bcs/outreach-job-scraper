import type {
    BrowserRenderer,
    BrowserSessionNavigationMode,
    RenderOptions,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';


export type BrowserSessionRendererOptions = {
    sessionId:
        string;

    /**
     * The first structure-discovery render can inspect the page exactly
     * as the user left it. Later renders navigate inside the same context.
     */
    firstNavigation?:
        BrowserSessionNavigationMode;
};


/**
 * Binds an existing BrowserRenderer to one retained browser session.
 *
 * This class does not change browser identity, spoof headers, bypass
 * challenges, or auto-submit controls. It only preserves the session
 * that BrowserSessionManager already owns.
 */
export class BrowserSessionRenderer
implements BrowserRenderer {

    private firstRender =
        true;


    constructor(
        private readonly renderer:
            BrowserRenderer,

        private readonly options:
            BrowserSessionRendererOptions,
    ) {

        if (
            options.sessionId.trim()
                .length === 0
        ) {

            throw new Error(
                'BrowserSessionRenderer sessionId is required.',
            );
        }
    }


    async render(
        url:
            string,

        options:
            RenderOptions = {},
    ): Promise<RenderedPage> {

        const navigation =
            this.firstRender
                ? (
                    this.options.firstNavigation
                    ?? 'NAVIGATE'
                )
                : 'NAVIGATE';


        this.firstRender =
            false;


        return this.renderer.render(
            url,
            {
                ...options,

                browserSession: {
                    sessionId:
                        this.options.sessionId,

                    navigation,
                },
            },
        );
    }
}
