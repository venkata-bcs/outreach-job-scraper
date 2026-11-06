import fs from 'node:fs';
import path from 'node:path';

const root =
    process.cwd();

const file =
    path.join(
        root,
        'demo',
        'structure-ui',
        'exact-ui.js',
    );


if (
    !fs.existsSync(
        file,
    )
) {
    throw new Error(
        'demo/structure-ui/exact-ui.js not found.',
    );
}


let code =
    fs.readFileSync(
        file,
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
 * Validate that the correct exporter exists.
 */
if (
    !code.includes(
        "'detected-records.csv'",
    )
) {
    throw new Error(
        'New detected-records.csv exporter was not found.',
    );
}


if (
    !code.includes(
        'activeAnalysisResult.recordRows',
    )
) {
    throw new Error(
        'recordRows exporter was not found.',
    );
}


/**
 * Remove the fragile direct button listener.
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


const count =
    code.split(
        oldBinding,
    ).length - 1;


if (
    count === 1
) {

    code =
        code.replace(
            oldBinding,
            '',
        );

} else if (
    count > 1
) {

    throw new Error(
        `Found ${count} export button bindings. Stop before patching.`,
    );
}


/**
 * Install ONE delegated event handler.
 *
 * This survives:
 * - DOM rebuilds
 * - action-bar recreation
 * - button replacement
 */
const installAnchor =
`    function createBottom`;


const anchorIndex =
    code.indexOf(
        installAnchor,
    );


if (
    anchorIndex < 0
) {
    throw new Error(
        'Could not locate createBottom() anchor.',
    );
}


const delegatedHandler =
`    /**
     * Reliable CSV export event owner.
     *
     * The dashboard may rebuild its action buttons,
     * therefore bind at document level instead of
     * binding directly to one temporary button node.
     */
    if (
        document.documentElement
            .dataset
            .exactCsvExportBound
        !== 'true'
    ) {

        document.documentElement
            .dataset
            .exactCsvExportBound =
                'true';


        document.addEventListener(
            'click',
            event => {

                const element =
                    event.target
                    instanceof Element
                        ? event.target.closest(
                            '#exactExportPlan',
                        )
                        : null;


                if (
                    element === null
                ) {

                    return;
                }


                event.preventDefault();

                event.stopImmediatePropagation();


                console.log(
                    '[CSV Export] Export button clicked.',
                );


                console.log(
                    '[CSV Export] detected records:',
                    Array.isArray(
                        activeAnalysisResult
                            ?.recordRows,
                    )
                        ? activeAnalysisResult
                            .recordRows
                            .length
                        : 0,
                );


                try {

                    exportPreviewCsv();

                } catch (
                    error
                ) {

                    console.error(
                        '[CSV Export] Failed:',
                        error,
                    );


                    toast(
                        error instanceof Error
                            ? error.message
                            : 'CSV export failed.',
                    );
                }
            },
            true,
        );
    }


`;


code =
    code.slice(
        0,
        anchorIndex,
    )
    + delegatedHandler
    + code.slice(
        anchorIndex,
    );


fs.writeFileSync(
    file,
    code,
    'utf8',
);


console.log('');
console.log(
    '[Export Button Fix] Applied successfully.',
);

console.log(
    '- removed fragile direct click listener',
);

console.log(
    '- added persistent delegated Export Data handler',
);

console.log(
    '- DOM/button recreation no longer breaks export',
);

console.log(
    '- detected-records.csv exporter remains unchanged',
);

console.log('');