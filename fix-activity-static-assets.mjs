import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const candidates = [
    path.join(
        root,
        'demo',
        'structure-ui',
        'server.ts',
    ),

    path.join(
        root,
        'demo',
        'structure-ui',
        'server.js',
    ),
];

let patchedCount = 0;


for (
    const file
    of candidates
) {

    if (
        !fs.existsSync(
            file,
        )
    ) {
        continue;
    }


    let text =
        fs.readFileSync(
            file,
            'utf8',
        );


    if (
        text.includes(
            "'/activity-ui.js'",
        )
        && text.includes(
            "'/activity-ui.css'",
        )
    ) {

        console.log(
            `[Activity Assets] Already present: ${file}`,
        );

        continue;
    }


    const marker =
        /^(\s*)\[\r?\n(\s*)'\/workspace-controls\.css',/m;


    const match =
        text.match(
            marker,
        );


    if (
        match === null
    ) {

        console.log(
            `[Activity Assets] Static asset map marker not found: ${file}`,
        );

        continue;
    }


    const itemIndent =
        match[1];

    const innerIndent =
        match[2];

    const propertyIndent =
        innerIndent
        + '    ';


    const activityEntries =
`${itemIndent}[
${innerIndent}'/activity-ui.css',
${innerIndent}{
${propertyIndent}filename: 'activity-ui.css',
${propertyIndent}contentType: 'text/css; charset=utf-8',
${innerIndent}},
${itemIndent}],
${itemIndent}[
${innerIndent}'/activity-ui.js',
${innerIndent}{
${propertyIndent}filename: 'activity-ui.js',
${propertyIndent}contentType: 'text/javascript; charset=utf-8',
${innerIndent}},
${itemIndent}],
`;


    text =
        text.replace(
            marker,
            activityEntries
            + match[0],
        );


    fs.writeFileSync(
        file,
        text,
        'utf8',
    );


    patchedCount +=
        1;


    console.log(
        `[Activity Assets] Patched: ${file}`,
    );
}


if (
    patchedCount === 0
) {

    const alreadyConfigured =
        candidates
            .filter(
                file =>
                    fs.existsSync(
                        file,
                    ),
            )
            .every(
                file => {

                    const text =
                        fs.readFileSync(
                            file,
                            'utf8',
                        );


                    return (
                        text.includes(
                            "'/activity-ui.js'",
                        )
                        && text.includes(
                            "'/activity-ui.css'",
                        )
                    );
                },
            );


    if (
        !alreadyConfigured
    ) {

        throw new Error(
            'Could not patch the Structure UI static asset map.',
        );
    }
}


console.log('');
console.log(
    '[Activity Static Assets] Fix complete.',
);

console.log(
    '- /activity-ui.css is now served',
);

console.log(
    '- /activity-ui.js is now served',
);

console.log(
    '- Scraper engine unchanged',
);

console.log(
    '- OpenRouter calls: 0',
);

console.log('');