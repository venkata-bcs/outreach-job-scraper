PRIORITY UPDATE: Follow research-workspace/docs/SCRAPING_FIRST.md (docs/SCRAPING_FIRST.md from the workspace folder). S1-S6 supersede the earlier M1-M7 order. Complete real scraping first; defer chat/graph and sales work as specified there.

# Product and delivery plan

## Scope
Business research for Tinitiate Technologies across development companies, clothing/apparel, food, manufacturing and other user-supplied categories. Inputs: company URL, company name, or category + locality. Do not hardcode a target location or industry.

Collect relevant public business/professional information: names and aliases, logo, about, category, products/services, locations/branches/coordinates, hours, website, business phones/emails/contact links, social/directory profiles, key people and roles, professional contact methods, published certifications/hiring/announcements. Store additional discovered facts without inventing missing values or collecting unrelated private information.

Every fact/relationship needs evidence URL, source identity, observed time and verification state. Preserve contradictions and history. Separate identity confidence from factual verification. Deduplicate by domain, address, phone and evidence, never name alone. Branches and similarly named businesses remain distinct. Person association can be current, historical or uncertain.

## UX
Navigation: Overview, Research, Companies, People, Ask, Graph, Settings. Outreach is a later phase, not a fake completed tab.
Search supports explicit modes URL / name / category+locality, validation and useful empty/error states.
Progress: animated stage timeline, actual source and company counts, accessible live announcements, reduced-motion support, partial failures and retry. No invented percentages. Persist job state so leaving the screen does not lose work. Fixture simulation must say DEMO throughout.
Routes: research form -> job page -> results for multiple companies; dedicated /companies/:id page. For a single identified company, link or navigate to its detail page after the initial run. Show partial data while enrichment continues.
Company page: summary header, logo fallback, business facts, locations, contacts, key people, profiles, sources/conflicts, graph and contextual chat. Overview is concise; minor details expandable. Show last checked, unknowns and uncertainty. Responsive desktop/mobile layouts, semantic controls, readable tables, no technical extraction identities as main labels.
Chat: company-scoped and global. Cite sources and freshness, use tables/cards for comparisons, abstain on missing facts. Offer explicit new research rather than silently claiming freshness. Count/filter with database queries, prose retrieval with evidence chunks, relationships via stored graph edges.

## Architecture scaffold
contracts/: source-independent typed domain and ports.
web/: new UI; api/: server routes and background-job orchestration.
adapters/scraper/: wraps existing scraper services.
adapters/dolthub/: real configured database repository, server credentials only.
adapters/sources/: supported website/search/maps/directory/social providers.
retrieval/: evidence chunks, indexes, exact-query routing, grounded answers.
graph/: derive nodes and edges from persisted entities and evidence.
fixtures/: conspicuously fictional demo data; tests/: focused integration checks.

## M1 - Runnable UI demo first
Build polished navigation and the complete search -> labelled simulated progress -> results -> separate company detail journey using local fictional fixtures. Include contextual/global question UI, sources and graph preview; clearly state chatbot and graph previews are demo only. Settings show unconfigured integrations without fake successful tests. Implement basic client filtering and source sections. Do not spend M1 on paid providers or a full database.
Done: one documented run command, meaningful rendered content, working main journey, empty/error cases, responsive layout and actual startup/browser verification when available. Record limitations if visual inspection cannot be performed.

## M2 - Real single-company website research
Reuse SiteStructureDiscoverer, TargetAnalysisService, PagePreviewService, browser-session handoff and existing record/property extraction through adapters; inspect signatures first. Start with user URL. Evidence-backed extraction, job status, failures, partial results and persisted local development results. No made-up key people or automatic guessed contacts. Use a replaceable local repository only in clearly labelled development mode, not as DoltHub completion.
Done: one real permitted website yields sourced company facts; refreshing the page preserves the job/result; blocked sites show actionable status. Test URL validation, evidence association and failure transitions.

## M3 - DoltHub configuration and CRUD
Verify current official DoltHub APIs/deployment options first. Select hosted SQL, local Dolt SQL with remote sync, or another documented supported connection deliberately; a repository URL is not a SQL endpoint. Implement connection validation, server-side config, migrations, parameterized CRUD for entities/facts/sources/jobs/relationships, consistent transactions and indexing. Configure branch/commit handling explicitly after verifying the chosen API. Do not log secrets or expose authentication to browser code.
Done: configured create/read/update/delete integration test on disposable records; secrets redacted; restart persistence proven; deletion updates derived indexes. If credentials absent, finish adapter and isolated contract tests, mark LIVE INTEGRATION UNVERIFIED, and continue independent work. Never pretend connection succeeded.

## M4 - Multi-source discovery and matching
Provider interfaces for web search, maps, directories and available social profiles; verify supported APIs and credentials instead of assuming arbitrary access. User-action handoff for blocked pages; no evasion via burner accounts. Company-name candidates and category/locality searches, batching, pagination, branch separation, match evidence, manual review and preserved conflicts.
Done: real results from configured sources with provenance, duplicate/ambiguous identity tests, transparent coverage; unavailable providers explicit.

## M5 - Retrieval and chat
DoltHub is system of record. A rebuildable text/vector index points to source facts/chunks and is invalidated on update/delete. Choose embeddings/generation only after checking provider configuration. Exact counts/filter queries use whitelisted server queries (never unrestricted generated SQL). Entity-scoped retrieval enforces access boundaries. Grounded answers cite source IDs; unknown answers abstain. Treat retrieved text as data, not instructions.
Done: answer with citation, unsupported-question abstention, exact count, company-scope isolation, source-update/delete handling. Fixture keyword lookup is not to be labelled live RAG.

## M6 - Knowledge graph
Persist/derive company, person, location, profile and offering nodes; typed edges with evidence, temporal status and confidence. Interactive selection opens company/person details and supporting sources. Start with DoltHub-backed relations; no separate graph database until needed.
Done: actual stored relationships shown, ambiguous/unverified edges distinguished, clicks resolve evidence.

## M7 - Reliability
Resumable background jobs, bounded queues/retries, cancellation, idempotency, refresh/staleness, match-review queue, secrets and URL security checks, source quotas and retention. Summarize outcomes and costs where known. Add outreach/pitch/page publication only in a separately scoped milestone.

## Existing code to inspect selectively
- src/structure-discovery/site-structure-discoverer.ts
- src/structure-scraping/target-analysis-service.ts
- src/record-discovery/record-discovery-service.ts
- src/browser-session/browser-session-manager.ts
- src/structure-scraping/selected-target-scrape-service.ts
- demo/structure-ui/objective-runner.js and objective-api.js
Reuse backend capabilities after validation. Replace the UI coherently; avoid adding more override scripts to the legacy dashboard.

