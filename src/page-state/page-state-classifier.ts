import { load, type CheerioAPI } from 'cheerio';
import { isTag, type Element } from 'domhandler';
import { ACCESS_CONFIG } from '../config/access.config.js';
import { ChallengeDetector } from '../access-controller/detectors/challenge.detector.js';
import { HttpStatusDetector } from '../access-controller/detectors/http-status.detector.js';
import { RecordDiscoveryService } from '../record-discovery/record-discovery-service.js';
import { createElementPath } from '../record-discovery/structural/relative-path.js';
import type { PageStateClassification, PageStateMetrics, SafePageAction } from './contracts/page-state.js';

const UNSAFE_ACTION_LANGUAGE =
    /\b(?:delete|remove|logout|log\s*out|purchase|buy|pay|subscribe|authorize|grant|permission|consent|agree|verify|login|log\s*in|sign\s*in|upload|adult|age)\b/iu;

const SENSITIVE_PAGE_LANGUAGE =
    /\b(?:age\s+verification|years?\s+of\s+age|date\s+of\s+birth|payment|purchase\s+confirmation|grant\s+permission|authorize|security\s+verification|account\s+verification)\b/iu;

function isHidden($: CheerioAPI, element: Element): boolean {
    const style = $(element).attr('style')?.toLowerCase() ?? '';
    return $(element).attr('hidden') !== undefined
        || $(element).attr('aria-hidden') === 'true'
        || /(?:display\s*:\s*none|visibility\s*:\s*hidden)/u.test(style);
}

function isPeripheralAction(
    $: CheerioAPI,
    element: Element,
): boolean {
    return $(element).closest(
        'nav, footer, aside, [role="navigation"], [role="contentinfo"]',
    ).length > 0;
}


function isSafeGetForm(
    $: CheerioAPI,
    element: Element,
    currentUrl?: string,
): boolean {
    const form = $(element).closest('form').first();

    if (form.length === 0) {
        return false;
    }

    const method =
        (form.attr('method') ?? 'get')
            .trim()
            .toLowerCase();

    // Never auto-submit POST/PUT/etc.
    if (method !== 'get') {
        return false;
    }

    // Never auto-submit forms requiring user-entered/sensitive data.
    const unsafeInputs = form.find(
        [
            'input[type="password"]',
            'input[type="file"]',
            'input[autocomplete="one-time-code"]',
            'input[autocomplete^="cc-"]',
            'textarea',
            'select',
        ].join(','),
    );

    if (unsafeInputs.length > 0) {
        return false;
    }

    let editableInputFound = false;

    form.find('input').each((_, node) => {
        const type =
            ($(node).attr('type') ?? 'text')
                .toLowerCase();

        if (
            type !== 'hidden'
            && type !== 'submit'
            && type !== 'button'
        ) {
            editableInputFound = true;
        }
    });

    if (editableInputFound) {
        return false;
    }

    const action =
        form.attr('action')?.trim();

    if (
        action !== undefined
        && action.length > 0
        && currentUrl !== undefined
    ) {
        try {
            const current =
                new URL(currentUrl);

            const resolved =
                new URL(action, current);

            if (
                resolved.protocol !== 'http:'
                && resolved.protocol !== 'https:'
            ) {
                return false;
            }

            // Automatic form continuation stays on the same origin.
            if (resolved.origin !== current.origin) {
                return false;
            }
        } catch {
            return false;
        }
    }

    return true;
}

function isSafeAction(
    $: CheerioAPI,
    element: Element,
    currentUrl?: string,
): boolean {
    if (
        isHidden($, element)
        || $(element).attr('disabled') !== undefined
        || $(element).attr('aria-disabled') === 'true'
    ) {
        return false;
    }

    const text =
        `${$(element).text()} `
        + `${$(element).attr('value') ?? ''} `
        + `${$(element).attr('aria-label') ?? ''} `
        + `${$(element).attr('title') ?? ''}`;

    const normalizedText =
        text.replace(/\s+/gu, ' ').trim();

    if (UNSAFE_ACTION_LANGUAGE.test(normalizedText)) {
        return false;
    }

    const tag =
        element.name.toLowerCase();

    const insideForm =
        $(element).closest('form').length > 0;

    if (tag === 'button') {
        const type =
            ($(element).attr('type') ?? (
                insideForm
                    ? 'submit'
                    : 'button'
            )).toLowerCase();

        if (type === 'reset') {
            return false;
        }

        if (type === 'submit') {
            return isSafeGetForm(
                $,
                element,
                currentUrl,
            );
        }

        return !insideForm
            || type === 'button';
    }

    if (tag === 'input') {
        const type =
            ($(element).attr('type') ?? '')
                .toLowerCase();

        if (type === 'submit') {
            return isSafeGetForm(
                $,
                element,
                currentUrl,
            );
        }

        return type === 'button'
            && !insideForm;
    }

    if (tag === 'a') {
        const href =
            $(element).attr('href')?.trim();

        if (
            !href
            || href.startsWith('#')
        ) {
            return false;
        }

        try {
            const resolved =
                currentUrl
                    ? new URL(href, currentUrl)
                    : new URL(href);

            return resolved.protocol === 'http:'
                || resolved.protocol === 'https:';
        } catch {
            return false;
        }
    }

    return (
        $(element).attr('role')?.toLowerCase()
        === 'button'
        && !insideForm
    );
}

export class PageStateClassifier {
    private readonly challengeDetector = new ChallengeDetector(ACCESS_CONFIG);
    private readonly httpStatusDetector = new HttpStatusDetector();
    private readonly recordDiscovery = new RecordDiscoveryService();

    async classify(
        html: string,
        currentUrl?: string,
        statusCode = 200,
    ): Promise<PageStateClassification> {
        const $ = load(html);
        const bodyBytes = Buffer.byteLength(html, 'utf8');
        const envelope = {
            requestedUrl: currentUrl ?? 'https://invalid.local/',
            finalUrl: currentUrl ?? 'https://invalid.local/',
            redirects: [], statusCode,
            headers: { 'content-type': 'text/html; charset=utf-8' },
            rawBody: html, bodyBytes, bodyTruncated: false, fetchDurationMs: 0,
        };
        /**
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
                    /(?:display\s*:\s*none|visibility\s*:\s*hidden)/u
                        .test(style)
                ) {
                    $(node).remove();
                }
            },
        );

        const visibleChallengeHtml =
            `<body>${visibleChallengeRoot.html() ?? ''}</body>`;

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
            );
        /*
 * Record evidence used for page-state classification must represent
 * primary page content, not repeated navigation/footer chrome.
 *
 * Peripheral UI can legitimately contain repeated links, but that
 * repetition must not make a small continuation/interstitial page
 * look like a rich content page.
 */
const recordEvidenceRoot =
    $('body').clone();

recordEvidenceRoot.find(
    [
        'nav',
        'footer',
        'aside',
        '[role="navigation"]',
        '[role="contentinfo"]',
    ].join(','),
).remove();

const recordEvidenceHtml =
    `<body>${recordEvidenceRoot.html() ?? ''}</body>`;

const records =
    await this.recordDiscovery.discover({
        html:
            recordEvidenceHtml,

        url:
            currentUrl,
    });
        const allSafeActions:
    SafePageAction[] = [];

const primaryActions:
    SafePageAction[] = [];

$(
    'a[href], button, input[type="button"], input[type="submit"], [role="button"]',
).each((_, node) => {
    if (
        !isTag(node)
        || !isSafeAction(
            $,
            node,
            currentUrl,
        )
    ) {
        return;
    }

    const action:
        SafePageAction = {
            kind:
                'ACTIVATE',

            elementPath:
                createElementPath(node),

            confidence:
                0.92,
        };

    allSafeActions.push(
        action,
    );

    /*
     * Navigation/footer controls are real controls,
     * but they must not compete with the dominant
     * central continuation action.
     */
    if (
        !isPeripheralAction(
            $,
            node,
        )
    ) {
        primaryActions.push(
            action,
        );
    }
});

        const evidenceRoot = $('body').clone();
        evidenceRoot.find('script, style, template, noscript, svg').remove();
        const meaningfulText = evidenceRoot.text().replace(/\s+/gu, ' ').trim();
        const meaningfulTextLength = meaningfulText.length;
        const tags = new Set<string>();
        evidenceRoot.find('*').each((_, node) => { if (isTag(node)) tags.add(node.name.toLowerCase()); });
        const metrics: PageStateMetrics = {
            meaningfulTextLength,
            majorRegionCount: $('main, article, section, [role="main"]').length,
            structuralDiversity: tags.size,
            repeatedCollectionCount: records.collections.length,
            actionableControlCount:
    allSafeActions.length,
        };
        /**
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
                )[0];
        if (signal?.reason === 'CAPTCHA') return { state: 'CAPTCHA', confidence: signal.confidence, safeActions: [], metrics };
        if (signal?.reason === 'LOGIN_REQUIRED') return { state: 'LOGIN_REQUIRED', confidence: signal.confidence, safeActions: [], metrics };
        if (signal?.reason === 'SECURITY_CHALLENGE') return { state: 'SECURITY_CHALLENGE', confidence: signal.confidence, safeActions: [], metrics };
        if (signal?.reason === 'AUTH_REQUIRED') {
    return {
        state: 'LOGIN_REQUIRED',
        confidence: signal.confidence,
        safeActions: [],
        metrics,
    };
}
        if (signal?.reason === 'FORBIDDEN' || signal?.reason === 'ACCOUNT_RESTRICTED'
            || signal?.reason === 'GEO_RESTRICTED' || signal?.reason === 'ROBOTS_RESTRICTED') {
            return { state: 'ACCESS_DENIED', confidence: signal.confidence, safeActions: [], metrics };
        }
        if (signal?.reason === 'SUBSCRIPTION_REQUIRED') {
            return { state: 'OTHER_BLOCKED_STATE', confidence: signal.confidence, safeActions: [], metrics };
        }

        if (visibleChallengeRoot.find('input[type="password"], input[type="file"], input[autocomplete="one-time-code"], input[autocomplete^="cc-"]').length > 0) {
            return { state: 'OTHER_BLOCKED_STATE', confidence: 0.98, safeActions: [], metrics };
        }

        if (
    meaningfulTextLength <= 600
    && primaryActions.length === 1
    && SENSITIVE_PAGE_LANGUAGE.test(
        meaningfulText,
    )
) {
            return { state: 'OTHER_BLOCKED_STATE', confidence: 0.96, safeActions: [], metrics };
        }

        if (
    meaningfulTextLength <= 600
    && tags.size <= 16
    && metrics.majorRegionCount <= 2
    && metrics.repeatedCollectionCount === 0
    && primaryActions.length === 1
) {
    return {
        state:
            'SOFT_INTERSTITIAL',

        confidence:
            0.88,

        safeActions:
            primaryActions,

        metrics,
    };
}
        return { state: 'NORMAL_CONTENT', confidence: 0.9, safeActions: [], metrics };
    }
}
