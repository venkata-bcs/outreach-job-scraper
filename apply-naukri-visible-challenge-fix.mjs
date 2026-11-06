import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const classifierPath = path.join(root, 'src', 'page-state', 'page-state-classifier.ts');
const testPath = path.join(root, 'src', 'page-state', 'page-state-classifier.visible-challenge.test.ts');

if (!fs.existsSync(classifierPath)) {
    throw new Error(`Run this from the scraper repo root. Missing: ${classifierPath}`);
}

let source = fs.readFileSync(classifierPath, 'utf8');

const oldAccessBlock = `        const accessSignals = [
            ...this.challengeDetector.detect(envelope),
            ...this.httpStatusDetector.detect(envelope),
        ];`;

const newAccessBlock = `        /**
         * Challenge detection for a rendered browser page must distinguish
         * between ACTIVE/VISIBLE challenge evidence and dormant implementation
         * code bundled into an otherwise normal page.
         *
         * Many production sites preload CAPTCHA/security libraries even when
         * no challenge is being shown. Treating raw <script> text as decisive
         * CAPTCHA evidence creates false positives and blocks valid content.
         *
         * Keep both views:
         * - rawChallengeSignals: useful only as supporting evidence
         * - visibleChallengeSignals: primary evidence for rendered page state
         */
        const rawChallengeSignals =
            this.challengeDetector.detect(
                envelope,
            );

        const visibleChallengeRoot =
            $('body').clone();

        visibleChallengeRoot.find(
            'script, style, template, noscript, svg',
        ).remove();

        visibleChallengeRoot.find(
            '[hidden], [aria-hidden="true"]',
        ).remove();

        visibleChallengeRoot.find('*').each(
            (_, node) => {
                if (!isTag(node)) {
                    return;
                }

                const style =
                    $(node)
                        .attr('style')
                        ?.toLowerCase()
                    ?? '';

                if (
                    /(?:display\\s*:\\s*none|visibility\\s*:\\s*hidden)/u
                        .test(style)
                ) {
                    $(node).remove();
                }
            },
        );

        const visibleChallengeHtml =
            \`<body>\${visibleChallengeRoot.html() ?? ''}</body>\`;

        const visibleChallengeEnvelope = {
            ...envelope,

            rawBody:
                visibleChallengeHtml,

            bodyBytes:
                Buffer.byteLength(
                    visibleChallengeHtml,
                    'utf8',
                ),
        };

        const visibleChallengeSignals =
            this.challengeDetector.detect(
                visibleChallengeEnvelope,
            );

        const httpStatusSignals =
            this.httpStatusDetector.detect(
                envelope,
            );`;

if (!source.includes(oldAccessBlock)) {
    throw new Error(
        'Could not find the expected accessSignals block in page-state-classifier.ts. '
        + 'No files were changed.'
    );
}

source = source.replace(oldAccessBlock, newAccessBlock);

const oldSignalLine =
    `        const signal = [...accessSignals].sort((a, b) => b.confidence - a.confidence)[0];`;

const newSignalBlock = `        /**
         * Raw implementation markers are only allowed to become decisive
         * challenge evidence when the rendered surface itself also looks like
         * a challenge/interstitial.
         *
         * This preserves real script-driven CAPTCHA/security pages while
         * preventing rich normal pages with dormant CAPTCHA libraries from
         * being mislabeled.
         */
        const challengeLikeSurface =
            metrics.repeatedCollectionCount === 0
            && metrics.majorRegionCount <= 2
            && metrics.actionableControlCount <= 8
            && (
                meaningfulTextLength <= 1_600
                || metrics.structuralDiversity <= 18
            );

        const contextualRawChallengeSignals =
            challengeLikeSurface
                ? rawChallengeSignals.filter(
                    signal =>
                        (
                            signal.reason === 'CAPTCHA'
                            || signal.reason === 'SECURITY_CHALLENGE'
                        )
                        && signal.confidence >= 0.95,
                )
                : [];

        const accessSignals = [
            ...visibleChallengeSignals,
            ...contextualRawChallengeSignals,
            ...httpStatusSignals,
        ];

        const signal =
            [...accessSignals]
                .sort(
                    (a, b) =>
                        b.confidence
                        - a.confidence,
                )[0];`;

if (!source.includes(oldSignalLine)) {
    throw new Error(
        'Could not find the expected signal selection line in page-state-classifier.ts. '
        + 'No files were changed.'
    );
}

source = source.replace(oldSignalLine, newSignalBlock);

const testSource = `import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    PageStateClassifier,
} from './page-state-classifier.js';


const classifier =
    new PageStateClassifier();


describe(
    'PageStateClassifier visible challenge evidence',
    () => {

        it(
            'keeps a rich normal page normal when dormant CAPTCHA code exists only in scripts',
            async () => {

                const result =
                    await classifier.classify(
                        \`
                        <html>
                            <body>
                                <main>
                                    <section>
                                        <h1>Browse opportunities</h1>
                                        <p>
                                            \${'Useful normal page content. '.repeat(60)}
                                        </p>

                                        <button type="button">Search</button>
                                        <a href="/one">One</a>
                                        <a href="/two">Two</a>

                                        <article><span>Alpha</span><span>100</span></article>
                                        <article><span>Beta</span><span>200</span></article>
                                        <article><span>Gamma</span><span>300</span></article>
                                    </section>
                                </main>

                                <script>
                                    window.grecaptcha = window.grecaptcha || {};
                                    const dormantCaptchaFeature = 'captcha';
                                </script>
                            </body>
                        </html>
                        \`,
                        'https://example.test/',
                        200,
                    );

                expect(
                    result.state,
                ).toBe(
                    'NORMAL_CONTENT',
                );
            },
        );


        it(
            'keeps a visible CAPTCHA widget classified as CAPTCHA',
            async () => {

                const result =
                    await classifier.classify(
                        \`
                        <main>
                            <p>Please complete the verification.</p>
                            <div class="g-recaptcha"></div>
                        </main>
                        \`,
                        'https://example.test/',
                        200,
                    );

                expect(
                    result.state,
                ).toBe(
                    'CAPTCHA',
                );
            },
        );


        it(
            'keeps a low-content script-driven CAPTCHA page classified as CAPTCHA',
            async () => {

                const result =
                    await classifier.classify(
                        \`
                        <main>
                            <p>Please wait while verification loads.</p>
                        </main>

                        <script>
                            window.grecaptcha = {};
                        </script>
                        \`,
                        'https://example.test/',
                        200,
                    );

                expect(
                    result.state,
                ).toBe(
                    'CAPTCHA',
                );
            },
        );


        it(
            'does not turn a documentation-style mention of captcha inside scripts into a challenge',
            async () => {

                const result =
                    await classifier.classify(
                        \`
                        <main>
                            <article>
                                <h1>Reference</h1>
                                <p>
                                    \${'Detailed explanatory content. '.repeat(70)}
                                </p>
                            </article>
                        </main>

                        <script>
                            const featureName = 'captcha';
                        </script>
                        \`,
                        'https://example.test/',
                        200,
                    );

                expect(
                    result.state,
                ).toBe(
                    'NORMAL_CONTENT',
                );
            },
        );


        it(
            'still blocks a low-content raw security challenge implementation',
            async () => {

                const result =
                    await classifier.classify(
                        \`
                        <main>
                            <p>Checking connection.</p>
                        </main>

                        <script src="/cdn-cgi/challenge-platform/test.js"></script>
                        \`,
                        'https://example.test/',
                        200,
                    );

                expect(
                    result.state,
                ).toBe(
                    'SECURITY_CHALLENGE',
                );
            },
        );
    },
);
`;

fs.writeFileSync(classifierPath, source, 'utf8');
fs.writeFileSync(testPath, testSource, 'utf8');

console.log('[Naukri classifier fix] Patched:', classifierPath);
console.log('[Naukri classifier fix] Created:', testPath);
console.log('[Naukri classifier fix] Done.');
