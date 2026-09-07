import {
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
                        `
                        <html>
                            <body>
                                <main>
                                    <section>
                                        <h1>Browse opportunities</h1>
                                        <p>
                                            ${'Useful normal page content. '.repeat(60)}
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
                        `,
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
                        `
                        <main>
                            <p>Please complete the verification.</p>
                            <div class="g-recaptcha"></div>
                        </main>
                        `,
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
                        `
                        <main>
                            <p>Please wait while verification loads.</p>
                        </main>

                        <script>
                            window.grecaptcha.render = function () {};
                        </script>
                        `,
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
                        `
                        <main>
                            <article>
                                <h1>Reference</h1>
                                <p>
                                    ${'Detailed explanatory content. '.repeat(70)}
                                </p>
                            </article>
                        </main>

                        <script>
                            const featureName = 'captcha';
                        </script>
                        `,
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
                        `
                        <main>
                            <p>Checking connection.</p>
                        </main>

                        <script src="/cdn-cgi/challenge-platform/test.js"></script>
                        `,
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
