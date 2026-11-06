# Company research workspace

Current app: http://127.0.0.1:4190. Preserve the running server and its browser windows. It is serving the verified 2026-11-04 increment from the repository root; local SQLite data is in `research-workspace/data/research.sqlite`.

Only when no server is running, launch from the repository root:

```powershell
$env:RESEARCH_PORT='4190'
node --import tsx research-workspace/api/server.ts
```

The default port is 4188. Use one server per data directory. Existing legacy files and unrelated user edits are preserved. No new dependencies or credentials are required. DoltHub, sales, sending, chat and graph remain deferred.

## Human verification and continuation

Enter a public HTTPS company URL, supported direct professional profile, or company name. Website pages continue independently while protected sources wait. Company-name discovery uses a secured Chromium Google session; result candidates retain query URLs, observation dates and unresolved identity where appropriate.

When a source needs login/OTP/CAPTCHA, complete it yourself in the app-owned **Google Chrome for Testing** window. The app inspects retained pages every five seconds and resumes automatically when usable results are present. The UI keeps polling during this handoff. **I have completed it - continue** remains available as an explicit fallback; **Show existing browser session** brings forward the same page without replacing/reloading it.

Source sessions are retained separately by job/provider (or website origin). Reopening and switching sources preserve their contexts and authentication. Login may finish in another tab; the app can adopt an eligible completed tab in the same context, including when the original tab closes. Before extracting, it returns to the exact requested/approved profile. Private inboxes, account chrome, unrelated feeds and sidebars are excluded from saved profile evidence. A URL-only/loading shell does not establish successful profile research.

A pending human handoff is explicitly held and does not expire after fifteen minutes. Pause preserves sessions. Successful work releases the hold and starts a fifteen-minute idle lifetime; no browser is closed as a completion shortcut. Explicit Close/Cancel, an actual browser closure, released-session expiry or server shutdown ends the affected in-memory session. Authentication is not exported to disk and does not survive a server restart. The eight-session limit reports an error rather than silently replacing an authenticated browser.

Google completion validates the requested query on supported regional result URLs, classifies visible page state, recognizes direct and opaque result links, and resolves opaque 3xx destinations through the same secured browser context without following them as company pages. Hidden image-upload inputs on a normal results page do not count as a visible access barrier. Login/CAPTCHA pages and empty result shells remain blocked. Similar company names remain unresolved leads until association is reviewed.

## Verified increment and limits

LIVE 2026-11-04: after the human completed Google verification and LinkedIn login, the retained Outbox run automatically continued. All four Google queries saved 21 result observations; 25 total candidates include previous official links. The exact LinkedIn profile saved its primary H2 name, headline, About text and a sourced professional-profile record. The Outbox run now holds 12 readable sources, 57 fact observations and 8 research records. Search results and profile role/company claims remain unverified source claims. X access remains unresolved; ReachInbox exceeded the 2 MB/page evidence limit.

Corrected Outbox UI acceptance passed all seven sections, evidence/date/status/conflict checks, refresh persistence, mobile overflow and zero page errors. Independent read-only SQLite verification matches the API's sources, findings, records, candidates and search evidence. A parameterized restaurant check for Kimball House passed with five real pages and 35 sourced observations; zero structured records were found. Its Twitter access, two interstitial pages and one HTTP 404 are disclosed separately.

The first restaurant attempt, Clove Club, exposed a separate sparse-static-content/title extraction gap and failed acceptance. It is preserved as an application coverage limitation, not described as an inaccessible restaurant or absence of published facts. General dynamic load-more/scroll growth detection, sitemap discovery, stronger entity/role matching, safe logo rendering and paged accumulated evidence remain unfinished. No universal source support is claimed.

## Scope and storage

Discovery has no fixed total page/depth/frontier cap. SQLite persists the scoped queue; tracking parameters are normalized while pagination is retained. Repeated content, account routes, calendar/path traps and unconfirmed query facets stop expansion with recorded reasons. External sources require explicit official-link or reviewed association; social traversal stays on the intended profile and supported subroutes. Companies/verticals in diagnostics are test inputs, never framework targets.

Public fetching validates and pins public IPv4 destinations on every redirect. Browser traffic and result-redirect requests use a public-IP-pinned HTTPS proxy; private/literal destinations, downloads and service workers are blocked. Passwords, cookies and network-response evidence are not logged/exported. Requests have timeouts, per-page evidence limits, pacing, bounded retries and one active research scheduler. A completed run means its selected scoped queue drained, not a complete company profile.

Saved findings retain source URLs and collection dates. Publication dates remain separate; missing dates/statuses are unknown. The UI separates unique facts/records from supporting observations and distinguishes blockers from historical events. Queue/list access is paged; accumulated detail evidence still uses a job document and needs further scaling work. Local SQLite is working; external persistence is not connected.

## Checks and resume

```powershell
node node_modules/typescript/bin/tsc -p research-workspace/tsconfig.json
npm.cmd run typecheck
npm.cmd test -- --config research-workspace/vitest.config.ts
npm.cmd test -- src/browser-session/browser-session-manager.test.ts src/browser-session/browser-session-handoff-service.test.ts src/browser-session/browser-session-manager.window-ux.test.ts src/page-state/page-state-classifier.test.ts
$env:RESEARCH_BASE_URL='http://127.0.0.1:4190'
$env:RESEARCH_JOB_ID='cdd13b02-ff3a-4169-8ad8-73a1ddcb6c4b'
$env:RESEARCH_REQUIRE_AUTH='1'
node research-workspace/tests/multi-source-ui-check.mjs
```

The parameterized `representative-business-check.mjs` accepts `RESEARCH_TEST_URL` and `RESEARCH_EXPECT_NAME`; it creates a real run and checks sourced data, all sections, refresh and mobile rendering. Unit Chromium fixtures simulate human completion and do not establish live provider support; the live evidence above is stored separately. Screenshots and measured results are in ignored `data/verification/`.

Open the retained profiles without another login:

- Outbox: http://127.0.0.1:4190/companies/cdd13b02-ff3a-4169-8ad8-73a1ddcb6c4b
- Restaurant: http://127.0.0.1:4190/companies/2b6dc24e-e218-4def-a6d5-d5cf3648820b

Read PROGRESS.md for the numbered live checklist, exact checks, source limits and next task. Do not restart the server to diagnose a live handoff.
