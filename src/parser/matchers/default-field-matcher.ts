import type {
    RequestedField,
} from '../../core/contracts/scrape-job.js';

import type {
    DiscoveredProperty,
} from '../../core/contracts/parser/discovered-property.js';

import type {
    FieldExtraction,
} from '../../core/contracts/parser/field-extraction.js';

import type {
    FieldMatcher,
} from '../../core/contracts/parser/field-matcher.js';


const MATCH_CONFIDENCE = {

    PATH:
        1.00,

    EXACT_NAME:
        0.98,

    EXACT_ALIAS:
        0.95,

     /**
     * Structural inference based on:
     *
     * requested composite identifier
     * +
     * discovered leaf key
     * +
     * nearest semantic ancestry.
     *
     * It remains weaker than an explicit alias
     * and stronger than generic normalized matching.
     */
    CONTEXTUAL_COMPOSITE:
        0.93,


    NORMALIZED:
        0.90,

    SYNONYM:
        0.85,

} as const;


/**
 * Intentionally small and conservative.
 *
 * This is NOT intended to understand arbitrary
 * semantic relationships.
 *
 * User-provided aliases and paths should remain the
 * preferred mechanism for domain-specific meaning.
 */
const CONSERVATIVE_SYNONYMS:
    Readonly<Record<string, readonly string[]>> = {

        title: [
            'headline',
        ],

        headline: [
            'title',
        ],

        url: [
            'link',
        ],

        link: [
            'url',
        ],

        description: [
            'summary',
        ],

        summary: [
            'description',
        ],
    };


export class DefaultFieldMatcher
implements FieldMatcher {

    match(
        requestedFields:
            RequestedField[],

        discovered:
            DiscoveredProperty[],
    ): FieldExtraction[] {

        if (
            requestedFields.length === 0
            || discovered.length === 0
        ) {

            return [];
        }


        const result:
            FieldExtraction[] = [];


        /**
         * One requested field may legitimately match
         * multiple discovered properties.
         *
         * We preserve all candidates here.
         *
         * FieldResolver will decide which candidate is
         * best later.
         */
        for (
            const requestedField
            of requestedFields
        ) {

            for (
                const property
                of discovered
            ) {

                const confidence =
                    this.getMatchConfidence(
                        requestedField,
                        property,
                    );


                if (
                    confidence === null
                ) {

                    continue;
                }


                result.push(
                    this.createFieldExtraction(
                        requestedField,
                        property,
                        confidence,
                    ),
                );
            }
        }


        return result;
    }


    /**
     * Determine the BEST matching rule between one
     * requested field and one discovered property.
     *
     * This prevents the same pair being emitted more
     * than once when it matches multiple rules.
     *
     * Example:
     *
     * field.name = "price"
     * field.paths = ["$.offers.price"]
     *
     * discovered.key = "price"
     * discovered.path = "$.offers.price"
     *
     * Both PATH and EXACT_NAME match.
     *
     * We emit ONE candidate at confidence 1.0.
     */
    private getMatchConfidence(
        requestedField:
            RequestedField,

        property:
            DiscoveredProperty,
    ): number | null {

        /**
         * 1. Explicit path
         */
        if (
            this.matchesExplicitPath(
                requestedField,
                property,
            )
        ) {

            return MATCH_CONFIDENCE
                .PATH;
        }


        /**
         * 2. Exact requested field name.
         *
         * Exact means the original strings are equal.
         */
        if (
            property.key
            === requestedField.name
        ) {

            return MATCH_CONFIDENCE
                .EXACT_NAME;
        }


        /**
         * 3. Exact alias.
         *
         * Alias comparison is intentionally
         * case-insensitive and whitespace-insensitive.
         */
        if (
            this.matchesAlias(
                requestedField,
                property.key,
            )
        ) {

            return MATCH_CONFIDENCE
                .EXACT_ALIAS;
        }


        /**
         * 4. Contextual composite match.
         *
         * Example:
         *
         * requested:
         * sellerName
         *
         * discovered:
         * key = "name"
         * contextSegments = ["data", "seller"]
         *
         * requested tokens:
         * ["seller", "name"]
         *
         * leaf:
         * "name"
         *
         * required context:
         * ["seller"]
         *
         * This is deliberately weaker than an
         * explicit alias and does not use fuzzy
         * matching.
         */
        if (
            this.matchesContextualComposite(
                requestedField,
                property,
            )
        ) {

            return MATCH_CONFIDENCE
                .CONTEXTUAL_COMPOSITE;
        }


        /**
         * 5. Normalized identifier comparison.
         *
         * Examples:
         *
         * jobTitle
         * jobtitle
         * job_title
         * job-title
         *
         * all normalize to:
         *
         * jobtitle
         */
        if (
            this.matchesNormalized(
                requestedField,
                property.key,
            )
        ) {

            return MATCH_CONFIDENCE
                .NORMALIZED;
        }



        /**
         /**
        * 6. Small deterministic synonym table.
         *
         * No fuzzy similarity and no AI.
         */
        if (
            this.matchesConservativeSynonym(
                requestedField,
                property.key,
            )
        ) {

            return MATCH_CONFIDENCE
                .SYNONYM;
        }


        return null;
    }


    private matchesExplicitPath(
        requestedField:
            RequestedField,

        property:
            DiscoveredProperty,
    ): boolean {

        if (
            requestedField.paths === undefined
            || requestedField.paths.length === 0
        ) {

            return false;
        }


        const discoveredPath =
            this.normalizePath(
                property.path,
            );


        return requestedField.paths
            .some(
                requestedPath =>
                    this.normalizePath(
                        requestedPath,
                    )
                    === discoveredPath,
            );
    }


    private matchesAlias(
        requestedField:
            RequestedField,

        propertyKey:
            string,
    ): boolean {

        if (
            requestedField.aliases === undefined
            || requestedField.aliases.length === 0
        ) {

            return false;
        }


        const key =
            this.normalizeSimple(
                propertyKey,
            );


                return requestedField.aliases
            .some(
                alias =>
                    this.normalizeSimple(
                        alias,
                    )
                    === key,
            );
    }


    /**
     * Match a composite requested identifier against
     * a simple discovered leaf key plus its preserved
     * semantic ancestry.
     *
     * Example:
     *
     * requested:
     * sellerName
     *
     * property:
     * key = "name"
     * contextSegments = ["data", "seller"]
     *
     * becomes:
     *
     * requested tokens:
     * ["seller", "name"]
     *
     * leaf:
     * "name"
     *
     * required context:
     * ["seller"]
     *
     * The required context must match the nearest
     * suffix of the discovered semantic ancestry.
     *
     * Context alone can never create a match:
     * the discovered leaf key must also match.
     */
    private matchesContextualComposite(
        requestedField:
            RequestedField,

        property:
            DiscoveredProperty,
    ): boolean {

        const contextSegments =
            property.contextSegments;


        if (
            contextSegments === undefined
            || contextSegments.length === 0
        ) {

            return false;
        }


        const requestedTokens =
            this.splitIdentifier(
                requestedField.name,
            );


        /**
         * A single-token request has no contextual
         * component.
         *
         * Example:
         *
         * "name"
         *
         * must continue through the existing exact /
         * normalized matching rules.
         */
        if (
            requestedTokens.length < 2
        ) {

            return false;
        }


        const leafToken =
            requestedTokens[
                requestedTokens.length - 1
            ];


        if (
            leafToken === undefined
        ) {

            return false;
        }


        /**
         * The leaf part must independently agree with
         * the discovered property's real key.
         *
         * sellerName + seller.name      → allowed
         *
         * sellerName + seller.title     → rejected
         *
         * This prevents ancestry alone from creating
         * candidates.
         */
        if (
            this.normalizeIdentifier(
                property.key,
            )
            !== this.normalizeIdentifier(
                leafToken,
            )
        ) {

            return false;
        }


        const requiredContextTokens =
            requestedTokens.slice(
                0,
                -1,
            );


        /**
         * Flatten semantic ancestry because an
         * individual segment can itself be compound.
         *
         * Example:
         *
         * ["data", "seller_info"]
         *
         * becomes:
         *
         * ["data", "seller", "info"]
         */
        const contextTokens =
            contextSegments.flatMap(
                segment =>
                    this.splitIdentifier(
                        segment,
                    ),
            );


        if (
            contextTokens.length
            < requiredContextTokens.length
        ) {

            return false;
        }


        /**
         * Context must match the NEAREST semantic
         * suffix rather than merely appearing anywhere
         * in the ancestry.
         *
         * required:
         * ["article", "author"]
         *
         * context:
         * ["payload", "article", "author"]
         *
         * → match
         *
         * required:
         * ["seller"]
         *
         * context:
         * ["seller", "profile"]
         *
         * → no match
         */
        const contextOffset =
            contextTokens.length
            - requiredContextTokens.length;


        return requiredContextTokens
            .every(
                (
                    token,
                    index,
                ) =>
                    token
                    === contextTokens[
                        contextOffset
                        + index
                    ],
            );
    }




private matchesNormalized(
        requestedField:
            RequestedField,

        propertyKey:
            string,
    ): boolean {

        const normalizedKey =
            this.normalizeIdentifier(
                propertyKey,
            );


        if (
            normalizedKey.length === 0
        ) {

            return false;
        }


        if (
            this.normalizeIdentifier(
                requestedField.name,
            )
            === normalizedKey
        ) {

            return true;
        }


        return requestedField.aliases
            ?.some(
                alias =>
                    this.normalizeIdentifier(
                        alias,
                    )
                    === normalizedKey,
            )
            ?? false;
    }


    private matchesConservativeSynonym(
        requestedField:
            RequestedField,

        propertyKey:
            string,
    ): boolean {

        const requested =
            this.normalizeIdentifier(
                requestedField.name,
            );


        const discovered =
            this.normalizeIdentifier(
                propertyKey,
            );


        const synonyms =
            CONSERVATIVE_SYNONYMS[
                requested
            ];


        if (
            synonyms === undefined
        ) {

            return false;
        }


        return synonyms.some(
            synonym =>
                this.normalizeIdentifier(
                    synonym,
                )
                === discovered,
        );
    }


    /**
     * Preserve extraction evidence exactly as it was
     * discovered.
     *
     * Matching changes only:
     *
     * - requested output field
     * - confidence
     *
     * It does not rewrite source provenance.
     */
    private createFieldExtraction(
        requestedField:
            RequestedField,

        property:
            DiscoveredProperty,

        confidence:
            number,
    ): FieldExtraction {

        return {

            field:
                requestedField.name,

            value:
                property.value,

            confidence,

            evidence: {

                extractorId:
                    property.extractorId,

                source:
                    property.source,

                vocabulary:
                    property.vocabulary,

                location:
                    property.path,

                snippet:
                    property.snippet,
            },
        };
    }


    /**
     * Used by alias matching.
     *
     * Only:
     *
     * - trim
     * - lowercase
     */
    private normalizeSimple(
        value:
            string,
    ): string {

        return value
            .trim()
            .toLowerCase();
    }

        /**
     * Split an identifier into semantic tokens.
     *
     * Supports:
     *
     * sellerName
     * seller_name
     * seller-name
     * Seller Name
     *
     * and common acronym boundaries:
     *
     * productURLValue
     *
     * → ["product", "url", "value"]
     *
     * This helper is deterministic and performs no
     * fuzzy or vocabulary-based interpretation.
     */
    private splitIdentifier(
        value:
            string,
    ): string[] {

        return value

            /**
             * Acronym boundary:
             *
             * URLValue
             * → URL Value
             */
            .replace(
                /([A-Z]+)([A-Z][a-z])/g,
                '$1 $2',
            )

            /**
             * camelCase boundary:
             *
             * sellerName
             * → seller Name
             */
            .replace(
                /([a-z0-9])([A-Z])/g,
                '$1 $2',
            )

            /**
             * Treat non-alphanumeric characters as
             * separators.
             *
             * Covers:
             *
             * snake_case
             * kebab-case
             * whitespace
             */
            .replace(
                /[^a-zA-Z0-9]+/g,
                ' ',
            )

            .trim()
            .toLowerCase()
            .split(
                /\s+/,
            )
            .filter(
                token =>
                    token.length > 0,
            );
    }



    /**
     * Identifier normalization.
     *
     * This intentionally removes separators so common
     * formatting differences do not block matching.
     *
     * Examples:
     *
     * jobTitle
     * job_title
     * job-title
     * Job Title
     *
     * become:
     *
     * jobtitle
     */
    private normalizeIdentifier(
        value:
            string,
    ): string {

        return value
            .trim()
            .toLowerCase()
            .replace(
                /[^a-z0-9]+/g,
                '',
            );
    }


    /**
     * Explicit paths are high-confidence hints.
     *
     * Support both:
     *
     * $.offers.price
     *
     * and
     *
     * offers.price
     *
     * because RequestedField paths were designed to
     * allow either representation.
     *
     * CSS/Microdata paths remain otherwise unchanged.
     */
    private normalizePath(
        value:
            string,
    ): string {

        const normalized =
            value.trim();


        if (
            normalized.startsWith(
                '$.',
            )
        ) {

            return normalized.slice(
                2,
            );
        }


        return normalized;
    }
}