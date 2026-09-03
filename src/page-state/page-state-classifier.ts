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

function isSafeAction($: CheerioAPI, element: Element, currentUrl?: string): boolean {
    if (isHidden($, element)
        || $(element).attr('disabled') !== undefined
        || $(element).attr('aria-disabled') === 'true'
        || $(element).closest('form').length > 0) return false;

    const text = `${$(element).text()} ${$(element).attr('aria-label') ?? ''} ${$(element).attr('title') ?? ''}`
        .replace(/\s+/gu, ' ').trim();
    if (UNSAFE_ACTION_LANGUAGE.test(text)) return false;

    const tag = element.name.toLowerCase();
    if (tag === 'button') {
        const type = $(element).attr('type')?.toLowerCase();
        return type !== 'submit' && type !== 'reset';
    }
    if (tag === 'input') return $(element).attr('type')?.toLowerCase() === 'button';
    if (tag === 'a') {
        const href = $(element).attr('href')?.trim();
        if (!href || href.startsWith('#')) return false;
        try {
            const resolved = currentUrl ? new URL(href, currentUrl) : new URL(href);
            return resolved.protocol === 'http:' || resolved.protocol === 'https:';
        } catch { return false; }
    }
    return $(element).attr('role')?.toLowerCase() === 'button';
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
        const accessSignals = [
            ...this.challengeDetector.detect(envelope),
            ...this.httpStatusDetector.detect(envelope),
        ];
        const records = await this.recordDiscovery.discover({ html, url: currentUrl });
        const actions: SafePageAction[] = [];

        $('a[href], button, input[type="button"], [role="button"]').each((_, node) => {
            if (!isTag(node) || !isSafeAction($, node, currentUrl)) return;
            actions.push({ kind: 'ACTIVATE', elementPath: createElementPath(node), confidence: 0.92 });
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
            actionableControlCount: actions.length,
        };
        const signal = [...accessSignals].sort((a, b) => b.confidence - a.confidence)[0];
        if (signal?.reason === 'CAPTCHA') return { state: 'CAPTCHA', confidence: signal.confidence, safeActions: [], metrics };
        if (signal?.reason === 'LOGIN_REQUIRED') return { state: 'LOGIN_REQUIRED', confidence: signal.confidence, safeActions: [], metrics };
        if (signal?.reason === 'SECURITY_CHALLENGE') return { state: 'SECURITY_CHALLENGE', confidence: signal.confidence, safeActions: [], metrics };
        if (signal?.reason === 'AUTH_REQUIRED' || signal?.reason === 'LOGIN_REQUIRED') {
            return { state: 'LOGIN_REQUIRED', confidence: signal.confidence, safeActions: [], metrics };
        }
        if (signal?.reason === 'FORBIDDEN' || signal?.reason === 'ACCOUNT_RESTRICTED'
            || signal?.reason === 'GEO_RESTRICTED' || signal?.reason === 'ROBOTS_RESTRICTED') {
            return { state: 'ACCESS_DENIED', confidence: signal.confidence, safeActions: [], metrics };
        }
        if (signal?.reason === 'SUBSCRIPTION_REQUIRED') {
            return { state: 'OTHER_BLOCKED_STATE', confidence: signal.confidence, safeActions: [], metrics };
        }

        if ($('input[type="password"], input[type="file"], input[autocomplete="one-time-code"], input[autocomplete^="cc-"]').length > 0) {
            return { state: 'OTHER_BLOCKED_STATE', confidence: 0.98, safeActions: [], metrics };
        }

        if (meaningfulTextLength <= 600 && actions.length === 1
            && SENSITIVE_PAGE_LANGUAGE.test(meaningfulText)) {
            return { state: 'OTHER_BLOCKED_STATE', confidence: 0.96, safeActions: [], metrics };
        }

        if (meaningfulTextLength <= 600 && tags.size <= 16 && metrics.majorRegionCount <= 2
            && metrics.repeatedCollectionCount === 0 && actions.length === 1) {
            return { state: 'SOFT_INTERSTITIAL', confidence: 0.88, safeActions: actions, metrics };
        }
        return { state: 'NORMAL_CONTENT', confidence: 0.9, safeActions: [], metrics };
    }
}
