import {
    chromium,
    type Browser,
} from 'playwright';


const PREVIEW_WIDTH =
    390;

const PREVIEW_HEIGHT =
    844;

const PREVIEW_SETTLE_MS =
    2_000;

const PREVIEW_NAVIGATION_TIMEOUT_MS =
    30_000;

const MAX_CACHE_ENTRIES =
    50;


/**
 * Generates a non-interactive PNG preview of a page.
 *
 * This service is intentionally separate from
 * SiteStructureDiscoverer and the real scraper pipeline.
 */
export class PagePreviewService {

    private browser:
        Browser | null = null;


    private readonly cache =
        new Map<
            string,
            Buffer
        >();


    async capture(
        inputUrl:
            string,
    ): Promise<Buffer> {

        const url =
            this.normalizeUrl(
                inputUrl,
            );


        const cached =
            this.cache.get(
                url,
            );


        if (
            cached !== undefined
        ) {

            /**
             * Refresh insertion order so the bounded
             * Map behaves like a tiny LRU cache.
             */
            this.cache.delete(
                url,
            );

            this.cache.set(
                url,
                cached,
            );


            return cached;
        }


        const browser =
            await this.getBrowser();


        const context =
            await browser.newContext({
                viewport: {
                    width:
                        PREVIEW_WIDTH,

                    height:
                        PREVIEW_HEIGHT,
                },

                deviceScaleFactor:
                    1,
            });


        try {

            const page =
                await context.newPage();


            page.on(
                'dialog',
                dialog => {

                    void dialog.dismiss();
                },
            );


            await page.goto(
                url,
                {
                    waitUntil:
                        'domcontentloaded',

                    timeout:
                        PREVIEW_NAVIGATION_TIMEOUT_MS,
                },
            );


            await page.waitForTimeout(
                PREVIEW_SETTLE_MS,
            );


            const screenshot =
                await page.screenshot({
                    type:
                        'png',

                    fullPage:
                        false,

                    animations:
                        'disabled',

                    caret:
                        'hide',
                });


            this.storeCache(
                url,
                screenshot,
            );


            return screenshot;

        } finally {

            await context.close();
        }
    }


    async close():
        Promise<void> {

        const browser =
            this.browser;


        this.browser =
            null;

        this.cache.clear();


        if (
            browser !== null
            && browser.isConnected()
        ) {

            await browser.close();
        }
    }


    private async getBrowser():
        Promise<Browser> {

        if (
            this.browser !== null
            && this.browser.isConnected()
        ) {

            return this.browser;
        }


        this.browser =
            await chromium.launch({
                headless:
                    true,
            });


        return this.browser;
    }


    private normalizeUrl(
        value:
            string,
    ): string {

        const trimmed =
            value.trim();


        if (
            trimmed.length === 0
        ) {

            throw new Error(
                'Preview URL is required.',
            );
        }


        if (
            trimmed.length > 4_096
        ) {

            throw new Error(
                'Preview URL is too long.',
            );
        }


        const parsed =
            new URL(
                trimmed,
            );


        if (
            parsed.protocol !== 'http:'
            && parsed.protocol !== 'https:'
        ) {

            throw new Error(
                'Preview URL must use HTTP or HTTPS.',
            );
        }


        parsed.hash =
            '';


        return parsed.toString();
    }


    private storeCache(
        url:
            string,

        image:
            Buffer,
    ): void {

        this.cache.set(
            url,
            image,
        );


        while (
            this.cache.size
            > MAX_CACHE_ENTRIES
        ) {

            const oldest =
                this.cache
                    .keys()
                    .next()
                    .value;


            if (
                oldest === undefined
            ) {

                break;
            }


            this.cache.delete(
                oldest,
            );
        }
    }
}