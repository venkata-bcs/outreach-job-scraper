LATEST USER REQUIREMENTS: Read research-workspace/docs/SOCIAL_URL_AND_DEEP_DISCOVERY.md (docs/SOCIAL_URL_AND_DEEP_DISCOVERY.md inside the workspace). Complete direct-URL social/browser handoff and uncapped-depth scoped discovery as the next S2/S3 increments. Preserve current work and checkpoint each increment. This overrides earlier fixed total crawl-limit guidance.

# Current priority: complete scraping first

This user update supersedes the earlier UI-demo-first milestone order. The detailed requirements in BUILD_PLAN.md remain useful, but execute the S milestones below first.

## Scope and order
- S1: Working real company-URL research. Reuse existing scraper services, collect company name/logo/about/business contacts/location and available key-person facts with source URLs and observation dates. Provide a minimal usable search -> real progress -> separate details page. Missing data is unknown, never fabricated. Verify one complete real scrape and preserve results on refresh.
- S2: Complete collection within the declared run scope: relevant website pages, repeated records, pagination/load-more where supported, deduplication, failure/partial status, bounded retries and resumable jobs. Expose reached limits; never claim whole-site completeness from a bounded crawl.
- S3: Multi-source discovery/enrichment. Support company names and category+locality queries through configured sources; match websites, maps, directories and available social profiles with evidence. Separate branches and ambiguous companies. Research public professional roles/contact channels; explicitly report inaccessible sources.
- S4: DoltHub configuration and real CRUD for company profiles, people, sources/facts, locations, relationships and jobs. Verify supported connection mode against official docs. Test persistence and create/read/update/delete with disposable records. Missing credentials mean integration is unverified, not complete.
- S5: Complete the redesigned scraping/research UI with live stage animations/counts, results list and dedicated company detail pages. Include source evidence, conflicts, missing values, retry/partial results, search/filter and export. Build useful UI incrementally from S1; do not defer usability until S5.
- S6: Validate end-to-end on a declared set of representative sources: URL input, name input, category/locality input, collection continuation, duplicate/ambiguous matches, key people when published, blocked source handling, database persistence and exports. Report measured scope, gaps and supported providers.

## Completion gate
Scraping is complete for the agreed supported scope only when the S1-S6 acceptance checks pass with real data, the database persistence is verified, the UI shows actual progress and sourced results, and remaining coverage limitations are documented. No universal scraping guarantee. Do not mark missing credentials, demo fixtures or untested providers complete.

## Deferred work
RAG/chat and the interactive knowledge graph remain approved future requirements after the scraping completion gate; keep their data/evidence contracts but do not spend the initial implementation budget on them. Sales pitches, custom solution pages, sending, campaigns and follow-up automation are a separate later phase. No outreach or publishing now.

## Usage-limited execution
Finish the smallest working slice first. Save PROGRESS.md after every increment with run commands, verified results, limitations and the exact next task. Preserve existing edits. Continue independent work if a provider is unavailable. Prefer durable checkpoints over a promise to finish before an unknowable quota cutoff.

