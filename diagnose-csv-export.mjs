import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const searchRoots = [
    'demo',
    'src',
];

const needles = [
    'scrape-plan.csv',
    'detected-records.csv',
    'DETECTED RECORD VALUES',
    'USER DESIRED TITLE',
    'exportPreviewCsv',
    'representativeValues',
    'recordRows',
];

function walk(directory) {

    const results = [];

    if (
        !fs.existsSync(
            directory,
        )
    ) {
        return results;
    }

    for (
        const entry
        of fs.readdirSync(
            directory,
            {
                withFileTypes:
                    true,
            },
        )
    ) {

        const full =
            path.join(
                directory,
                entry.name,
            );

        if (
            entry.isDirectory()
        ) {

            if (
                [
                    'node_modules',
                    '.git',
                    'dist',
                    'build',
                    '.next',
                ].includes(
                    entry.name,
                )
            ) {
                continue;
            }

            results.push(
                ...walk(
                    full,
                ),
            );

            continue;
        }

        if (
            !/\.(js|mjs|cjs|ts|tsx|html)$/iu.test(
                entry.name,
            )
        ) {
            continue;
        }

        results.push(
            full,
        );
    }

    return results;
}


console.log('');
console.log(
    '=== CSV EXPORT DIAGNOSTIC ===',
);
console.log('');


const files =
    searchRoots.flatMap(
        folder =>
            walk(
                path.join(
                    root,
                    folder,
                ),
            ),
    );


for (
    const needle
    of needles
) {

    console.log(
        `\n>>> SEARCH: ${needle}`,
    );

    let matches =
        0;

    for (
        const file
        of files
    ) {

        let text;

        try {

            text =
                fs.readFileSync(
                    file,
                    'utf8',
                );

        } catch {

            continue;
        }


        if (
            !text.includes(
                needle,
            )
        ) {
            continue;
        }


        matches +=
            1;


        const relative =
            path.relative(
                root,
                file,
            );


        console.log(
            `FOUND: ${relative}`,
        );


        const lines =
            text.split(
                /\r?\n/u,
            );


        lines.forEach(
            (
                line,
                index,
            ) => {

                if (
                    line.includes(
                        needle,
                    )
                ) {

                    console.log(
                        `  ${index + 1}: ${line.trim()}`,
                    );
                }
            },
        );
    }


    if (
        matches === 0
    ) {

        console.log(
            'NOT FOUND',
        );
    }
}


console.log('');
console.log(
    '=== IMPORTANT FILE CHECK ===',
);
console.log('');


const importantFiles = [
    'demo/structure-ui/app.js',
    'demo/structure-ui/exact-ui.js',
    'demo/structure-ui/index.html',
    'src/structure-scraping/target-analysis-service.ts',
    'src/structure-scraping/target-record-row.ts',
];


for (
    const relative
    of importantFiles
) {

    const full =
        path.join(
            root,
            relative,
        );


    console.log(
        `${relative}: ${
            fs.existsSync(
                full,
            )
                ? 'EXISTS'
                : 'MISSING'
        }`,
    );
}


console.log('');
console.log(
    '=== END DIAGNOSTIC ===',
);