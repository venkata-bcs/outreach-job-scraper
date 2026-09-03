import { describe, expect, it } from 'vitest';
import { PageStateClassifier } from './page-state-classifier.js';

const classifier = new PageStateClassifier();

describe('PageStateClassifier', () => {
    it('keeps meaningful normal content as normal', async () => {
        const result = await classifier.classify(`
            <main><article><h1>Reference</h1><p>${'Useful explanatory content. '.repeat(35)}</p></article></main>
        `, 'https://example.test/');
        expect(result.state).toBe('NORMAL_CONTENT');
        expect(result.safeActions).toHaveLength(0);
    });

    it('classifies a low-content page with one safe dominant action as soft interstitial', async () => {
        const result = await classifier.classify(`
            <main><h1>Welcome</h1><p>One step remains.</p><button type="button">Proceed</button></main>
        `, 'https://example.test/');
        expect(result.state).toBe('SOFT_INTERSTITIAL');
        expect(result.safeActions).toHaveLength(1);
    });

    it('does not offer automatic actions for CAPTCHA evidence', async () => {
        const result = await classifier.classify(`
            <main><div class="g-recaptcha"></div><button type="button">Continue</button></main>
        `, 'https://example.test/');
        expect(result.state).toBe('CAPTCHA');
        expect(result.safeActions).toHaveLength(0);
    });

    it('does not offer automatic actions for a login form', async () => {
        const result = await classifier.classify(`
            <main><form><input type="email"><input type="password"><button type="submit">Sign in</button></form></main>
        `, 'https://example.test/');
        expect(['LOGIN_REQUIRED', 'OTHER_BLOCKED_STATE']).toContain(result.state);
        expect(result.safeActions).toHaveLength(0);
    });

    it('does not offer automatic actions for payment or credential inputs', async () => {
        const result = await classifier.classify(`
            <main><form><input autocomplete="cc-number"><button type="button">Proceed</button></form></main>
        `, 'https://example.test/');
        expect(result.state).toBe('OTHER_BLOCKED_STATE');
        expect(result.safeActions).toHaveLength(0);
    });

    it('does not treat multiple ambiguous controls as a safe continuation', async () => {
        const result = await classifier.classify(`
            <main><p>Choose an option.</p><button type="button">Option A</button><button type="button">Option B</button></main>
        `, 'https://example.test/');
        expect(result.state).toBe('NORMAL_CONTENT');
        expect(result.safeActions).toHaveLength(0);
    });

    it('rejects destructive and sensitive action language', async () => {
        const result = await classifier.classify(`
            <main><p>Account action.</p><button type="button">Delete</button></main>
        `, 'https://example.test/');
        expect(result.state).not.toBe('SOFT_INTERSTITIAL');
        expect(result.safeActions).toHaveLength(0);
    });

    it('classifies an access-denied document status before soft continuation', async () => {
        const result = await classifier.classify(`
            <main><p>Temporary page.</p><button type="button">Proceed</button></main>
        `, 'https://example.test/', 403);
        expect(result.state).toBe('ACCESS_DENIED');
        expect(result.safeActions).toHaveLength(0);
    });
});
