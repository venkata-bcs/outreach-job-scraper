import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const uiDir = path.join(root, "demo", "structure-ui");
const cssPath = path.join(uiDir, "discover-flow.css");

if (!fs.existsSync(cssPath)) {
    throw new Error(
        "demo/structure-ui/discover-flow.css was not found. Install the 3-step Discover flow first.",
    );
}

const backup =
    cssPath
    + ".before-position-fix";

if (
    !fs.existsSync(
        backup,
    )
) {
    fs.copyFileSync(
        cssPath,
        backup,
    );
}

const patch = String.raw`

/* =========================================================
   DISCOVER FLOW — POSITIONING CORRECTION
   =========================================================
   The workspace shell can lay .exact-main out as a grid.
   In Step 2/3 that caused the new flow header and original
   workbench to occupy stretched grid rows, producing a large
   blank vertical gap.

   Force these steps back to normal document flow and size
   the existing cards to the available viewport.
   ========================================================= */


/* ---------- STEP 2: STRUCTURE + PREVIEW ---------- */

body[data-workspace-view="discover"][data-discover-step="structure"]
.exact-main {
    display: block !important;
    min-height: 0 !important;
    height: auto !important;
    align-content: initial !important;
}

body[data-workspace-view="discover"][data-discover-step="structure"]
.discover-flow-header {
    margin: 12px 0 12px !important;
    padding: 0 2px 4px !important;
}

body[data-workspace-view="discover"][data-discover-step="structure"]
.exact-workbench {
    display: block !important;
    margin: 0 !important;
    padding: 0 !important;
    min-height: 0 !important;
    height: auto !important;
}

body[data-workspace-view="discover"][data-discover-step="structure"]
.exact-left-workbench {
    display: block !important;
    width: 100% !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 !important;
}

body[data-workspace-view="discover"][data-discover-step="structure"]
.structure-discovery-preview-shell {
    display: grid !important;
    grid-template-columns:
        minmax(330px, .80fr)
        minmax(460px, 1.20fr) !important;

    gap: 14px !important;

    width: 100% !important;

    height:
        clamp(
            560px,
            calc(100vh - 235px),
            720px
        ) !important;

    min-height: 560px !important;
    max-height: 720px !important;

    margin: 0 !important;
    position: static !important;
    transform: none !important;
}

body[data-workspace-view="discover"][data-discover-step="structure"]
.structure-discovery-preview-shell
> .structure-section,

body[data-workspace-view="discover"][data-discover-step="structure"]
.structure-discovery-preview-shell
> .structure-preview-panel {
    height: 100% !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 !important;
}


/* ---------- STEP 3: SCRAPABLE FIELDS ---------- */

body[data-workspace-view="discover"][data-discover-step="fields"]
.exact-main {
    display: block !important;
    min-height: 0 !important;
    height: auto !important;
    align-content: initial !important;
}

body[data-workspace-view="discover"][data-discover-step="fields"]
.discover-flow-header {
    margin: 12px 0 12px !important;
    padding: 0 2px 4px !important;
}

body[data-workspace-view="discover"][data-discover-step="fields"]
.exact-workbench {
    display: block !important;
    margin: 0 !important;
    padding: 0 !important;
    min-height: 0 !important;
    height: auto !important;
}

body[data-workspace-view="discover"][data-discover-step="fields"]
.exact-data-host {
    display: block !important;
    width: 100% !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 !important;
}

body[data-workspace-view="discover"][data-discover-step="fields"]
.scrape-plan-live-preview {
    width: 100% !important;

    height:
        clamp(
            560px,
            calc(100vh - 285px),
            720px
        ) !important;

    min-height: 560px !important;
    max-height: 720px !important;

    margin: 0 !important;
}


/* Keep the action row immediately below the fields panel. */
body[data-workspace-view="discover"][data-discover-step="fields"]
.exact-data-actions {
    display: flex !important;
    margin-top: 12px !important;
}


/* ---------- SMALLER VIEWPORTS ---------- */

@media (max-height: 760px) {

    body[data-workspace-view="discover"][data-discover-step="structure"]
    .structure-discovery-preview-shell {
        height: 520px !important;
        min-height: 520px !important;
    }

    body[data-workspace-view="discover"][data-discover-step="fields"]
    .scrape-plan-live-preview {
        height: 520px !important;
        min-height: 520px !important;
    }
}
`;

let css =
    fs.readFileSync(
        cssPath,
        "utf8",
    );

const marker =
    "DISCOVER FLOW — POSITIONING CORRECTION";

if (
    css.includes(
        marker,
    )
) {
    const start =
        css.indexOf(
            "/* =========================================================\n   DISCOVER FLOW — POSITIONING CORRECTION",
        );

    if (
        start >= 0
    ) {
        css =
            css.slice(
                0,
                start,
            )
            .trimEnd()
            + "\n";
    }
}

css +=
    patch;

fs.writeFileSync(
    cssPath,
    css,
    "utf8",
);

console.log("");
console.log("[Discover Position Fix] Applied successfully.");
console.log("- Removed the large blank gap in Step 2");
console.log("- Structure and Page Preview now start directly below the flow header");
console.log("- Both panels use the available viewport height");
console.log("- Step 3 fields positioning corrected too");
console.log("- Existing discovery/preview/analyze logic unchanged");
console.log("- OpenRouter calls: 0");
console.log("");
console.log("Backup:");
console.log(backup);
console.log("");
