import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';

import type {
    BrowserSessionManager,
} from '../browser-session/browser-session-manager.js';

import type {
    RenderedPage,
} from '../core/contracts/browser/rendered-page.js';

import type {
    FetchEnvelope,
} from '../core/contracts/fetch-envelope.js';

import type {
    PropertyDiscoveryInput,
} from '../core/contracts/parser/property-discovery-input.js';

import {
    JsonLdExtractor,
} from '../parser/extractors/json-ld.extractor.js';

import {
    MetaExtractor,
} from '../parser/extractors/meta.extractor.js';

import {
    MicrodataExtractor,
} from '../parser/extractors/microdata.extractor.js';

import {
    DomExtractor,
} from '../parser/extractors/dom.extractor.js';

import {
    PropertyDiscoveryService,
} from '../parser/discovery/property-discovery-service.js';

import {
    UsefulFieldCurator,
    type UsefulFieldSuggestion,
} from './useful-field-curator.js';

import {
    RecordDiscoveryService,
} from '../record-discovery/record-discovery-service.js';

import {
    CollectionQualityRanker,
    type RankedCollectionCandidate,
} from '../record-discovery/quality/collection-quality-ranker.js';

import {
    CollectionRedundancySuppressor,
} from '../record-discovery/quality/collection-redundancy-suppressor.js';

import type {
    CollectionCandidate,
    RecordFieldCandidate,
} from '../record-discovery/contracts/record-discovery.js';

import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';

import {
    buildTargetRecordRows,
    type TargetRecordRow,
} from './target-record-row.js';

import type {
    FieldSemanticInterpreter,
} from '../semantic-field/contracts/field-semantic-interpreter.js';

import {
    createSemanticFieldCandidates,
} from '../semantic-field/create-semantic-field-candidates.js';


export type TargetAnalysisInput = {

    nodeId:
        string;

    label:
        string;

    url:
        string;

    /**
     * Optional retained interactive browser session.
     *
     * When present, target analysis MUST reuse that exact BrowserContext.
     * The service never creates a second interactive session.
     */
    browserSessionId?:
        string;

    /**
     * Developer-only diagnostics switch.
     *
     * Normal callers should omit this. When enabled the
     * result may include bounded technical record evidence.
     */
    debug?:
        boolean;
};


export type TargetAnalysisSuggestion =
    UsefulFieldSuggestion
    & {
        aiRecommendation?:
            string;

        description?:
            string;

        /**
         * Confidence in semantic interpretation.
         * Separate from extraction confidence.
         */
        aiConfidence?:
            number;

        recordFieldKey?:
            string;

        recordCoverage?:
            number;

        recordSource?:
            string;

        recordInteraction?:
            string;

        representativeValues?:
            readonly string[];
    };


export type TargetSemanticStatus =
    | 'DISABLED'
    | 'SUCCESS'
    | 'PARTIAL'
    | 'FAILED';


export type TargetRecordAnalysis = {

    collectionDetected:
        boolean;

    /**
     * REAL selected collection size.
     * Never derived from representative preview samples.
     */
    recordCount:
        number;

    schemaFieldCount:
        number;

    collectionScore?:
        number;

    contentEvidenceRatio?:
        number;

    structuredEvidenceRatio?:
        number;

    averageSchemaCoverage?:
        number;

    representativeSampleCount:
        number;

    suppressedCollectionCount:
        number;

    selectedCollectionId?:
        string;
};


export type TargetDeveloperFieldDiagnostics = {

    technicalFieldKey:
        string;

    label?:
        string;

    relativePath:
        string;

    occurrenceCount:
        number;

    coverage:
        number;

    sources:
        readonly string[];

    interactions:
        readonly string[];

    representativeValues:
        readonly string[];
};


export type TargetDeveloperRecordDiagnostics = {

    index:
        number;

    recordId:
        string;

    rootPath:
        string;

    fieldCount:
        number;

    confidence:
        number;

    fields:
        readonly {
            technicalFieldKey:
                string;

            label?:
                string;

            value:
                string;

            relativePath:
                string;

            source:
                string;

            interaction?:
                string;

            confidence:
                number;
        }[];
};


export type TargetDeveloperDiagnostics = {

    selectedCollection: {
        id:
            string;

        parentPath:
            string;

        recordCount:
            number;

        schemaFieldCount:
            number;

        quality:
            number;

        confidence:
            number;
    } | null;

    records:
        readonly TargetDeveloperRecordDiagnostics[];

    fields:
        readonly TargetDeveloperFieldDiagnostics[];

    suppressedCollections:
        readonly {
            collectionId:
                string;

            retainedCollectionId:
                string;

            reason:
                string;

            recordCount:
                number;

            schemaFieldCount:
                number;

            quality:
                number;
        }[];
};


export type TargetAnalysisResult = {

    target: {

        nodeId:
            string;

        label:
            string;

        url:
            string;
    };

    finalUrl:
        string;

    discoveredCount:
        number;

    suggestionCount:
        number;

    warningCount:
        number;

    semanticStatus:
        TargetSemanticStatus;

    /**
     * Lightweight deterministic record summary that is safe
     * for the normal commercial UI.
     */
    recordAnalysis:
        TargetRecordAnalysis;

    /**
     * REAL rows from the selected deterministic record collection.
     *
     * These are not representative values.
     * They are used by CSV export to emit one row per detected record.
     */
    recordRows:
        TargetRecordRow[];

    /**
     * Technical evidence is returned only when input.debug
     * is explicitly true.
     */
    developerDiagnostics?:
        TargetDeveloperDiagnostics;

    suggestions:
        TargetAnalysisSuggestion[];
};


export type TargetAnalysisOptions = {

    settleTimeMs?:
        number;

    semanticInterpreter?:
        FieldSemanticInterpreter;

    /**
     * Optional session owner used only to determine whether the retained page
     * is already on the requested URL. The renderer remains responsible for
     * rendering; BrowserSessionManager remains responsible for lifecycle.
     */
    browserSessionManager?:
        BrowserSessionManager;
};


const DEFAULT_SETTLE_TIME_MS =
    1_000;


/**
 * Conservative structural acceptance threshold.
 *
 * This is NOT domain-specific.
 *
 * It simply prevents weak repeated UI/layout structures
 * from replacing legitimate standalone page properties.
 */
const MIN_RECORD_COLLECTION_QUALITY =
    0.72;


const MIN_RECORD_COUNT =
    2;


const MIN_RECORD_SCHEMA_FIELDS =
    2;


/**
 * Semantic AI remains deliberately bounded for paid-call safety.
 *
 * This limit MUST NOT limit deterministic fields shown to the user.
 * Fields beyond this number remain available/selectable/exportable;
 * they simply retain deterministic names until separately enriched.
 */
const MAX_SEMANTIC_ENRICHMENT_FIELDS =
    20;


export class TargetAnalysisService {

    private readonly discovery:
        PropertyDiscoveryService;


    private readonly curator:
        UsefulFieldCurator;


    private readonly recordDiscovery:
        RecordDiscoveryService;


    private readonly collectionRanker:
        CollectionQualityRanker;


    private readonly collectionSuppressor:
        CollectionRedundancySuppressor;


    private readonly recordFieldCurator:
        RecordFieldSuggestionCurator;


    private readonly settleTimeMs:
        number;


    private readonly semanticInterpreter?:
        FieldSemanticInterpreter;


    private readonly browserSessionManager?:
        BrowserSessionManager;


    constructor(
        private readonly renderer:
            BrowserRenderer,

        options:
            TargetAnalysisOptions = {},
    ) {

        this.discovery =
            new PropertyDiscoveryService([
                new JsonLdExtractor(),
                new MetaExtractor(),
                new MicrodataExtractor(),
                new DomExtractor(),
            ]);


        this.curator =
            new UsefulFieldCurator();


        this.recordDiscovery =
            new RecordDiscoveryService();


        this.collectionRanker =
            new CollectionQualityRanker();


        this.collectionSuppressor =
            new CollectionRedundancySuppressor();


        this.recordFieldCurator =
            new RecordFieldSuggestionCurator();


        this.settleTimeMs =
            options.settleTimeMs
            ?? DEFAULT_SETTLE_TIME_MS;


        this.semanticInterpreter =
            options.semanticInterpreter;


        this.browserSessionManager =
            options.browserSessionManager;


        if (
            !Number.isFinite(
                this.settleTimeMs,
            )
            || this.settleTimeMs < 0
        ) {

            throw new Error(
                'TargetAnalysisService settleTimeMs must be a non-negative finite number.',
            );
        }
    }


    async analyze(
        input:
            TargetAnalysisInput,
    ): Promise<TargetAnalysisResult> {

        const startedAt =
            Date.now();


        const browserSession =
            await this.resolveBrowserSession(
                input,
            );


        const rendered =
            await this.renderer
                .render(
                    input.url,
                    {
                        settleTimeMs:
                            this.settleTimeMs,

                        requireNormalContent:
                            true,

                        ...(
                            browserSession === undefined
                                ? {}
                                : {
                                    browserSession,
                                }
                        ),
                    },
                );


        const renderDurationMs =
            Math.max(
                0,
                Date.now()
                - startedAt,
            );


        const discoveryInput =
            this.createDiscoveryInput(
                input.url,
                rendered,
                renderDurationMs,
            );


        /**
         * Run both deterministic discovery paths.
         *
         * Property discovery remains available as the
         * fallback for pages without a trustworthy
         * repeated-record collection.
         */
        const [
            propertyDiscovery,
            recordDiscovery,
        ] =
            await Promise.all([
                this.discovery.discover(
                    discoveryInput,
                ),

                this.recordDiscovery.discover({
                    html:
                        rendered.html,

                    url:
                        rendered.finalUrl,
                }),
            ]);


        const recordSuggestions =
            this.analyzeRecordCollections(
                recordDiscovery.collections,
                input.debug === true,
            );


        if (
            input.debug === true
        ) {

            this.logRecordDiagnosticsSummary(
                recordSuggestions.recordAnalysis,
            );
        }


        /**
         * RECORD-FIRST:
         *
         * strong repeated collection
         *     → record fields
         *
         * otherwise
         *     → existing property curator
         */
        const suggestions:
            UsefulFieldSuggestion[] =
            recordSuggestions.suggestions.length > 0
                ? recordSuggestions.suggestions
                : this.curator.curate(
                    propertyDiscovery.discovered,
                );


        const {
            suggestions:
                enrichedSuggestions,

            semanticStatus,
        } =
            await this.enrichSemantics(
                suggestions,
            );


        return {

            target: {

                nodeId:
                    input.nodeId,

                label:
                    input.label,

                url:
                    input.url,
            },

            finalUrl:
                rendered.finalUrl,

            /**
             * Preserve the existing API meaning.
             *
             * This remains the count from normal property
             * discovery even when record-first suggestions
             * are selected.
             */
            discoveredCount:
                propertyDiscovery
                    .discovered
                    .length,

            suggestionCount:
                enrichedSuggestions.length,

            warningCount:
                propertyDiscovery
                    .warnings
                    .length,

            semanticStatus,

            recordAnalysis:
                recordSuggestions.recordAnalysis,

            recordRows:
                recordSuggestions.recordRows,

            ...(recordSuggestions.developerDiagnostics
                === undefined
                ? {}
                : {
                    developerDiagnostics:
                        recordSuggestions.developerDiagnostics,
                }),

            suggestions:
                enrichedSuggestions,
        };
    }


    private async resolveBrowserSession(
        input:
            TargetAnalysisInput,
    ): Promise<
        | {
            sessionId:
                string;

            navigation:
                'CURRENT_PAGE'
                | 'NAVIGATE';
        }
        | undefined
    > {

        const sessionId =
            input.browserSessionId
                ?.trim();


        if (
            sessionId === undefined
            || sessionId.length === 0
        ) {

            return undefined;
        }


        if (
            this.browserSessionManager
            === undefined
        ) {

            throw new Error(
                'Target analysis received a browser session but no BrowserSessionManager is configured.',
            );
        }


        const resources =
            await this.browserSessionManager
                .acquire(
                    sessionId,
                );


        const currentUrl =
            resources.page.url();


        return {
            sessionId,

            /**
             * If the exact selected page is already open, inspect it without
             * refreshing. Otherwise navigate INSIDE the same BrowserContext.
             */
            navigation:
                this.urlsEquivalent(
                    currentUrl,
                    input.url,
                )
                    ? 'CURRENT_PAGE'
                    : 'NAVIGATE',
        };
    }


    private urlsEquivalent(
        left:
            string,

        right:
            string,
    ): boolean {

        try {

            const a =
                new URL(
                    left,
                );

            const b =
                new URL(
                    right,
                );


            a.hash =
                '';

            b.hash =
                '';


            return (
                a.href
                === b.href
            );

        } catch {

            return (
                left
                === right
            );
        }
    }


    private analyzeRecordCollections(
        collections:
            readonly CollectionCandidate[],

        debug:
            boolean,
    ): {
        suggestions:
            UsefulFieldSuggestion[];

        recordAnalysis:
            TargetRecordAnalysis;

        recordRows:
            TargetRecordRow[];

        developerDiagnostics?:
            TargetDeveloperDiagnostics;
    } {

        if (
            collections.length === 0
        ) {

            return {
                suggestions:
                    [],

                recordAnalysis: {
                    collectionDetected:
                        false,

                    recordCount:
                        0,

                    schemaFieldCount:
                        0,

                    representativeSampleCount:
                        0,

                    suppressedCollectionCount:
                        0,
                },

                recordRows:
                    [],

                ...(debug
                    ? {
                        developerDiagnostics: {
                            selectedCollection:
                                null,

                            records:
                                [],

                            fields:
                                [],

                            suppressedCollections:
                                [],
                        },
                    }
                    : {}),
            };
        }


        const ranked =
            this.collectionRanker
                .rank(
                    collections,
                );


        const suppression =
            this.collectionSuppressor
                .suppress(
                    ranked,
                );


        const best =
            suppression.retained[0];


        if (
            best === undefined
            || !this.isStrongRecordCollection(
                best,
            )
        ) {

            return {
                suggestions:
                    [],

                recordAnalysis: {
                    collectionDetected:
                        false,

                    recordCount:
                        0,

                    schemaFieldCount:
                        0,

                    representativeSampleCount:
                        0,

                    suppressedCollectionCount:
                        suppression.suppressed.length,
                },

                recordRows:
                    [],

                ...(debug
                    ? {
                        developerDiagnostics: {
                            selectedCollection:
                                null,

                            records:
                                [],

                            fields:
                                [],

                            suppressedCollections:
                                suppression.suppressed.map(
                                    candidate => ({
                                        collectionId:
                                            candidate.ranked.collection.collectionId,

                                        retainedCollectionId:
                                            candidate.retainedCollectionId,

                                        reason:
                                            candidate.reason,

                                        recordCount:
                                            candidate.ranked.collection.records.length,

                                        schemaFieldCount:
                                            candidate.ranked.collection.schema.length,

                                        quality:
                                            candidate.ranked.qualityScore,
                                    }),
                                ),
                        },
                    }
                    : {}),
            };
        }


        const suggestions =
            this.recordFieldCurator
            .curate(
                best.collection,
            );


        const representativeSampleCount =
            suggestions.reduce(
                (
                    maximum,
                    suggestion,
                ) => Math.max(
                    maximum,
                    Array.isArray(
                        suggestion.representativeValues,
                    )
                        ? suggestion.representativeValues.length
                        : 0,
                ),
                0,
            );


        const recordAnalysis:
            TargetRecordAnalysis = {

                collectionDetected:
                    true,

                recordCount:
                    best.collection.records.length,

                schemaFieldCount:
                    best.collection.schema.length,

                collectionScore:
                    best.qualityScore,

                contentEvidenceRatio:
                    best.metrics.contentEvidenceRatio,

                structuredEvidenceRatio:
                    best.metrics.structuredEvidenceRatio,

                averageSchemaCoverage:
                    best.metrics.averageSchemaCoverage,

                representativeSampleCount,

                suppressedCollectionCount:
                    suppression.suppressed.length,

                selectedCollectionId:
                    best.collection.collectionId,
            };


        return {
            suggestions,

            recordAnalysis,

            recordRows:
                buildTargetRecordRows(
                    best.collection,
                ),

            ...(debug
                ? {
                    developerDiagnostics:
                        this.createDeveloperDiagnostics(
                            best,
                            suppression.suppressed,
                        ),
                }
                : {}),
        };
    }


    private createDeveloperDiagnostics(
        best:
            RankedCollectionCandidate,

        suppressed:
            readonly {
                ranked:
                    RankedCollectionCandidate;

                reason:
                    string;

                retainedCollectionId:
                    string;
            }[],
    ): TargetDeveloperDiagnostics {

        const collection =
            best.collection;


        return {
            selectedCollection: {
                id:
                    collection.collectionId,

                parentPath:
                    collection.parentPath,

                recordCount:
                    collection.records.length,

                schemaFieldCount:
                    collection.schema.length,

                quality:
                    best.qualityScore,

                confidence:
                    collection.confidence,
            },

            records:
                collection.records.map(
                    (
                        record,
                        index,
                    ) => ({
                        index,

                        recordId:
                            record.recordId,

                        rootPath:
                            record.rootPath,

                        fieldCount:
                            record.fields.length,

                        confidence:
                            record.confidence,

                        fields:
                            record.fields.map(
                                field => ({
                                    technicalFieldKey:
                                        field.fieldKey,

                                    ...(field.label === undefined
                                        ? {}
                                        : {
                                            label:
                                                field.label,
                                        }),

                                    value:
                                        field.value,

                                    relativePath:
                                        field.relativePath,

                                    source:
                                        field.source,

                                    ...(field.interaction === undefined
                                        ? {}
                                        : {
                                            interaction:
                                                field.interaction,
                                        }),

                                    confidence:
                                        field.confidence,
                                }),
                            ),
                    }),
                ),

            fields:
                collection.schema.map(
                    schema => {

                        const matching =
                            collection.records
                                .flatMap(
                                    record =>
                                        record.fields,
                                )
                                .filter(
                                    field =>
                                        field.fieldKey
                                        === schema.fieldKey,
                                );


                        return {
                            technicalFieldKey:
                                schema.fieldKey,

                            ...(schema.label === undefined
                                ? {}
                                : {
                                    label:
                                        schema.label,
                                }),

                            relativePath:
                                schema.relativePath,

                            occurrenceCount:
                                schema.occurrenceCount,

                            coverage:
                                schema.coverage,

                            sources:
                                this.uniqueStrings(
                                    matching.map(
                                        field =>
                                            field.source,
                                    ),
                                ),

                            interactions:
                                this.uniqueStrings(
                                    matching
                                        .map(
                                            field =>
                                                field.interaction,
                                        )
                                        .filter(
                                            (
                                                interaction,
                                            ): interaction is NonNullable<
                                                RecordFieldCandidate[
                                                    'interaction'
                                                ]
                                            > =>
                                                interaction
                                                !== undefined,
                                        ),
                                ),

                            representativeValues:
                                this.collectDiagnosticRepresentativeValues(
                                    matching,
                                ),
                        };
                    },
                ),

            suppressedCollections:
                suppressed.map(
                    candidate => ({
                        collectionId:
                            candidate.ranked.collection.collectionId,

                        retainedCollectionId:
                            candidate.retainedCollectionId,

                        reason:
                            candidate.reason,

                        recordCount:
                            candidate.ranked.collection.records.length,

                        schemaFieldCount:
                            candidate.ranked.collection.schema.length,

                        quality:
                            candidate.ranked.qualityScore,
                    }),
                ),
        };
    }


    private collectDiagnosticRepresentativeValues(
        fields:
            readonly RecordFieldCandidate[],
    ): string[] {

        const values:
            string[] = [];


        const seen =
            new Set<string>();


        for (
            const field
            of fields
        ) {

            const normalized =
                field.value
                    .normalize(
                        'NFKC',
                    )
                    .replace(
                        /\s+/gu,
                        ' ',
                    )
                    .trim();


            if (
                normalized.length === 0
                || seen.has(
                    normalized,
                )
            ) {

                continue;
            }


            seen.add(
                normalized,
            );


            values.push(
                normalized,
            );


            if (
                values.length >= 3
            ) {

                break;
            }
        }


        return values;
    }


    private uniqueStrings(
        values:
            readonly string[],
    ): string[] {

        return [
            ...new Set(
                values,
            ),
        ];
    }


    private logRecordDiagnosticsSummary(
        analysis:
            TargetRecordAnalysis,
    ): void {

        console.log(
            '\n[Record Discovery]',
        );


        console.log(
            `Collection detected: ${
                analysis.collectionDetected
                    ? 'YES'
                    : 'NO'
            }`,
        );


        console.log(
            `Selected collection: ${
                analysis.selectedCollectionId
                ?? 'none'
            }`,
        );


        console.log(
            `Records: ${analysis.recordCount}`,
        );


        console.log(
            `Schema fields: ${analysis.schemaFieldCount}`,
        );


        console.log(
            `Quality: ${
                analysis.collectionScore
                ?? 'n/a'
            }`,
        );


        console.log(
            `Suppressed collections: ${analysis.suppressedCollectionCount}`,
        );
    }


    private isStrongRecordCollection(
        candidate:
            RankedCollectionCandidate,
    ): boolean {

        const collection =
            candidate.collection;


        return (
            candidate.qualityScore
                >= MIN_RECORD_COLLECTION_QUALITY
            && collection.records.length
                >= MIN_RECORD_COUNT
            && collection.schema.length
                >= MIN_RECORD_SCHEMA_FIELDS
            && candidate.metrics
                .contentEvidenceRatio
                > 0
        );
    }


    private async enrichSemantics(
        suggestions:
            readonly UsefulFieldSuggestion[],
    ): Promise<{
        suggestions:
            TargetAnalysisSuggestion[];

        semanticStatus:
            TargetSemanticStatus;
    }> {

        if (
            this.semanticInterpreter === undefined
        ) {

            return {
                suggestions: [
                    ...suggestions,
                ],

                semanticStatus:
                    'DISABLED',
            };
        }


        if (
            suggestions.length === 0
        ) {

            return {
                suggestions:
                    [],

                semanticStatus:
                    'SUCCESS',
            };
        }


        const semanticSuggestionsInput =
            suggestions.slice(
                0,
                MAX_SEMANTIC_ENRICHMENT_FIELDS,
            );


        const candidates =
            createSemanticFieldCandidates(
                semanticSuggestionsInput,
            );


        try {

            const semanticSuggestions =
                await this.semanticInterpreter
                    .interpret({
                        fields:
                            candidates,
                    });


            const byCandidateId =
                new Map(
                    semanticSuggestions.map(
                        suggestion => [
                            suggestion.candidateId,
                            suggestion,
                        ],
                    ),
                );


            const enriched =
                suggestions.map(
                    (
                        suggestion,
                        index,
                    ): TargetAnalysisSuggestion => {

                        const candidate =
                            candidates[index];


                        if (
                            candidate === undefined
                        ) {

                            return {
                                ...suggestion,
                            };
                        }


                        const semantic =
                            byCandidateId.get(
                                candidate.candidateId,
                            );


                        if (
                            semantic === undefined
                        ) {

                            return {
                                ...suggestion,
                            };
                        }


                        return {
                            ...suggestion,

                            aiRecommendation:
                                semantic
                                    .aiRecommendation,

                            description:
                                semantic
                                    .description,

                            aiConfidence:
                                semantic
                                    .confidence,
                        };
                    },
                );


            return {
                suggestions:
                    enriched,

                semanticStatus:
                    (
                        suggestions.length
                        === candidates.length
                        && semanticSuggestions.length
                            === candidates.length
                    )
                        ? 'SUCCESS'
                        : semanticSuggestions.length > 0
                            ? 'PARTIAL'
                            : 'FAILED',
            };

        } catch (
            error
        ) {

            console.error(
                '[SemanticField] enrichment failed:',
                error,
            );


            return {
                suggestions: [
                    ...suggestions,
                ],

                semanticStatus:
                    'FAILED',
            };
        }
    }


    /**
     * Current deterministic HTML extractors consume
     * FetchEnvelope.rawBody.
     *
     * Structure analysis uses the real Playwright DOM
     * snapshot as deterministic evidence.
     */
    private createDiscoveryInput(
        requestedUrl:
            string,

        rendered:
            RenderedPage,

        renderDurationMs:
            number,
    ): PropertyDiscoveryInput {

        const htmlBytes =
            Buffer.byteLength(
                rendered.html,
                'utf8',
            );


        const envelope:
            FetchEnvelope = {

            requestedUrl,

            finalUrl:
                rendered.finalUrl,

            redirects:
                [],

            statusCode:
                200,

            headers:
                {},

            rawBody:
                rendered.html,

            bodyBytes:
                htmlBytes,

            bodyTruncated:
                false,

            originalContentLength:
                htmlBytes,

            fetchDurationMs:
                renderDurationMs,
        };


        return {

            envelope,

            browserEvidence: {

                finalUrl:
                    rendered.finalUrl,

                html:
                    rendered.html,

                networkResponses:
                    rendered.networkResponses,
            },
        };
    }
}
