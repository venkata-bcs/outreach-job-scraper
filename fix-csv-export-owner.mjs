import fs from 'node:fs';
import path from 'node:path';

const root =
    process.cwd();

const appFile =
    path.join(
        root,
        'demo',
        'structure-ui',
        'app.js',
    );

const exactFile =
    path.join(
        root,
        'demo',
        'structure-ui',
        'exact-ui.js',
    );


if (
    !fs.existsSync(
        appFile,
    )
) {
    throw new Error(
        'demo/structure-ui/app.js was not found.',
    );
}


if (
    !fs.existsSync(
        exactFile,
    )
) {
    throw new Error(
        'demo/structure-ui/exact-ui.js was not found.',
    );
}


let app =
    fs.readFileSync(
        appFile,
        'utf8',
    )
        .replace(
            /\r\n/g,
            '\n',
        )
        .replace(
            /\r/g,
            '\n',
        );


const exact =
    fs.readFileSync(
        exactFile,
        'utf8',
    )
        .replace(
            /\r\n/g,
            '\n',
        )
        .replace(
            /\r/g,
            '\n',
        );


/**
 * Validate that the NEW exporter already exists
 * before disabling the legacy one.
 */
if (
    !exact.includes(
        "'detected-records.csv'",
    )
) {
    throw new Error(
        'exact-ui.js does not contain detected-records.csv.',
    );
}


if (
    !exact.includes(
        'activeAnalysisResult.recordRows',
    )
) {
    throw new Error(
        'exact-ui.js does not use recordRows.',
    );
}


/**
 * Remove the complete OLD exporter function
 * from app.js.
 */
const oldFunctionStart =
    app.indexOf(
        '    function exportPreviewCsv() {',
    );


const oldFunctionEnd =
    app.indexOf(
        '    function formatDiagnosticNumber(',
        oldFunctionStart,
    );


if (
    oldFunctionStart < 0
    || oldFunctionEnd < 0
) {
    throw new Error(
        'Could not locate legacy app.js exportPreviewCsv().',
    );
}


app =
    app.slice(
        0,
        oldFunctionStart,
    )
    + app.slice(
        oldFunctionEnd,
    );


/**
 * Remove the OLD button click listener.
 *
 * exact-ui.js remains the ONLY owner.
 */
const oldBinding =
`        actions
            .querySelector(
                '#exactExportPlan',
            )
            ?.addEventListener(
                'click',
                exportPreviewCsv,
            );

`;


const bindingCount =
    app.split(
        oldBinding,
    ).length
    - 1;


if (
    bindingCount !== 1
) {
    throw new Error(
        `Expected 1 old export binding, found ${bindingCount}.`,
    );
}


app =
    app.replace(
        oldBinding,
        '',
    );


/**
 * Final safety checks.
 */
if (
    app.includes(
        "'scrape-plan.csv'",
    )
) {
    throw new Error(
        'scrape-plan.csv still exists in active app.js.',
    );
}


if (
    app.includes(
        'function exportPreviewCsv()',
    )
) {
    throw new Error(
        'Old exportPreviewCsv function still exists in app.js.',
    );
}


fs.writeFileSync(
    appFile,
    app,
    'utf8',
);


console.log('');
console.log(
    '[CSV Export Ownership Fix] Applied successfully.',
);

console.log(
    '- removed old app.js scrape-plan exporter',
);

console.log(
    '- removed old app.js export click handler',
);

console.log(
    '- exact-ui.js is now the only CSV exporter',
);

console.log(
    '- detected-records.csv uses recordRows',
);

console.log('');