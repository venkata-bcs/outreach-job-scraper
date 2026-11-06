Agentic Loop Workspace Routing Fix

1. Extract this folder into:
   C:\Users\Vikas\scraper

2. From C:\Users\Vikas\scraper run:
   node workspace-routing-fix\install.mjs

3. Validate:
   node --check demo\structure-ui\workspace-router.js

4. Start:
   npx tsx demo\structure-ui\server.js

5. Hard refresh:
   Ctrl + Shift + R

6. Test:
   http://127.0.0.1:4177/app#objectives
   http://127.0.0.1:4177/app#discover

Expected:
- #objectives shows only the Objectives workspace page.
- #discover shows the existing Structure Discovery dashboard.
- Sidebar buttons switch routes instead of stacking pages.
