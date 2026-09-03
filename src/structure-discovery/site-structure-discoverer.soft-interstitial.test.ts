import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PlaywrightRenderer } from '../browser/playwright-renderer.js';
import { SiteStructureDiscoverer } from './site-structure-discoverer.js';

describe('SiteStructureDiscoverer soft-interstitial integration', () => {
    let server: Server;
    let baseUrl: string;

    beforeAll(async () => {
        server = createServer((request, response) => {
            response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
            if (request.url === '/') {
                response.end(`
                    <html><body><main><p>One step remains.</p>
                    <button type="button" onclick="document.body.innerHTML='<header><nav><a href=&quot;/alpha&quot;>Alpha</a><a href=&quot;/beta&quot;>Beta</a><a href=&quot;/gamma&quot;>Gamma</a></nav></header><main><h1>Recovered home</h1><p>${'Useful information. '.repeat(40)}</p></main>'">Enter</button>
                    </main></body></html>
                `);
                return;
            }
            response.end(`<main><h1>${request.url}</h1><p>${'Detail content. '.repeat(40)}</p></main>`);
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

    it('builds structure nodes from recovered normal content', async () => {
        const discoverer = new SiteStructureDiscoverer(
            new PlaywrightRenderer(),
            { maxDepth: 0, maxPages: 1, maxNodes: 20, minConfidence: 0.4 },
        );
        const tree = await discoverer.discover(`${baseUrl}/`);
        expect(tree.nodeCount).toBeGreaterThan(1);
        const labels = JSON.stringify(tree.root.children.map(node => node.label));
        expect(labels).toContain('Alpha');
        expect(labels).toContain('Beta');
        expect(labels).not.toContain('One step remains');
    }, 20_000);
});
