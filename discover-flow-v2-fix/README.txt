AGENTIC LOOP — DISCOVER FLOW V2 FIX

This fix was built from the uploaded scraper project itself.

Root cause found in the uploaded ZIP
------------------------------------
Multiple presentation layers were loaded at the same time:
- exact-ui.css / exact-ui.js
- workspace-shell.css / workspace-shell.js
- workspace-router.css / workspace-router.js
- discover-url-bar.css / discover-url-bar.js
- discover-flow.css / discover-flow.js

The last two patches were both overriding .exact-main, .exact-workbench and the
existing fixed-height discovery cards. That caused the large empty vertical gaps
and, depending on route state, could leave the real tree/preview workbench hidden.

V2 removes the two old Discover presentation assets from index.html and replaces
them with one controller.

Requested flow
--------------
Discover sidebar
  -> Step 1: Enter Website
  -> Step 2: Discovered Structure + Page Preview
  -> Step 3: Scrapable Data Fields

No new left-sidebar tab is added.

Install
-------
Extract this folder into:
C:\Users\Vikas\scraper

Run:
node discover-flow-v2-fix\install.mjs

Validate:
node --check demo\structure-ui\discover-flow-v2.js

Check old conflicting assets are no longer loaded:
findstr /n /i "discover-url-bar discover-flow.js discover-flow.css discover-flow-v2" demo\structure-ui\index.html

Start:
npx tsx demo\structure-ui\server.js

Open:
http://127.0.0.1:4177/app#discover

Hard refresh:
Ctrl + Shift + R

Expected
--------
Step 1:
Only a centered Enter Website card.

Step 2:
Header at the top, immediately followed by:
[ Discovered Structure ] [ Page Preview ]
No large blank gap.

Step 3:
Scrapable Data Fields occupies the full page width with the existing scrape actions.

The deterministic discovery engine and semantic analysis code are not changed.
