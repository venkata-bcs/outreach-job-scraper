import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir =
    path.dirname(
        fileURLToPath(
            import.meta.url,
        ),
    );

const root =
    process.cwd();

const uiDir =
    path.join(
        root,
        'demo',
        'structure-ui',
    );

const indexPath =
    path.join(
        uiDir,
        'index.html',
    );

const sourceJs =
    path.join(
        packageDir,
        'discover-flow-v2.js',
    );

const sourceCss =
    path.join(
        packageDir,
        'discover-flow-v2.css',
    );

const targetJs =
    path.join(
        uiDir,
        'discover-flow-v2.js',
    );

const targetCss =
    path.join(
        uiDir,
        'discover-flow-v2.css',
    );

const serverCandidates = [
    path.join(
        uiDir,
        'server.ts',
    ),

    path.join(
        uiDir,
        'server.js',
    ),
];

for (
    const required
    of [
        indexPath,
        sourceJs,
        sourceCss,
    ]
) {
    if (
        !fs.existsSync(
            required,
        )
    ) {
        throw new Error(
            `Required file not found: ${required}`,
        );
    }
}

function backup(
    file,
) {
    if (
        !fs.existsSync(
            file,
        )
    ) {
        return;
    }

    const destination =
        file
        + '.before-discover-flow-v2';

    if (
        !fs.existsSync(
            destination,
        )
    ) {
        fs.copyFileSync(
            file,
            destination,
        );
    }
}

backup(
    indexPath,
);

for (
    const server
    of serverCandidates
) {
    backup(
        server,
    );
}

fs.copyFileSync(
    sourceJs,
    targetJs,
);

fs.copyFileSync(
    sourceCss,
    targetCss,
);

let html =
    fs.readFileSync(
        indexPath,
        'utf8',
    );

/*
 * Remove the two previous Discover presentation experiments.
 * They are the conflicting layers that caused the large gaps
 * and disappearing workbench.
 */
html =
    html.replace(
        /\s*<link[^>]*href=["']\/discover-url-bar\.css["'][^>]*>/giu,
        '',
    );

html =
    html.replace(
        /\s*<link[^>]*href=["']\/discover-flow\.css["'][^>]*>/giu,
        '',
    );

html =
    html.replace(
        /\s*<script[^>]*src=["']\/discover-url-bar\.js["'][^>]*><\/script>/giu,
        '',
    );

html =
    html.replace(
        /\s*<script[^>]*src=["']\/discover-flow\.js["'][^>]*><\/script>/giu,
        '',
    );

html =
    html.replace(
        /\s*<link[^>]*href=["']\/discover-flow-v2\.css["'][^>]*>/giu,
        '',
    );

html =
    html.replace(
        /\s*<script[^>]*src=["']\/discover-flow-v2\.js["'][^>]*><\/script>/giu,
        '',
    );

const styleAnchor =
    html.includes(
        '/workspace-router.css',
    )
        ? /<link[^>]*href=["']\/workspace-router\.css["'][^>]*>/iu
        : /<link[^>]*href=["']\/exact-ui\.css["'][^>]*>/iu;

const styleMatch =
    html.match(
        styleAnchor,
    );

if (
    styleMatch === null
) {
    throw new Error(
        'Could not locate the workspace stylesheet anchor in index.html.',
    );
}

html =
    html.replace(
        styleMatch[0],
        styleMatch[0]
        + '\n    <link rel="stylesheet" href="/discover-flow-v2.css">',
    );

const scriptAnchor =
    html.includes(
        '/workspace-router.js',
    )
        ? '<script src="/workspace-router.js"></script>'
        : '<script src="/workspace-shell.js"></script>';

if (
    !html.includes(
        scriptAnchor,
    )
) {
    throw new Error(
        'Could not locate the workspace script anchor in index.html.',
    );
}

html =
    html.replace(
        scriptAnchor,
        scriptAnchor
        + '\n    <script src="/discover-flow-v2.js"></script>',
    );

fs.writeFileSync(
    indexPath,
    html,
    'utf8',
);

for (
    const serverPath
    of serverCandidates
) {
    if (
        !fs.existsSync(
            serverPath,
        )
    ) {
        continue;
    }

    let server =
        fs.readFileSync(
            serverPath,
            'utf8',
        );

    if (
        server.includes(
            "'/discover-flow-v2.js'",
        )
        && server.includes(
            "'/discover-flow-v2.css'",
        )
    ) {
        continue;
    }

    const patterns = [
        /^(\s*)\[\r?\n(\s*)'\/workspace-router\.css',/m,
        /^(\s*)\[\r?\n(\s*)'\/workspace-controls\.css',/m,
        /^(\s*)\[\r?\n(\s*)'\/exact-ui\.css',/m,
    ];

    let match =
        null;

    for (
        const pattern
        of patterns
    ) {
        match =
            server.match(
                pattern,
            );

        if (
            match !== null
        ) {
            break;
        }
    }

    if (
        match === null
    ) {
        throw new Error(
            `Could not locate the static asset map in ${serverPath}.`,
        );
    }

    const itemIndent =
        match[1];

    const innerIndent =
        match[2];

    const propertyIndent =
        innerIndent
        + '    ';

    const entries =
`${itemIndent}[
${innerIndent}'/discover-flow-v2.css',
${innerIndent}{
${propertyIndent}filename: 'discover-flow-v2.css',
${propertyIndent}contentType: 'text/css; charset=utf-8',
${innerIndent}},
${itemIndent}],
${itemIndent}[
${innerIndent}'/discover-flow-v2.js',
${innerIndent}{
${propertyIndent}filename: 'discover-flow-v2.js',
${propertyIndent}contentType: 'text/javascript; charset=utf-8',
${innerIndent}},
${itemIndent}],
`;

    server =
        server.replace(
            match[0],
            entries
            + match[0],
        );

    fs.writeFileSync(
        serverPath,
        server,
        'utf8',
    );
}

console.log('');
console.log(
    '[Discover Flow V2] Installed successfully.',
);
console.log(
    '- Removed old discover-url-bar and discover-flow assets from index.html',
);
console.log(
    '- Installed one unified Discover presentation controller',
);
console.log(
    '- Step 1: Enter Website',
);
console.log(
    '- Step 2: Discovered Structure + Preview',
);
console.log(
    '- Step 3: Scrapable Data Fields',
);
console.log(
    '- No new sidebar tab added',
);
console.log(
    '- Existing discovery/preview/analyze/scrape engine unchanged',
);
console.log(
    '- OpenRouter calls from installer: 0',
);
console.log('');
