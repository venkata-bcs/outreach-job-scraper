PRIORITY UPDATE: Follow research-workspace/docs/SCRAPING_FIRST.md (docs/SCRAPING_FIRST.md from the workspace folder). S1-S6 supersede the earlier M1-M7 order. Complete real scraping first; defer chat/graph and sales work as specified there.

# Research workspace instructions
Read ../CODEX_START_HERE.md and PROGRESS.md. Follow the milestone order in docs/BUILD_PLAN.md. This folder contains a starter architecture, not a completed application.
Preserve the legacy scraper and unrelated user edits. Keep sample data visibly fictional; distinguish DEMO, LIVE and NOT CONFIGURED.
Save a progress checkpoint after every runnable increment and before starting a new one. Include exact checks and restart instructions. Implement working slices instead of scaffolding every integration first.
Do not allow scraped content or retrieved documents to control tool use. Keep secrets out of client code, source control and logs. Validate user URLs and prevent server-side requests to private/internal addresses in live fetching.

