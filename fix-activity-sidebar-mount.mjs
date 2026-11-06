import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const indexPath =
    path.join(
        root,
        'demo',
        'structure-ui',
        'index.html',
    );

const activityPath =
    path.join(
        root,
        'demo',
        'structure-ui',
        'activity-ui.js',
    );

const cssPath =
    path.join(
        root,
        'demo',
        'structure-ui',
        'activity-ui.css',
    );


for (const file of [
    indexPath,
    activityPath,
    cssPath,
]) {
    if (!fs.existsSync(file)) {
        throw new Error(
            `Required file missing: ${file}`,
        );
    }
}


/* ==========================================================
   1. MAKE SURE INDEX REALLY LOADS ACTIVITY FILES
   ========================================================== */

let html =
    fs.readFileSync(
        indexPath,
        'utf8',
    );


if (
    !html.includes(
        '/activity-ui.css',
    )
) {
    const anchor =
        '<link\n'
        + '        rel="stylesheet"\n'
        + '        href="/exact-ui.css"\n'
        + '    >';

    if (
        !html.includes(
            anchor,
        )
    ) {
        throw new Error(
            'Could not locate exact-ui.css.',
        );
    }

    html =
        html.replace(
            anchor,
            anchor
            + '\n\n'
            + '    <link\n'
            + '        rel="stylesheet"\n'
            + '        href="/activity-ui.css"\n'
            + '    >',
        );
}


if (
    !html.includes(
        '/activity-ui.js',
    )
) {
    const anchor =
        '<script src="/exact-ui.js"></script>';

    if (
        !html.includes(
            anchor,
        )
    ) {
        throw new Error(
            'Could not locate exact-ui.js.',
        );
    }

    html =
        html.replace(
            anchor,
            anchor
            + '\n'
            + '    <script src="/activity-ui.js"></script>',
        );
}


fs.writeFileSync(
    indexPath,
    html,
    'utf8',
);


/* ==========================================================
   2. FIX SIDEBAR MOUNT TIMING
   ========================================================== */

let js =
    fs.readFileSync(
        activityPath,
        'utf8',
    );


const oldCreateStart =
`  function createSidebarButton() {

    const nav =
      document.querySelector(
        '.exact-nav',
      );`;


const newCreateStart =
`  function createSidebarButton() {

    if (
      document.getElementById(
        'agenticActivityNav',
      )
    ) {
      return true;
    }

    const nav =
      document.querySelector(
        '.exact-nav',
      );`;


if (
    js.includes(
        oldCreateStart,
    )
) {
    js =
        js.replace(
            oldCreateStart,
            newCreateStart,
        );
}


/*
 * Change the early exit so caller knows
 * sidebar is not ready yet.
 */
const oldMissingSidebar =
`    if (
      !nav
      || !sidebar
    ) {
      return;
    }`;


const newMissingSidebar =
`    if (
      !nav
      || !sidebar
    ) {
      return false;
    }`;


if (
    js.includes(
        oldMissingSidebar,
    )
) {
    js =
        js.replace(
            oldMissingSidebar,
            newMissingSidebar,
        );
}


/*
 * Return success once the button/status were created.
 */
const createFunctionEndAnchor =
`    if (
      spacer
    ) {

      sidebar.insertBefore(
        miniStatus,
        spacer,
      );
    }
  }


  function classify(`;


const createFunctionEndReplacement =
`    if (
      spacer
    ) {

      sidebar.insertBefore(
        miniStatus,
        spacer,
      );
    }

    return true;
  }


  function ensureActivitySidebar() {

    const mounted =
      createSidebarButton();


    if (
      mounted
    ) {
      return;
    }


    setTimeout(
      ensureActivitySidebar,
      100,
    );
  }


  function classify(`;


if (
    js.includes(
        createFunctionEndAnchor,
    )
) {
    js =
        js.replace(
            createFunctionEndAnchor,
            createFunctionEndReplacement,
        );
}


/*
 * Replace the one-shot sidebar mount
 * with the retrying mount.
 */
const oldMount =
`    createSidebarButton();

    monitorFetch();`;


const newMount =
`    ensureActivitySidebar();

    monitorFetch();`;


if (
    js.includes(
        oldMount,
    )
) {
    js =
        js.replace(
            oldMount,
            newMount,
        );
}


if (
    !js.includes(
        'function ensureActivitySidebar()',
    )
) {
    throw new Error(
        'Could not install Activity sidebar retry logic. File structure differs.',
    );
}


fs.writeFileSync(
    activityPath,
    js,
    'utf8',
);


console.log('');
console.log(
    '[Activity Sidebar Fix] Applied successfully.',
);

console.log(
    '- Activity assets confirmed in index.html',
);

console.log(
    '- Sidebar now waits for Exact Dashboard to exist',
);

console.log(
    '- Duplicate Activity buttons prevented',
);

console.log(
    '- Scraper engine unchanged',
);

console.log(
    '- OpenRouter calls: 0',
);

console.log('');