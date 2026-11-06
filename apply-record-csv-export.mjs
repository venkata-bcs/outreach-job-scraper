import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function read(rel) {
    const p = path.join(root, rel);

    if (!fs.existsSync(p)) {
        throw new Error(
            `Missing ${rel}. Run this patch from C:\\Users\\Vikas\\scraper.`,
        );
    }

    return fs.readFileSync(
        p,
        'utf8',
    )
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n');
}


function write(
    rel,
    content,
) {
    fs.writeFileSync(
        path.join(
            root,
            rel,
        ),
        content.replace(/\r\n/g, '\n').replace(/\r/g, '\n'),
        'utf8',
    );
}


function replaceOnce(
    source,
    before,
    after,
    label,
) {
    const count =
        source.split(
            before,
        ).length - 1;

    if (
        count !== 1
    ) {
        throw new Error(
            `${label}: expected exactly one anchor, found ${count}. No unsafe patch.`,
        );
    }

    return source.replace(
        before,
        after,
    );
}


/* ========================================================================== */
/* 1. RECORD FIELD SUGGESTIONS — REMOVE THE HARD 20-FIELD LIMIT               */
/* ========================================================================== */

const recordCuratorRel =
    'src/structure-scraping/record-field-suggestion-curator.ts';

let recordCurator =
    read(
        recordCuratorRel,
    );


recordCurator =
    replaceOnce(
        recordCurator,
`const MAX_SUGGESTIONS =
    20;


`,
``,
        'record field 20-limit constant',
    );


recordCurator =
    replaceOnce(
        recordCurator,
`                )
                .slice(
                    0,
                    MAX_SUGGESTIONS,
                );


`,
`                );


`,
        'record field 20-limit slice',
    );


write(
    recordCuratorRel,
    recordCurator,
);


/* ========================================================================== */
/* 2. PAGE-PROPERTY FALLBACK — NO DEFAULT 20-FIELD LIMIT                      */
/* ========================================================================== */

const usefulCuratorRel =
    'src/structure-scraping/useful-field-curator.ts';

let usefulCurator =
    read(
        usefulCuratorRel,
    );


usefulCurator =
    replaceOnce(
        usefulCurator,
`        maxSuggestions:
            20,
`,
`        /**
         * Do not arbitrarily cap what the user may choose.
         *
         * Explicit callers may still provide maxSuggestions
         * as a runtime safety/presentation policy.
         */
        maxSuggestions:
            Number.MAX_SAFE_INTEGER,
`,
        'UsefulFieldCurator default maxSuggestions',
    );


write(
    usefulCuratorRel,
    usefulCurator,
);


/* ========================================================================== */
/* 3. ACTUAL DETECTED RECORD ROW BUILDER                                      */
/* ========================================================================== */

const recordRowRel =
    'src/structure-scraping/target-record-row.ts';


if (
    fs.existsSync(
        path.join(
            root,
            recordRowRel,
        ),
    )
) {
    throw new Error(
        `${recordRowRel} already exists. Stop and review before applying.`,
    );
}


write(
    recordRowRel,
`import type {
    CollectionCandidate,
} from '../record-discovery/contracts/record-discovery.js';


export type TargetRecordRow = {

    recordId:
        string;

    /**
     * Technical record-field identity -> REAL value(s) from this record.
     *
     * The UI maps these technical identities to the user's chosen titles
     * only at export time.
     */
    values:
        Readonly<
            Record<
                string,
                string
            >
        >;
};


/**
 * Convert the selected deterministic record collection into exportable rows.
 *
 * Important:
 * - no representative/sample values
 * - no field-count limit
 * - no record-count limit
 * - no business/domain assumptions
 * - CONTROL evidence is not exported as user data
 * - repeated values for one technical field are preserved in one CSV cell
 */
export function buildTargetRecordRows(
    collection:
        CollectionCandidate,
): TargetRecordRow[] {

    return collection.records
        .map(
            record => {

                const valuesByField =
                    new Map<
                        string,
                        string[]
                    >();


                for (
                    const field
                    of record.fields
                ) {

                    if (
                        field.interaction
                        === 'CONTROL'
                    ) {

                        continue;
                    }


                    const value =
                        field.value
                            .replace(
                                /\\s+/gu,
                                ' ',
                            )
                            .trim();


                    if (
                        value.length === 0
                    ) {

                        continue;
                    }


                    const current =
                        valuesByField.get(
                            field.fieldKey,
                        );


                    if (
                        current === undefined
                    ) {

                        valuesByField.set(
                            field.fieldKey,
                            [
                                value,
                            ],
                        );


                        continue;
                    }


                    if (
                        !current.includes(
                            value,
                        )
                    ) {

                        current.push(
                            value,
                        );
                    }
                }


                return {
                    recordId:
                        record.recordId,

                    values:
                        Object.fromEntries(
                            [
                                ...valuesByField.entries(),
                            ]
                                .map(
                                    (
                                        [
                                            fieldKey,
                                            values,
                                        ],
                                    ) => [
                                        fieldKey,
                                        values.join(
                                            ' | ',
                                        ),
                                    ],
                                ),
                        ),
                };
            },
        );
}
`,
);


/* ========================================================================== */
/* 4. TARGET ANALYSIS — RETURN ALL ACTUAL ROWS + PRESERVE >20 FIELDS          */
/* ========================================================================== */

const analysisRel =
    'src/structure-scraping/target-analysis-service.ts';

let analysis =
    read(
        analysisRel,
    );


analysis =
    replaceOnce(
        analysis,
`import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';

`,
`import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';

import {
    buildTargetRecordRows,
    type TargetRecordRow,
} from './target-record-row.js';

`,
        'TargetAnalysisService record row import',
    );


analysis =
    replaceOnce(
        analysis,
`    recordAnalysis:
        TargetRecordAnalysis;

    /**
     * Technical evidence is returned only when input.debug
`,
`    recordAnalysis:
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
`,
        'TargetAnalysisResult recordRows',
    );


analysis =
    replaceOnce(
        analysis,
`const MIN_RECORD_SCHEMA_FIELDS =
    2;


export class TargetAnalysisService {
`,
`const MIN_RECORD_SCHEMA_FIELDS =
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
`,
        'semantic enrichment safety constant',
    );


analysis =
    replaceOnce(
        analysis,
`            recordAnalysis:
                recordSuggestions.recordAnalysis,

            ...(recordSuggestions.developerDiagnostics
`,
`            recordAnalysis:
                recordSuggestions.recordAnalysis,

            recordRows:
                recordSuggestions.recordRows,

            ...(recordSuggestions.developerDiagnostics
`,
        'analyze response recordRows',
    );


analysis =
    replaceOnce(
        analysis,
`        recordAnalysis:
            TargetRecordAnalysis;

        developerDiagnostics?:
`,
`        recordAnalysis:
            TargetRecordAnalysis;

        recordRows:
            TargetRecordRow[];

        developerDiagnostics?:
`,
        'analyzeRecordCollections return type',
    );


/*
 * There are exactly two "no selected collection" returns before the
 * successful record branch. Add an empty real-row list to each.
 */
const noRowsAnchor =
`                recordAnalysis: {
                    collectionDetected:
                        false,`;

let firstIndex =
    analysis.indexOf(
        noRowsAnchor,
    );

if (
    firstIndex < 0
) {
    throw new Error(
        'Could not locate first no-record return.',
    );
}


const firstDebugIndex =
    analysis.indexOf(
`                ...(debug
`,
        firstIndex,
    );

if (
    firstDebugIndex < 0
) {
    throw new Error(
        'Could not locate first no-record debug branch.',
    );
}


analysis =
    analysis.slice(
        0,
        firstDebugIndex,
    )
    + `                recordRows:
                    [],

`
    + analysis.slice(
        firstDebugIndex,
    );


/*
 * Re-find the second occurrence after the first insertion.
 */
const secondStart =
    analysis.indexOf(
        noRowsAnchor,
        firstIndex
        + noRowsAnchor.length,
    );

if (
    secondStart < 0
) {
    throw new Error(
        'Could not locate second no-record return.',
    );
}


const secondDebugIndex =
    analysis.indexOf(
`                ...(debug
`,
        secondStart,
    );

if (
    secondDebugIndex < 0
) {
    throw new Error(
        'Could not locate second no-record debug branch.',
    );
}


analysis =
    analysis.slice(
        0,
        secondDebugIndex,
    )
    + `                recordRows:
                    [],

`
    + analysis.slice(
        secondDebugIndex,
    );


analysis =
    replaceOnce(
        analysis,
`        return {
            suggestions,

            recordAnalysis,

            ...(debug
`,
`        return {
            suggestions,

            recordAnalysis,

            recordRows:
                buildTargetRecordRows(
                    best.collection,
                ),

            ...(debug
`,
        'successful recordRows',
    );


analysis =
    replaceOnce(
        analysis,
`        const candidates =
            createSemanticFieldCandidates(
                suggestions,
            );
`,
`        const semanticSuggestionsInput =
            suggestions.slice(
                0,
                MAX_SEMANTIC_ENRICHMENT_FIELDS,
            );


        const candidates =
            createSemanticFieldCandidates(
                semanticSuggestionsInput,
            );
`,
        'semantic deterministic-over-20 preservation',
    );


analysis =
    replaceOnce(
        analysis,
`                semanticStatus:
                    semanticSuggestions.length
                    === candidates.length
                        ? 'SUCCESS'
                        : semanticSuggestions.length > 0
                            ? 'PARTIAL'
                            : 'FAILED',
`,
`                semanticStatus:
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
`,
        'semantic status beyond 20',
    );


write(
    analysisRel,
    analysis,
);


/* ========================================================================== */
/* 5. EXACT UI — CSV = USER TITLES AS COLUMNS + ALL REAL RECORD ROWS          */
/* ========================================================================== */

const exactUiRel =
    'demo/structure-ui/exact-ui.js';

let exactUi =
    read(
        exactUiRel,
    );


exactUi =
    replaceOnce(
        exactUi,
`                ▣&nbsp;&nbsp;Export Plan (CSV)
`,
`                ▣&nbsp;&nbsp;Export Data (CSV)
`,
        'Export button label',
    );


const exportStart =
    exactUi.indexOf(
        '    function exportPreviewCsv() {',
    );

const exportEnd =
    exactUi.indexOf(
        '    function applyRowAccents() {',
        exportStart,
    );


if (
    exportStart < 0
    || exportEnd < 0
    || exportEnd <= exportStart
) {
    throw new Error(
        'Could not safely locate exportPreviewCsv() in exact-ui.js.',
    );
}


const replacementExport =
`    function exportPreviewCsv() {
        const suggestions =
            getSuggestions();

        const recordRows =
            Array.isArray(
                activeAnalysisResult
                    ?.recordRows,
            )
                ? activeAnalysisResult.recordRows
                : [];


        if (
            suggestions.length === 0
        ) {
            toast(
                'Analyze a page before exporting data.',
            );

            return;
        }


        if (
            recordRows.length === 0
        ) {
            toast(
                'No detected record rows are available to export.',
            );

            return;
        }


        const selection =
            getActiveSuggestionSelection();

        const edits =
            getActiveSuggestionEdits();


        /**
         * CSV columns come ONLY from user-selected fields.
         *
         * Header:
         *     USER DESIRED TITLE
         *
         * Cell:
         *     REAL detected value from that record
         */
        const columns =
            suggestions
                .map(
                    suggestion => {

                        const identity =
                            getSuggestionIdentity(
                                suggestion,
                            );


                        if (
                            !selection.has(
                                identity,
                            )
                        ) {

                            return null;
                        }


                        if (
                            typeof suggestion.recordFieldKey
                                !== 'string'
                            || suggestion.recordFieldKey
                                .trim()
                                .length === 0
                        ) {

                            return null;
                        }


                        const edit =
                            edits.get(
                                identity,
                            );


                        const userTitle =
                            typeof edit?.userDesiredTitle
                                === 'string'
                                ? edit.userDesiredTitle.trim()
                                : '';


                        return {
                            fieldKey:
                                suggestion.recordFieldKey,

                            title:
                                userTitle.length > 0
                                    ? userTitle
                                    : (
                                        suggestion.aiRecommendation
                                        ?? suggestion.fieldName
                                    ),
                        };
                    },
                )
                .filter(
                    column =>
                        column !== null,
                );


        if (
            columns.length === 0
        ) {
            toast(
                'Select at least one detected record field to export.',
            );

            return;
        }


        const rows = [
            columns.map(
                column =>
                    column.title,
            ),
        ];


        for (
            const record
            of recordRows
        ) {

            const values =
                record
                    && typeof record.values
                        === 'object'
                    && record.values !== null
                    && !Array.isArray(
                        record.values,
                    )
                    ? record.values
                    : {};


            rows.push(
                columns.map(
                    column => {

                        const value =
                            values[
                                column.fieldKey
                            ];


                        return (
                            typeof value
                                === 'string'
                                ? value
                                : ''
                        );
                    },
                ),
            );
        }


        const csv =
            rows
                .map(
                    row =>
                        row
                            .map(
                                csvEscape,
                            )
                            .join(
                                ',',
                            ),
                )
                .join(
                    '\\r\\n',
                );


        const blob =
            new Blob(
                [
                    '\\uFEFF',
                    csv,
                ],
                {
                    type:
                        'text/csv;charset=utf-8',
                },
            );


        const objectUrl =
            URL.createObjectURL(
                blob,
            );


        const link =
            document.createElement(
                'a',
            );


        link.href =
            objectUrl;

        link.download =
            'detected-records.csv';


        document.body.append(
            link,
        );


        link.click();
        link.remove();


        URL.revokeObjectURL(
            objectUrl,
        );


        toast(
            \`\${recordRows.length} record(s) exported across \${columns.length} selected field(s).\`,
        );
    }


`;


exactUi =
    exactUi.slice(
        0,
        exportStart,
    )
    + replacementExport
    + exactUi.slice(
        exportEnd,
    );


write(
    exactUiRel,
    exactUi,
);


/* ========================================================================== */
/* 6. REGRESSION TESTS                                                        */
/* ========================================================================== */

const recordRowTestRel =
    'src/structure-scraping/target-record-row.test.ts';


write(
    recordRowTestRel,
`import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    CollectionCandidate,
} from '../record-discovery/contracts/record-discovery.js';

import {
    buildTargetRecordRows,
} from './target-record-row.js';


describe(
    'buildTargetRecordRows',
    () => {

        it(
            'keeps every detected record and maps actual values by technical field identity',
            () => {

                const collection:
                    CollectionCandidate = {

                    collectionId:
                        'collection-1',

                    parentPath:
                        'main',

                    confidence:
                        0.95,

                    schema: [
                        {
                            fieldKey:
                                'field-title',

                            relativePath:
                                'h2',

                            occurrenceCount:
                                2,

                            coverage:
                                1,
                        },
                        {
                            fieldKey:
                                'field-location',

                            relativePath:
                                '.location',

                            occurrenceCount:
                                1,

                            coverage:
                                0.5,
                        },
                    ],

                    records: [
                        {
                            recordId:
                                'record-1',

                            rootPath:
                                '.record:nth(1)',

                            confidence:
                                0.9,

                            fields: [
                                {
                                    fieldKey:
                                        'field-title',

                                    value:
                                        'First value',

                                    relativePath:
                                        'h2',

                                    source:
                                        'REPEATED_SLOT',

                                    interaction:
                                        'CONTENT',

                                    confidence:
                                        0.9,
                                },
                                {
                                    fieldKey:
                                        'field-location',

                                    value:
                                        'First location',

                                    relativePath:
                                        '.location',

                                    source:
                                        'REPEATED_SLOT',

                                    interaction:
                                        'CONTENT',

                                    confidence:
                                        0.9,
                                },
                            ],
                        },
                        {
                            recordId:
                                'record-2',

                            rootPath:
                                '.record:nth(2)',

                            confidence:
                                0.9,

                            fields: [
                                {
                                    fieldKey:
                                        'field-title',

                                    value:
                                        'Second value',

                                    relativePath:
                                        'h2',

                                    source:
                                        'REPEATED_SLOT',

                                    interaction:
                                        'CONTENT',

                                    confidence:
                                        0.9,
                                },
                            ],
                        },
                    ],
                };


                expect(
                    buildTargetRecordRows(
                        collection,
                    ),
                ).toEqual([
                    {
                        recordId:
                            'record-1',

                        values: {
                            'field-title':
                                'First value',

                            'field-location':
                                'First location',
                        },
                    },
                    {
                        recordId:
                            'record-2',

                        values: {
                            'field-title':
                                'Second value',
                        },
                    },
                ]);
            },
        );


        it(
            'joins multiple actual values for one field without dropping the record',
            () => {

                const collection:
                    CollectionCandidate = {

                    collectionId:
                        'collection-2',

                    parentPath:
                        'main',

                    confidence:
                        0.9,

                    schema: [
                        {
                            fieldKey:
                                'field-tags',

                            relativePath:
                                '.tag',

                            occurrenceCount:
                                2,

                            coverage:
                                1,
                        },
                    ],

                    records: [
                        {
                            recordId:
                                'record-1',

                            rootPath:
                                '.record',

                            confidence:
                                0.9,

                            fields: [
                                {
                                    fieldKey:
                                        'field-tags',

                                    value:
                                        'Alpha',

                                    relativePath:
                                        '.tag:nth(1)',

                                    source:
                                        'REPEATED_SLOT',

                                    confidence:
                                        0.9,
                                },
                                {
                                    fieldKey:
                                        'field-tags',

                                    value:
                                        'Beta',

                                    relativePath:
                                        '.tag:nth(2)',

                                    source:
                                        'REPEATED_SLOT',

                                    confidence:
                                        0.9,
                                },
                            ],
                        },
                    ],
                };


                expect(
                    buildTargetRecordRows(
                        collection,
                    )[0]
                        ?.values[
                            'field-tags'
                        ],
                ).toBe(
                    'Alpha | Beta',
                );
            },
        );
    },
);
`,
);


const unlimitedTestRel =
    'src/structure-scraping/record-field-suggestion-curator.unlimited.test.ts';


write(
    unlimitedTestRel,
`import {
    describe,
    expect,
    it,
} from 'vitest';

import type {
    CollectionCandidate,
} from '../record-discovery/contracts/record-discovery.js';

import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';


describe(
    'RecordFieldSuggestionCurator unlimited user choices',
    () => {

        it(
            'does not truncate usable deterministic fields at 20',
            () => {

                const fieldCount =
                    25;


                const schema =
                    Array.from(
                        {
                            length:
                                fieldCount,
                        },
                        (
                            _,
                            index,
                        ) => ({
                            fieldKey:
                                \`field-\${index}\`,

                            label:
                                \`Field \${index}\`,

                            relativePath:
                                \`.field-\${index}\`,

                            occurrenceCount:
                                2,

                            coverage:
                                1,
                        }),
                    );


                const records =
                    [
                        0,
                        1,
                    ]
                        .map(
                            recordIndex => ({
                                recordId:
                                    \`record-\${recordIndex}\`,

                                rootPath:
                                    \`.record-\${recordIndex}\`,

                                confidence:
                                    0.95,

                                fields:
                                    schema.map(
                                        (
                                            field,
                                            fieldIndex,
                                        ) => ({
                                            fieldKey:
                                                field.fieldKey,

                                            label:
                                                field.label,

                                            value:
                                                \`record-\${recordIndex}-value-\${fieldIndex}\`,

                                            relativePath:
                                                field.relativePath,

                                            source:
                                                'REPEATED_SLOT' as const,

                                            interaction:
                                                'CONTENT' as const,

                                            confidence:
                                                0.9,
                                        }),
                                    ),
                            }),
                        );


                const collection:
                    CollectionCandidate = {

                    collectionId:
                        'collection-many-fields',

                    parentPath:
                        'main',

                    confidence:
                        0.95,

                    schema,

                    records,
                };


                const suggestions =
                    new RecordFieldSuggestionCurator()
                        .curate(
                            collection,
                        );


                expect(
                    suggestions.length,
                ).toBe(
                    fieldCount,
                );


                expect(
                    suggestions.length,
                ).toBeGreaterThan(
                    20,
                );
            },
        );
    },
);
`,
);


console.log('[Record CSV Export] Applied.');
console.log('- removed default 20-field user-choice limit');
console.log('- actual selected collection records are returned as recordRows');
console.log('- representativeValues remain UI preview only');
console.log('- CSV headers use USER DESIRED TITLE');
console.log('- CSV rows contain every detected record');
console.log('- only user-selected detected fields are exported');
console.log('- semantic AI remains bounded to first 20 fields; deterministic fields beyond 20 are preserved');
