import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BrowserRenderer, RenderOptions } from '../core/contracts/browser/browser-renderer.js';
import type { RenderedPage } from '../core/contracts/browser/rendered-page.js';
import { BrowserRenderError } from '../core/contracts/browser/browser-render-error.js';
import { PlaywrightRenderer } from '../browser/playwright-renderer.js';
import {
    PagePreviewError,
    PagePreviewService,
} from '../page-preview/page-preview-service.js';

function normalResult(screenshot = Buffer.from('png')): RenderedPage {
    return {
        finalUrl: 'https://example.test/',
        html: '<main><h1>Normal</h1></main>',
        networkResponses: [],
        networkCapture: {} as RenderedPage['networkCapture'],
        pageState: {
            initial: {
                state: 'NORMAL_CONTENT', confidence: 0.9, safeActions: [],
                metrics: { meaningfulTextLength: 6, majorRegionCount: 1, structuralDiversity: 2, repeatedCollectionCount: 0, actionableControlCount: 0 },
            },
            final: {
                state: 'NORMAL_CONTENT', confidence: 0.9, safeActions: [],
                metrics: { meaningfulTextLength: 6, majorRegionCount: 1, structuralDiversity: 2, repeatedCollectionCount: 0, actionableControlCount: 0 },
            },
            continuationAttempts: [],
        },
        screenshot,
    };
}

describe('PagePreviewService', () => {
    it('delegates usable rendering and screenshot capture to BrowserRenderer', async () => {
        const render = vi.fn(
    async (
        _url: string,
        _options?: RenderOptions,
    ) => normalResult(),
);
        const service = new PagePreviewService({ render });
        await expect(service.capture('https://example.test/')).resolves.toEqual(Buffer.from('png'));
        expect(render).toHaveBeenCalledOnce();
        expect(render.mock.calls[0]?.[1]).toMatchObject({
            recoverSoftInterstitial: true,
            maxSoftContinuationActions: 2,
            requireNormalContent: true,
            screenshot: { viewportWidth: 390, viewportHeight: 844 },
        });
    });

    it('caches only a usable normal-content screenshot', async () => {
        const render = vi.fn(async () => normalResult());
        const service = new PagePreviewService({ render });
        await service.capture('https://example.test/');
        await service.capture('https://example.test/');
        expect(render).toHaveBeenCalledOnce();
    });

    it('returns a typed failure and never caches an unrecovered interstitial', async () => {
        const render = vi.fn(async () => {
            throw new BrowserRenderError(
                'PAGE_STATE_BLOCKED',
                'https://example.test/',
                'Rendered page is not usable content: SOFT_INTERSTITIAL.',
            );
        });
        const service = new PagePreviewService({ render });

        for (let attempt = 0; attempt < 2; attempt += 1) {
            await expect(service.capture('https://example.test/')).rejects.toMatchObject({
                name: 'PagePreviewError',
                code: 'UNUSABLE_PAGE_STATE',
            } satisfies Partial<PagePreviewError>);
        }
        expect(render).toHaveBeenCalledTimes(2);
    });
});

describe('PagePreviewService recovery integration', () => {
    let server: Server;
    let baseUrl: string;

    beforeAll(async () => {
        server = createServer((request, response) => {
            response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
            if (request.url === '/soft') {
                response.end(`
                    <html><body><main><p>One step remains.</p>
                    <button type="button" onclick="document.body.innerHTML='<main><article><h1>Final preview content</h1><p>${'Useful content. '.repeat(45)}</p></article></main>'">Enter</button>
                    </main></body></html>
                `);
                return;
            }
            response.end('<main><h1>Fallback</h1></main>');
        });
        await new Promise<void>((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', () => resolve());
        });
        const address = server.address();
        if (address === null || typeof address === 'string') throw new Error('Test server unavailable.');
        baseUrl = `http://127.0.0.1:${address.port}`;
    });

    afterAll(async () => {
        server.closeAllConnections();
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    it('screenshots the recovered final page from the shared renderer session', async () => {
        const actual = new PlaywrightRenderer();
        let observed: RenderedPage | undefined;
        const trackingRenderer: BrowserRenderer = {
            async render(url: string, options?: RenderOptions) {
                observed = await actual.render(url, { ...options, settleTimeMs: 0 });
                return observed;
            },
        };
        const screenshot = await new PagePreviewService(trackingRenderer).capture(`${baseUrl}/soft`);
        expect(observed?.pageState?.initial.state).toBe('SOFT_INTERSTITIAL');
        expect(observed?.pageState?.final.state).toBe('NORMAL_CONTENT');
        expect(observed?.html).toContain('Final preview content');
        expect(screenshot.equals(observed?.screenshot ?? Buffer.alloc(0))).toBe(true);
        expect(screenshot.subarray(1, 4).toString('ascii')).toBe('PNG');
    }, 20_000);
});
