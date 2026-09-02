import type {
    BrowserRenderer,
} from '../core/contracts/browser/browser-renderer.js';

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
} from '../record-discovery/contracts/record-discovery.js';

import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';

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
    | 'FAILED';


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

    suggestions:
        TargetAnalysisSuggestion[];
};


export type TargetAnalysisOptions = {

    settleTimeMs?:
        number;

    semanticInterpreter?:
        FieldSemanticInterpreter;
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


        const rendered =
            await this.renderer
                .render(
                    input.url,
                    {
                        settleTimeMs:
                            this.settleTimeMs,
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
            this.createRecordSuggestions(
                recordDiscovery.collections,
            );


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
            recordSuggestions.length > 0
                ? recordSuggestions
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

            suggestions:
                enrichedSuggestions,
        };
    }


    private createRecordSuggestions(
        collections:
            readonly CollectionCandidate[],
    ): UsefulFieldSuggestion[] {

        if (
            collections.length === 0
        ) {

            return [];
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

            return [];
        }


        return this.recordFieldCurator
            .curate(
                best.collection,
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


        const candidates =
            createSemanticFieldCandidates(
                suggestions,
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
                    'SUCCESS',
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