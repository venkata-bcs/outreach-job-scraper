import {
    load,
    type CheerioAPI,
} from 'cheerio';

import {
    isTag,
    type Element,
} from 'domhandler';

import type {
    CollectionCandidate,
    RecordCandidate,
    RecordDiscoveryResult,
    RecordFieldCandidate,
    RecordSchemaField,
} from './contracts/record-discovery.js';

import type {
    RecordDiscoverer,
    RecordDiscoveryInput,
} from './contracts/record-discoverer.js';

import {
    KeyValueGroupDetector,
    type KeyValueGroupCandidate,
} from './detectors/key-value-group-detector.js';

import {
    RepeatedContainerDetector,
    type RepeatedContainerGroup,
} from './detectors/repeated-container-detector.js';

import {
    createElementPath,
    createRelativeElementPath,
} from './structural/relative-path.js';

import {
    createKeyValueFieldKey,
} from './structural/field-identity.js';

import {
    classifyElementInteraction,
} from './structural/interaction-kind.js';


const MAX_TEXT_SLOTS_PER_RECORD =
    80;

const MAX_ATTRIBUTE_SLOTS_PER_RECORD =
    40;

const MAX_TEXT_VALUE_LENGTH =
    1_000;

const MAX_ATTRIBUTE_VALUE_LENGTH =
    2_000;


/**
 * These are standard HTML semantic attributes.
 *
 * They are NOT website-specific selectors,
 * classes, IDs, business concepts, or domains.
 */
const TEXT_SEMANTIC_ATTRIBUTES =
    [
        'alt',
        'title',
        'aria-label',
    ] as const;


const REFERENCE_SEMANTIC_ATTRIBUTES =
    [
        'href',
        'src',
    ] as const;


function normalizeText(
    value:
        string,
): string {

    return value
        .normalize(
            'NFKC',
        )
        .replace(
            /\s+/gu,
            ' ',
        )
        .trim();
}


function normalizeEvidence(
    value:
        string,
): string {

    return normalizeText(
        value,
    )
        .toLowerCase();
}


function clamp01(
    value:
        number,
): number {

    return Math.max(
        0,
        Math.min(
            1,
            value,
        ),
    );
}


function isDescendantOrSelf(
    root:
        Element,

    candidate:
        Element,
): boolean {

    let current:
        Element | null =
        candidate;


    while (
        current !== null
    ) {

        if (
            current === root
        ) {

            return true;
        }


        const parentNode:
            Element['parent'] =
            current.parent;


        current =
            parentNode !== null
            && isTag(
                parentNode,
            )
                ? parentNode
                : null;
    }


    return false;
}


function normalizeReference(
    value:
        string,

    baseUrl:
        string | undefined,
): string | null {

    const trimmed =
        value.trim();


    if (
        trimmed.length === 0
        || trimmed.length
            > MAX_ATTRIBUTE_VALUE_LENGTH
    ) {

        return null;
    }


    let parsed:
        URL;


    try {

        parsed =
    baseUrl !== undefined
    && baseUrl.trim().length > 0
        ? new URL(
            trimmed,
            baseUrl,
        )
        : new URL(
            trimmed,
        );

    } catch {

        return null;
    }


    if (
        parsed.protocol !== 'http:'
        && parsed.protocol !== 'https:'
    ) {

        return null;
    }


    /**
     * URL fragments do not change the underlying
     * network resource and are usually page-local state.
     */
    parsed.hash =
        '';


    /**
     * Never expose embedded URL credentials as
     * discovered record evidence.
     */
    parsed.username =
        '';

    parsed.password =
        '';


    return parsed.href;
}


export class RecordDiscoveryService
implements RecordDiscoverer {

    public constructor(
        private readonly keyValueDetector =
            new KeyValueGroupDetector(),

        private readonly repeatedContainerDetector =
            new RepeatedContainerDetector(),
    ) {
    }


    public async discover(
        input:
            RecordDiscoveryInput,
    ): Promise<RecordDiscoveryResult> {

        const $ =
            load(
                input.html,
            );


        const keyValueGroups =
            this.keyValueDetector
                .detect(
                    $,
                );


        const repeatedGroups =
            this.repeatedContainerDetector
                .detect(
                    $,
                );


        const records =
            keyValueGroups.map(
                (
                    group,
                    index,
                ) =>
                    this.createStandaloneRecord(
                        group,
                        index,
                    ),
            );


        const collections =
            repeatedGroups.map(
                (
                    group,
                    index,
                ) =>
                    this.createCollection(
                        $,
                        group,
                        repeatedGroups,
                        keyValueGroups,
                        input.url,
                        index,
                    ),
            );


        return {
            records,
            collections,
        };
    }


    private createStandaloneRecord(
        group:
            KeyValueGroupCandidate,

        index:
            number,
    ): RecordCandidate {

        const fields =
            group.pairs.map(
                pair => {

                    const relativePath =
                        createRelativeElementPath(
                            group.parent,
                            pair.valueElement,
                        );


                    return {
                        fieldKey:
                            createKeyValueFieldKey(
                                pair.label,
                            ),

                        label:
                            pair.label,

                        value:
                            pair.value,

                        relativePath,

                        source:
                            'KEY_VALUE',

                        interaction:
                            classifyElementInteraction(
                                group.parent,
                                pair.valueElement,
                            ),

                        confidence:
                            pair.confidence,
                    } satisfies RecordFieldCandidate;
                },
            );


        return {
            recordId:
                `record-${index}`,

            rootPath:
                createElementPath(
                    group.parent,
                ),

            fields,

            confidence:
                group.confidence,
        };
    }


    private createCollection(
        $:
            CheerioAPI,

        group:
            RepeatedContainerGroup,

        allRepeatedGroups:
            readonly RepeatedContainerGroup[],

        keyValueGroups:
            readonly KeyValueGroupCandidate[],

        pageUrl:
            string | undefined,

        index:
            number,
    ): CollectionCandidate {

        const records =
            group.members.map(
                (
                    member,
                    recordIndex,
                ) => {

                    const fields =
                        this.createCollectionRecordFields(
                            $,
                            member,
                            group,
                            allRepeatedGroups,
                            keyValueGroups,
                            pageUrl,
                        );


                    const averageFieldConfidence =
                        fields.length === 0
                            ? 0
                            : fields.reduce(
                                (
                                    total,
                                    field,
                                ) =>
                                    total
                                    + field.confidence,

                                0,
                            )
                            / fields.length;


                    return {
                        recordId:
                            `collection-${index}-record-${recordIndex}`,

                        rootPath:
                            createElementPath(
                                member,
                            ),

                        fields,

                        confidence:
                            clamp01(
                                (
                                    group.confidence
                                    * 0.7
                                )
                                + (
                                    averageFieldConfidence
                                    * 0.3
                                ),
                            ),
                    } satisfies RecordCandidate;
                },
            );


        return {
            collectionId:
                `collection-${index}`,

            parentPath:
                createElementPath(
                    group.parent,
                ),

            records,

            schema:
                this.createSchema(
                    records,
                ),

            confidence:
                group.confidence,
        };
    }


    /**
     * Build one COMPLETE structural record.
     *
     * The old implementation behaved like:
     *
     *     KEY_VALUE
     *         OR
     *     TEXT_RELATION
     *
     * This implementation intentionally composes:
     *
     *     KEY_VALUE
     *         +
     *     TEXT_RELATION
     *         +
     *     SEMANTIC_ATTRIBUTE
     *
     * No domain interpretation happens here.
     */
private createCollectionRecordFields(
    $:
        CheerioAPI,

    member:
        Element,

    currentGroup:
        RepeatedContainerGroup,

    allRepeatedGroups:
        readonly RepeatedContainerGroup[],

    keyValueGroups:
        readonly KeyValueGroupCandidate[],

    pageUrl:
        string | undefined,
): readonly RecordFieldCandidate[] {

        const fields:
            RecordFieldCandidate[] =
            [];

        /**
 * A repeated structure nested inside this record
 * represents a child collection, not scalar fields
 * belonging to the parent record.
 *
 * This is entirely structural:
 * no class names, IDs, URLs, domains, text vocabulary,
 * or website concepts participate.
 */
const nestedRepeatedRoots =
    this.findNestedRepeatedRoots(
        member,
        currentGroup,
        allRepeatedGroups,
    );


        const seenFieldKeys =
            new Set<string>();


        /**
         * Evidence already represented by explicit
         * key/value structure.
         *
         * Generic text extraction uses this only to
         * avoid rediscovering the same label/value
         * as an anonymous text slot.
         */
        const structuredVisibleEvidence =
            new Set<string>();


        const nestedKeyValueGroups =
            keyValueGroups.filter(
                group =>
                    isDescendantOrSelf(
                        member,
                        group.parent,
                    ),
            );


        /**
         * 1. Strong explicit key/value evidence.
         */
        for (
            const group
            of nestedKeyValueGroups
        ) {

            for (
                const pair
                of group.pairs
            ) {

                const fieldKey =
                    createKeyValueFieldKey(
                        pair.label,
                    );


                structuredVisibleEvidence.add(
                    normalizeEvidence(
                        pair.label,
                    ),
                );


                structuredVisibleEvidence.add(
                    normalizeEvidence(
                        pair.value,
                    ),
                );


                if (
                    seenFieldKeys.has(
                        fieldKey,
                    )
                ) {

                    continue;
                }


                seenFieldKeys.add(
                    fieldKey,
                );


                fields.push({
                    fieldKey,

                    label:
                        pair.label,

                    value:
                        pair.value,

                    relativePath:
                        createRelativeElementPath(
                            member,
                            pair.valueElement,
                        ),

                    source:
                        'KEY_VALUE',

                    interaction:
                        classifyElementInteraction(
                            member,
                            pair.valueElement,
                        ),

                    confidence:
                        pair.confidence,
                });
            }
        }


        /**
         * 2. Add meaningful leaf content that was not
         * already represented by key/value evidence.
         *
         * This can surface names, headings, labels,
         * link text and other record-local content
         * without assigning business meaning.
         */
        const textFields =
            this.createLeafTextFields(
    $,
    member,
    structuredVisibleEvidence,
    nestedRepeatedRoots,
);


        for (
            const field
            of textFields
        ) {

            if (
                seenFieldKeys.has(
                    field.fieldKey,
                )
            ) {

                continue;
            }


            seenFieldKeys.add(
                field.fieldKey,
            );


            fields.push(
                field,
            );
        }


        /**
         * Evidence represented by either structured
         * key/value data or visible text should not
         * be repeated as another textual attribute.
         */
        const representedText =
            new Set<string>([
                ...structuredVisibleEvidence,

                ...fields.map(
                    field =>
                        normalizeEvidence(
                            field.value,
                        ),
                ),
            ]);


        /**
         * 3. Add safe standard HTML semantic evidence:
         *
         * - visible accessibility text
         * - element title text
         * - navigable references
         * - resource references
         *
         * Standard HTML semantics only.
         */
        const attributeFields =
            this.createSemanticAttributeFields(
    $,
    member,
    pageUrl,
    representedText,
    nestedRepeatedRoots,
);


        for (
            const field
            of attributeFields
        ) {

            if (
                seenFieldKeys.has(
                    field.fieldKey,
                )
            ) {

                continue;
            }


            seenFieldKeys.add(
                field.fieldKey,
            );


            fields.push(
                field,
            );
        }


        return fields;
    }

    private findNestedRepeatedRoots(
    member:
        Element,

    currentGroup:
        RepeatedContainerGroup,

    allRepeatedGroups:
        readonly RepeatedContainerGroup[],
): readonly Element[] {

    const nested:
        Element[] =
        [];


    const seen =
        new Set<Element>();


    for (
        const group
        of allRepeatedGroups
    ) {

        /**
         * Never treat members of the collection currently
         * being constructed as nested child records.
         */
        if (
            group === currentGroup
        ) {

            continue;
        }


        for (
            const candidate
            of group.members
        ) {

            if (
                candidate === member
            ) {

                continue;
            }


            if (
                !isDescendantOrSelf(
                    member,
                    candidate,
                )
            ) {

                continue;
            }


            if (
                seen.has(
                    candidate,
                )
            ) {

                continue;
            }


            seen.add(
                candidate,
            );


            nested.push(
                candidate,
            );
        }
    }


    /**
     * Keep only the outermost nested boundaries.
     *
     * If one nested candidate already contains another
     * candidate, blocking the outer one is sufficient.
     */
    return nested.filter(
        (
            candidate,
            candidateIndex,
        ) =>
            !nested.some(
                (
                    other,
                    otherIndex,
                ) =>
                    otherIndex !== candidateIndex
                    && isDescendantOrSelf(
                        other,
                        candidate,
                    ),
            ),
    );
}


private isInsideNestedRecord(
    element:
        Element,

    nestedRoots:
        readonly Element[],
): boolean {

    return nestedRoots.some(
        root =>
            isDescendantOrSelf(
                root,
                element,
            ),
    );
}


    private createLeafTextFields(
    $:
        CheerioAPI,

    member:
        Element,

    structuredVisibleEvidence:
        ReadonlySet<string>,

    nestedRepeatedRoots:
        readonly Element[],
): readonly RecordFieldCandidate[] {

        const fields:
            RecordFieldCandidate[] =
            [];


        const descendants =
            $(member)
                .find(
                    '*',
                )
                .toArray()
                .filter(
                    isTag,
                );


        for (
            const element
            of descendants
        ) {

            if (
    this.isInsideNestedRecord(
        element,
        nestedRepeatedRoots,
    )
) {

    continue;
}

            if (
                fields.length
                >= MAX_TEXT_SLOTS_PER_RECORD
            ) {

                break;
            }


            /**
             * Leaf text only.
             *
             * Parent/container text would duplicate the
             * complete text of its descendants.
             */
            const elementChildren =
                $(element)
                    .children()
                    .toArray()
                    .filter(
                        isTag,
                    );


            if (
                elementChildren.length > 0
            ) {

                continue;
            }


            const value =
                normalizeText(
                    $(element)
                        .text(),
                );


            if (
                value.length === 0
                || value.length
                    > MAX_TEXT_VALUE_LENGTH
            ) {

                continue;
            }


            /**
             * Do not rediscover an explicit KV label
             * or explicit KV value as anonymous text.
             */
            if (
                structuredVisibleEvidence.has(
                    normalizeEvidence(
                        value,
                    ),
                )
            ) {

                continue;
            }


            const interaction =
                classifyElementInteraction(
                    member,
                    element,
                );


            /**
             * Controls are behavioral elements,
             * not record content.
             *
             * LINK remains valid because link text
             * may be useful record evidence.
             */
            if (
                interaction === 'CONTROL'
            ) {

                continue;
            }


            const relativePath =
                createRelativeElementPath(
                    member,
                    element,
                );


            fields.push({
                fieldKey:
                    `text:${relativePath}`,

                value,

                relativePath,

                source:
                    'TEXT_RELATION',

                interaction,

                confidence:
                    interaction === 'LINK'
                        ? 0.64
                        : 0.60,
            });
        }


        return fields;
    }


    private createSemanticAttributeFields(
    $:
        CheerioAPI,

    member:
        Element,

    pageUrl:
        string | undefined,

    representedText:
        ReadonlySet<string>,

    nestedRepeatedRoots:
        readonly Element[],
): readonly RecordFieldCandidate[] {

        const fields:
            RecordFieldCandidate[] =
            [];


        /**
         * Include the record root itself plus all
         * descendants because semantic attributes
         * may exist directly on the repeated member.
         */
        const elements:
            Element[] =
            [
                member,

                ...$(member)
                    .find(
                        '*',
                    )
                    .toArray()
                    .filter(
                        isTag,
                    ),
            ];


        for (
            const element
            of elements
        ) {

            if (
    element !== member
    && this.isInsideNestedRecord(
        element,
        nestedRepeatedRoots,
    )
) {

    continue;
}

            if (
                fields.length
                >= MAX_ATTRIBUTE_SLOTS_PER_RECORD
            ) {

                break;
            }


            const interaction =
                classifyElementInteraction(
                    member,
                    element,
                );


            /**
             * Do not expose behavior/control attributes
             * as record data.
             */
            if (
                interaction === 'CONTROL'
            ) {

                continue;
            }


            const relativePath =
                createRelativeElementPath(
                    member,
                    element,
                );


            /**
             * Human-readable semantic attributes.
             */
            for (
                const attributeName
                of TEXT_SEMANTIC_ATTRIBUTES
            ) {

                if (
                    fields.length
                    >= MAX_ATTRIBUTE_SLOTS_PER_RECORD
                ) {

                    break;
                }


                const rawValue =
                    element.attribs?.[
                        attributeName
                    ];


                if (
                    typeof rawValue !== 'string'
                ) {

                    continue;
                }


                const value =
                    normalizeText(
                        rawValue,
                    );


                if (
                    value.length === 0
                    || value.length
                        > MAX_ATTRIBUTE_VALUE_LENGTH
                ) {

                    continue;
                }


                /**
                 * If the same human-readable value is
                 * already visible as record content,
                 * the attribute adds no new field.
                 */
                if (
                    representedText.has(
                        normalizeEvidence(
                            value,
                        ),
                    )
                ) {

                    continue;
                }


                fields.push({
                    fieldKey:
                        (
                            `attr:${relativePath}`
                            + `@${attributeName}`
                        ),

                    value,

                    relativePath:
                        (
                            `${relativePath}`
                            + `@${attributeName}`
                        ),

                    source:
                        'SEMANTIC_ATTRIBUTE',

                    interaction,

                    confidence:
                        0.66,
                });
            }


            /**
             * Navigable/resource references.
             */
            for (
                const attributeName
                of REFERENCE_SEMANTIC_ATTRIBUTES
            ) {

                if (
                    fields.length
                    >= MAX_ATTRIBUTE_SLOTS_PER_RECORD
                ) {

                    break;
                }


                const rawValue =
                    element.attribs?.[
                        attributeName
                    ];


                if (
                    typeof rawValue !== 'string'
                ) {

                    continue;
                }


                const value =
                    normalizeReference(
                        rawValue,
                        pageUrl,
                    );


                if (
                    value === null
                ) {

                    continue;
                }


                fields.push({
                    fieldKey:
                        (
                            `attr:${relativePath}`
                            + `@${attributeName}`
                        ),

                    value,

                    relativePath:
                        (
                            `${relativePath}`
                            + `@${attributeName}`
                        ),

                    source:
                        'SEMANTIC_ATTRIBUTE',

                    interaction:
                        attributeName === 'href'
                            ? 'LINK'
                            : interaction,

                    confidence:
                        attributeName === 'href'
                            ? 0.72
                            : 0.68,
                });
            }
        }


        return fields;
    }


    private createSchema(
        records:
            readonly RecordCandidate[],
    ): readonly RecordSchemaField[] {

        const entries =
            new Map<
                string,
                {
                    relativePath:
                        string;

                    occurrenceCount:
                        number;

                    labels:
                        string[];
                }
            >();


        for (
            const record
            of records
        ) {

            const seenInRecord =
                new Set<string>();


            for (
                const field
                of record.fields
            ) {

                if (
                    seenInRecord.has(
                        field.fieldKey,
                    )
                ) {

                    continue;
                }


                seenInRecord.add(
                    field.fieldKey,
                );


                const existing =
                    entries.get(
                        field.fieldKey,
                    );


                if (
                    existing === undefined
                ) {

                    entries.set(
                        field.fieldKey,
                        {
                            relativePath:
                                field.relativePath,

                            occurrenceCount:
                                1,

                            labels:
                                field.label
                                    ? [
                                        field.label,
                                    ]
                                    : [],
                        },
                    );


                    continue;
                }


                existing.occurrenceCount +=
                    1;


                if (
                    field.label
                ) {

                    existing.labels.push(
                        field.label,
                    );
                }
            }
        }


        return [
            ...entries.entries(),
        ].map(
            (
                [
                    fieldKey,
                    entry,
                ],
            ) => {

                const label =
                    entry.labels[0];


                return {
                    fieldKey,

                    ...(label
                        ? {
                            label,
                        }
                        : {}),

                    relativePath:
                        entry.relativePath,

                    occurrenceCount:
                        entry.occurrenceCount,

                    coverage:
                        records.length === 0
                            ? 0
                            : entry.occurrenceCount
                                / records.length,
                };
            },
        );
    }
}