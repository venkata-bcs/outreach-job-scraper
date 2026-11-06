AGENTIC LOOP — DISCOVER FLOW RECOVERY V3

This fix is based on the uploaded scraper(1).zip.

ROOT CAUSE FOUND
----------------
The project was loading the Exact Dashboard twice:

1. A full dashboard adapter embedded at the END of demo/structure-ui/app.js
2. demo/structure-ui/exact-ui.js

The embedded copy also injected its CSS dynamically into <head> AFTER the normal
stylesheets loaded. That late CSS kept overriding the Discover-flow fixes.

On top of that, these older presentation layers were all loaded together:
- discover-url-bar
- discover-flow
- discover-position-fix / later replacements

V3 removes the conflicting presentation stack instead of adding another layer.

FINAL DISCOVER FLOW
-------------------
Discover
  |
  +-- STEP 1: Enter Website
  |      [URL] [Discover Website]
  |
  +-- STEP 2: Discovered Structure + Page Preview
  |      [Tree] [Preview]
  |
  +-- STEP 3: Scrapable Data Fields
         [Fields]
         [Clear] [Export CSV] [Scrape Selected Data]

No new left-sidebar item is added.

INSTALL
-------
1. Extract this folder into:
   C:\Users\Vikas\scraper

2. Run:
   node discover-flow-recovery-v3\install.mjs

3. Validate all three JavaScript files:
   node --check demo\structure-ui\app.js
   node --check demo\structure-ui\exact-ui.js
   node --check demo\structure-ui\workspace-shell.js

4. Confirm old Discover assets are no longer loaded:
   findstr /n /i "discover-url-bar discover-flow.css discover-flow.js discover-flow-v2 discover-flow-v3" demo\structure-ui\index.html

   EXPECTED: no output.

5. Start:
   npx tsx demo\structure-ui\server.js

6. Open:
   http://127.0.0.1:4177/app#discover

7. Hard refresh:
   Ctrl + Shift + R

TEST
----
A. Click Discover in the sidebar:
   Only Step 1 should show.

B. Enter a URL and click Discover Website:
   After successful discovery, Step 2 should show immediately at the top.
   Tree and Preview must be side-by-side.

C. Click a previewable page in the tree:
   Existing selection/preview logic runs first.
   Then Step 3 opens with the existing Scrapable Data Fields UI.

D. Click Back to Structure:
   Step 2 returns.

No OpenRouter call is made merely by moving through these steps.
Semantic AI still runs only when the existing Analyze Scrapable Data action is used.

BACKUPS
-------
The installer creates:
- app.js.before-discover-flow-recovery-v3
- index.html.before-discover-flow-recovery-v3
- workspace-shell.js.before-discover-flow-recovery-v3
- workspace-shell.css.before-discover-flow-recovery-v3
