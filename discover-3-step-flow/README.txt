Discover 3-Step Flow

1. Extract into:
   C:\Users\Vikas\scraper

2. Run:
   node discover-3-step-flow\install.mjs

3. Validate:
   node --check demo\structure-ui\discover-flow.js

4. Start:
   npx tsx demo\structure-ui\server.js

5. Open:
   http://127.0.0.1:4177/app#discover

6. Hard refresh:
   Ctrl + Shift + R

Expected:
Step 1: Enter Website URL only
Step 2: Discovered Structure + Preview only
Step 3: Scrapable Data Fields only

Clicking a discovered tree node moves from Step 2 to Step 3.
No new left-sidebar item is added.
