import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const p = rel => path.join(root, rel);

const read = rel => {
  if (!fs.existsSync(p(rel))) {
    throw new Error(
      `Missing ${rel}. Run from C:\\Users\\Vikas\\scraper.`,
    );
  }

  return fs.readFileSync(p(rel), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
};

const write = (rel, text) =>
  fs.writeFileSync(
    p(rel),
    text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'),
    'utf8',
  );

function one(text, before, after, label) {
  const count =
    text.split(before).length - 1;

  if (count !== 1) {
    throw new Error(
      `${label}: expected 1 anchor, found ${count}. No unsafe patch applied.`,
    );
  }

  return text.replace(
    before,
    after,
  );
}


// 1) Remove 20-field limit from deterministic record fields.

const recordCuratorFile =
  'src/structure-scraping/record-field-suggestion-curator.ts';

let recordCurator =
  read(recordCuratorFile);

if (
  recordCurator.includes(
    'const MAX_SUGGESTIONS =',
  )
) {
  recordCurator =
    one(
      recordCurator,
`const MAX_SUGGESTIONS =
    20;


`,
      '',
      'record MAX_SUGGESTIONS',
    );

  recordCurator =
    one(
      recordCurator,
`                )
                .slice(
                    0,
                    MAX_SUGGESTIONS,
                );`,
`                );`,
      'record MAX_SUGGESTIONS slice',
    );
}

write(
  recordCuratorFile,
  recordCurator,
);


// 2) Remove default 20-field limit from deterministic fallback fields.

const usefulFile =
  'src/structure-scraping/useful-field-curator.ts';

let useful =
  read(usefulFile);

if (
  useful.includes(
`        maxSuggestions:
            20,`,
  )
) {
  useful =
    one(
      useful,
`        maxSuggestions:
            20,`,
`        // Do not arbitrarily cap deterministic fields offered to the user.
        maxSuggestions:
            Number.MAX_SAFE_INTEGER,`,
      'fallback maxSuggestions',
    );
}

write(
  usefulFile,
  useful,
);


// 3) Create real record rows.
// One detected record = one export row.

const rowsFile =
  'src/structure-scraping/target-record-row.ts';

write(
  rowsFile,
`import type { CollectionCandidate } from '../record-discovery/contracts/record-discovery.js';


export type TargetRecordRow = {

    recordId:
        string;

    /**
     * technical fieldKey -> REAL value(s)
     * from this exact record.
     *
     * These are NOT representativeValues.
     */
    values:
        Readonly<
            Record<
                string,
                string
            >
        >;
};


export function buildTargetRecordRows(
    collection:
        CollectionCandidate,
): TargetRecordRow[] {

    return collection.records.map(
        record => {

            const grouped =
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
                    value.length
                    === 0
                ) {
                    continue;
                }


                const existing =
                    grouped.get(
                        field.fieldKey,
                    );


                if (
                    existing
                    === undefined
                ) {

                    grouped.set(
                        field.fieldKey,
                        [
                            value,
                        ],
                    );

                } else if (
                    !existing.includes(
                        value,
                    )
                ) {

                    existing.push(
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
                            ...grouped.entries(),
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


// 4) Make TargetAnalysisService expose actual record rows.

const analysisFile =
  'src/structure-scraping/target-analysis-service.ts';

let analysis =
  read(analysisFile);


if (
  !analysis.includes(
    "from './target-record-row.js';",
  )
) {
  analysis =
    one(
      analysis,
`import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';`,
`import {
    RecordFieldSuggestionCurator,
} from './record-field-suggestion-curator.js';

import {
    buildTargetRecordRows,
    type TargetRecordRow,
} from './target-record-row.js';`,
      'target-record-row import',
    );
}


if (
  !analysis.includes(
`    recordRows:
        TargetRecordRow[];`,
  )
) {
  analysis =
    one(
      analysis,
`    recordAnalysis:
        TargetRecordAnalysis;

    /**
     * Technical evidence is returned only when input.debug`,
`    recordAnalysis:
        TargetRecordAnalysis;

    /**
     * REAL rows from the selected deterministic
     * record collection.
     *
     * CSV export uses these rows.
     * representativeValues remain preview-only.
     */
    recordRows:
        TargetRecordRow[];

    /**
     * Technical evidence is returned only when input.debug`,
      'TargetAnalysisResult recordRows',
    );
}


if (
  !analysis.includes(
`            recordRows:
                recordSuggestions.recordRows,`,
  )
) {
  analysis =
    one(
      analysis,
`            recordAnalysis:
                recordSuggestions.recordAnalysis,

            ...(recordSuggestions.developerDiagnostics`,
`            recordAnalysis:
                recordSuggestions.recordAnalysis,

            recordRows:
                recordSuggestions.recordRows,

            ...(recordSuggestions.developerDiagnostics`,
      'analysis response recordRows',
    );
}


if (
  !analysis.includes(
`        recordRows:
            TargetRecordRow[];`,
  )
) {
  analysis =
    one(
      analysis,
`        recordAnalysis:
            TargetRecordAnalysis;

        developerDiagnostics?:`,
`        recordAnalysis:
            TargetRecordAnalysis;

        recordRows:
            TargetRecordRow[];

        developerDiagnostics?:`,
      'analyzeRecordCollections return type',
    );
}


// Add recordRows: [] to both no-collection returns.

const methodStart =
  analysis.indexOf(
    '    private analyzeRecordCollections(',
  );

const successStart =
  analysis.indexOf(
    '        const suggestions =',
    methodStart,
  );

if (
  methodStart < 0
  || successStart < 0
) {
  throw new Error(
    'Could not locate analyzeRecordCollections().',
  );
}


let head =
  analysis.slice(
    methodStart,
    successStart,
  );


const emptyRowsText =
`                recordRows:
                    [],

`;


if (
  (
    head.match(
      /recordRows:\n\s*\[\],/g,
    )
    ?? []
  ).length < 2
) {

  const anchor =
`                ...(debug
`;

  const count =
    head.split(anchor)
      .length - 1;


  if (
    count !== 2
  ) {
    throw new Error(
      `Expected 2 no-record debug branches, found ${count}.`,
    );
  }


  let cursor = 0;
  let rebuilt = '';


  for (
    let i = 0;
    i < 2;
    i += 1
  ) {

    const at =
      head.indexOf(
        anchor,
        cursor,
      );


    rebuilt +=
      head.slice(
        cursor,
        at,
      )
      + emptyRowsText
      + anchor;


    cursor =
      at
      + anchor.length;
  }


  rebuilt +=
    head.slice(
      cursor,
    );


  analysis =
    analysis.slice(
      0,
      methodStart,
    )
    + rebuilt
    + analysis.slice(
      successStart,
    );
}


if (
  !analysis.includes(
`            recordRows:
                buildTargetRecordRows(
                    best.collection,
                ),`,
  )
) {
  analysis =
    one(
      analysis,
`        return {
            suggestions,

            recordAnalysis,

            ...(debug`,
`        return {
            suggestions,

            recordAnalysis,

            recordRows:
                buildTargetRecordRows(
                    best.collection,
                ),

            ...(debug`,
      'successful recordRows',
    );
}


write(
  analysisFile,
  analysis,
);


// 5) Replace old vertical Scrape Plan CSV
// with a real record-table CSV.

const uiFile =
  'demo/structure-ui/exact-ui.js';

let ui =
  read(uiFile)
    .replaceAll(
      'Export Plan (CSV)',
      'Export Data (CSV)',
    );


const exportStart =
  ui.indexOf(
    '    function exportPreviewCsv() {',
  );

const exportEnd =
  ui.indexOf(
    '    function applyRowAccents() {',
    exportStart,
  );


if (
  exportStart < 0
  || exportEnd < 0
) {
  throw new Error(
    'Could not locate exportPreviewCsv().',
  );
}


const exporter =
`    function exportPreviewCsv() {

        const suggestions =
            getSuggestions();


        const detectedRecords =
            Array.isArray(
                activeAnalysisResult
                    ?.recordRows,
            )
                ? activeAnalysisResult.recordRows
                : [];


        if (
            suggestions.length
            === 0
        ) {

            toast(
                'Analyze a page before exporting data.',
            );

            return;
        }


        if (
            detectedRecords.length
            === 0
        ) {

            toast(
                'No actual detected record rows are available to export.',
            );

            return;
        }


        const selection =
            getActiveSuggestionSelection();


        const edits =
            getActiveSuggestionEdits();


        /**
         * Only user-selected fields become CSV columns.
         *
         * USER DESIRED TITLE
         *     = CSV column name.
         *
         * Real detected record
         *     = CSV row.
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


                        const fieldKey =
                            suggestion
                                .recordFieldKey;


                        if (
                            typeof fieldKey
                                !== 'string'
                            || fieldKey
                                .trim()
                                .length === 0
                        ) {

                            return null;
                        }


                        const edit =
                            edits.get(
                                identity,
                            );


                        const editedTitle =
                            typeof edit
                                ?.userDesiredTitle
                                === 'string'
                                ? edit
                                    .userDesiredTitle
                                    .trim()
                                : '';


                        return {

                            fieldKey,

                            /**
                             * AI is NOT required for export.
                             */
                            title:
                                editedTitle.length
                                    > 0
                                    ? editedTitle
                                    : suggestion
                                        .fieldName,
                        };
                    },
                )
                .filter(
                    column =>
                        column !== null,
                );


        if (
            columns.length
            === 0
        ) {

            toast(
                'Select at least one detected record field to export.',
            );

            return;
        }


        /**
         * First CSV row = user desired titles.
         */
        const rows = [
            columns.map(
                column =>
                    column.title,
            ),
        ];


        /**
         * Every following row = one REAL detected record.
         */
        for (
            const record
            of detectedRecords
        ) {

            const values =
                (
                    record
                    && typeof record.values
                        === 'object'
                    && record.values
                        !== null
                    && !Array.isArray(
                        record.values,
                    )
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


        /**
         * UTF-8 BOM helps Excel preserve
         * symbols such as ₹.
         */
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
            String(
                detectedRecords.length,
            )
            + ' record(s) exported across '
            + String(
                columns.length,
            )
            + ' selected field(s).',
        );
    }


`;


ui =
  ui.slice(
    0,
    exportStart,
  )
  + exporter
  + ui.slice(
    exportEnd,
  );


write(
  uiFile,
  ui,
);


// 6) Sanity checks.

const finalAnalysis =
  read(analysisFile);

const finalUi =
  read(uiFile);

const finalRecordCurator =
  read(recordCuratorFile);


if (
  !finalAnalysis.includes(
    'buildTargetRecordRows(',
  )
  || !finalAnalysis.includes(
    'recordRows:',
  )
) {
  throw new Error(
    'Sanity check failed: recordRows not wired into TargetAnalysisService.',
  );
}


if (
  !finalUi.includes(
    "'detected-records.csv'",
  )
  || finalUi.includes(
    "'scrape-plan.csv'",
  )
) {
  throw new Error(
    'Sanity check failed: old scrape-plan CSV exporter still exists.',
  );
}


if (
  finalRecordCurator.includes(
    'MAX_SUGGESTIONS',
  )
) {
  throw new Error(
    'Sanity check failed: deterministic record-field limit still exists.',
  );
}


console.log(
  '[Actual Record CSV Export] Applied successfully.',
);

console.log(
  '- one actual detected record = one CSV row',
);

console.log(
  '- USER DESIRED TITLE = CSV column header',
);

console.log(
  '- only checked/user-selected fields are exported',
);

console.log(
  '- representativeValues are preview-only',
);

console.log(
  '- deterministic fields are not capped at 20',
);

console.log(
  '- OpenRouter/AI is not required for export',
);

console.log(
  '- output filename: detected-records.csv',
);