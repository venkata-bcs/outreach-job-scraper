AGENTIC LOOP — DISCOVER POSITION FIX

This patch fixes the large empty gap visible on Discover Step 2.

Cause:
The workspace shell/grid and the new 3-step flow were both controlling the
layout. The Step 2 header and existing workbench were being stretched into
separate vertical grid rows. The existing cards also had a fixed 838px height.

Fix:
- Force Discover Step 2 and Step 3 into normal block flow.
- Put the flow heading immediately below the top bar.
- Put Discovered Structure + Page Preview directly below the heading.
- Use the available viewport height instead of fixed 838px cards.
- Preserve all existing discovery, preview, analysis and scraper behavior.

Install:
1. Extract this folder into:
   C:\Users\Vikas\scraper

2. Run:
   node discover-position-fix\install.mjs

3. Start:
   npx tsx demo\structure-ui\server.js

4. Open:
   http://127.0.0.1:4177/app#discover

5. Hard refresh:
   Ctrl + Shift + R
