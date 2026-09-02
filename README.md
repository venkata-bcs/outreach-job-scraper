Agentic Loop – Universal Adaptive Web Scraping Engine

Agentic Loop is a universal, adaptive web scraping engine designed to scrape different websites and dynamically extract whatever fields the user requests.

The long-term goal is to build a scraper that can detect extraction failures, classify them correctly, adapt to website changes, validate generated fixes, and eventually self-heal automatically.

The deterministic scraping pipeline is being built first. AI/self-healing will be added only after the extraction, validation, and failure-classification layers are reliable.

What I Am Building

Agent Request

    ↓

ScrapeJob + RequestedField[]

    ↓

RequestManager

    ↓

Crawlee RequestQueue

    ↓

BasicCrawler

    ↓

Coordinator

    ↓

AccessController

    ↓

FastFetcher

    ↓

FetchEnvelope

    ↓

Structured Data Extraction

    ↓

Field Matching

    ↓

Field Resolution

    ↓

Normalization

    ↓

Validation

    ↓

Parser Outcome Policy

    ↓

SUCCESS / PARSER_FAILED

    ↓

Future Failure Classification

    ↓

Future Self-Healing

The system is designed to support:

Job websites

E-commerce websites

News websites

Product/catalog websites

Public/social pages

Structured-data-heavy websites

Other websites with arbitrary requested fields

It is not limited to one website type or fixed business fields.

Current Progress

Additional Completed Work Since This Baseline

The sections below are additions to the existing architecture and progress record. The original workflow and earlier milestones are intentionally preserved in this README even where newer layers now extend them.

✅ ResultStore / Scrape Result Persistence

Implemented:

ScrapeResult contract

Result quality: FULL / PARTIAL

Validation metadata preservation

In-memory ResultStore

Save / get-by-job-id behavior

Upsert by logical jobId

Defensive cloning of stored results

Rejection of blank job IDs

Coordinator persistence before final success

Persistence of successful FULL and PARTIAL results

No persistence for INVALID / PARSER_FAILED

ResultStore wiring through the scraper runtime

Current persistence rule:

Parser complete
    ↓
Validation is not INVALID
    ↓
Build ScrapeResult
    ↓
Persist Result
    ↓
Only after persistence succeeds
    ↓
Mark job SUCCESS

This makes result persistence part of the deterministic lifecycle instead of a disconnected post-processing step.

✅ Bounded Recursive Website Structure Discovery

The earlier first-level StructureTree work has been extended into bounded recursive discovery.

Implemented:

Recursive child/sub-child discovery

Bounded traversal

Branch-aware discovery

Duplicate URL suppression across traversal

Same-site filtering

Confidence-aware structure acceptance

Structure completeness diagnostics

Real StructureTree rendered into the checkbox hierarchy

Exact node / branch selection

SelectedTarget creation from the live discovered hierarchy

Current structure flow:

REAL URL
    ↓
PlaywrightRenderer
    ↓
SiteStructureDiscoverer
    ↓
Bounded Recursive Discovery
    ↓
REAL StructureTree
    ↓
Dynamic Checkbox Hierarchy
    ↓
Select Exact Node / Branch
    ↓
SelectedTarget[]

No website names, domains, route conventions, ecommerce terminology, category terminology, fixed hierarchy depth, site-specific selectors, CSS classes, or IDs are used to determine the structure.

✅ Static Page Preview

Implemented a real page-preview workflow alongside discovered structure.

Current behavior:

Discovered Structure Node
    ↓
User selects a previewable page
    ↓
PagePreviewService
    ↓
Headless Chromium screenshot
    ↓
Static Page Preview

The preview layer is kept separate from scraping execution and is used to help the user understand the selected structure before creating a scrape plan.

✅ SelectedTarget → Scraper Bridge

Structure selection is now connected to the existing scraper runtime.

Implemented:

SelectedTarget submission

POST /api/structure/scrape-selected

Request conversion into real scrape jobs

Runtime integration

Queue submission

Duplicate-safe behavior through the existing job/request architecture

This connects the structure-discovery workflow to the deterministic scraping pipeline without replacing RequestManager, AccessController, Coordinator, or the parser pipeline.

✅ Record Discovery Foundation

A generic record-discovery layer has been added for pages containing repeated structured records.

New architecture:

Rendered Page
    ↓
RecordDiscoveryService
    ↓
Repeated Container Detection
    ↓
Record Candidates
    ↓
Collection Candidates
    ↓
Collection Quality Ranking
    ↓
Redundancy Suppression
    ↓
Best Structurally Supported Collection

Implemented record evidence sources:

KEY_VALUE

REPEATED_SLOT

SEMANTIC_ATTRIBUTE

TEXT_RELATION

Implemented interaction classifications:

CONTENT

LINK

CONTROL

Implemented record-field evidence includes:

Stable field identity

Relative path

Label when available

Representative value

Evidence source

Confidence

Interaction kind

Occurrence count

Schema coverage

Record discovery is structural and universal. It does not identify pages using business vocabulary, website names, route names, selectors copied from specific sites, or fixed categories.

✅ Collection Quality Ranking

Collection candidates are ranked using generic structural metrics.

Current quality signals include:

Structural confidence

Record count

Non-empty ratio

Field breadth

Schema breadth

Schema coverage

Structured evidence ratio

Content evidence ratio

Value variation

No business or website vocabulary is used for collection quality.

✅ Collection Redundancy Suppression

Implemented generic suppression for duplicate/wrapper/nested repeated collections.

This prevents the same logical collection from flooding the analysis simply because multiple structurally similar wrappers are present.

✅ Nested Repeated Record Boundary Guard

Record composition now respects nested repeated-record boundaries.

Correct behavior:

Outer Record
    ├── Own key/value evidence ✅
    ├── Own text evidence ✅
    ├── Own links/images ✅
    └── Nested repeated child records ❌ not flattened into parent

This prevents nested child collections from contaminating the parent record schema.

The boundary logic is structural and does not depend on website-specific selectors, item terminology, product terminology, URL patterns, classes, or IDs.

✅ Record-First Target Analysis

Target analysis is now record-first.

Current flow:

REAL URL
    ↓
Render Page
    ↓
RecordDiscoveryService
    ↓
CollectionQualityRanker
    ↓
CollectionRedundancySuppressor
    ↓
Strong Collection?
    ├── YES → Record Field Suggestions
    └── NO  → PropertyDiscoveryService + UsefulFieldCurator
    ↓
Semantic Annotation
    ↓
SCRAPABLE DATA PREVIEW

Property discovery has not been removed. It remains the deterministic fallback for pages that do not contain a trustworthy repeated-record collection.

✅ Record Field Suggestion Curation

A deterministic record-field curator now ranks record fields before semantic AI.

Ranking is based on universal evidence such as:

Record coverage

Extraction confidence

Value variation

Evidence source

Label availability

Interaction type

Representative-value quality

The preview is limited to the strongest fields rather than exposing every raw DOM property.

✅ Semantic Field Interpretation Layer

An optional semantic interpretation layer has been added after deterministic discovery.

Implemented:

FieldSemanticInterpreter contract

OpenAI-compatible semantic provider

OpenRouter-compatible execution

Bounded batch size

Sequential batches

Strict JSON-schema output

Per-batch timeout

Reasoning-effort configuration

Token-usage reporting

Deterministic fallback when semantic interpretation fails

Separation between extraction confidence and AI semantic confidence

Important rule:

Deterministic evidence first
    ↓
Record / field discovery
    ↓
AI only annotates meaning

AI does not choose selectors, perform click actions, decide access policy, or replace deterministic record discovery.

✅ Scrapable Data Preview

A user-facing SCRAPABLE DATA PREVIEW has been implemented.

Current columns:

USE
AI RECOMMENDATION
USER DESIRED TITLE
DETECTED RECORD VALUES
DESCRIPTION

The preview now exposes real detected record examples instead of only technical headings.

For each suggested field the user can see:

AI recommendation

AI confidence when available

Editable user-desired title

Up to several representative detected record values

Record coverage such as Seen in 60% of detected records

Editable description

Technical extraction identity remains internal and is not shown as a primary user-facing column.

✅ Semantic AI Usage Accounting

Semantic model usage is tracked per successful call.

Tracked values include:

Input tokens

Output tokens

Reasoning tokens

Total tokens

Field count

Model

Reasoning tokens are treated as a subset of completion/output usage and are not double-counted.

✅ Latest Targeted Verification for Record-First Analysis

After the record-first target-analysis changes, the following targeted verification passed:

TypeScript typecheck: PASS

RecordDiscoveryService:
5 / 5 tests passed

TargetAnalysisService:
5 / 5 tests passed

Targeted total:
10 / 10 tests passed

These targeted checks verify the newer record-first analysis changes. They do not replace the earlier full-suite baseline recorded elsewhere in this README.

🚧 Record-Aware Scrape Execution Bridge

The preview now understands record-relative fields, but the final execution bridge still needs to treat record-relative schema correctly during full scraping.

Important boundary:

Record-relative field path
        ≠
Page-global RequestedField path

The current preview is therefore ahead of the final record-aware execution/export bridge.

Remaining work includes:

Record schema → scrape execution mapping

Per-record result creation

Final result/export layout

User-desired title propagation into exported results

Description propagation into exported results

CSV result flow based on actual completed scrape results

🚧 Continuation Discovery

Continuation discovery foundations have also been explored for multi-state / multi-page collections.

Implemented foundations include:

Standard rel=next discovery

Generic ordinal continuation detection

Candidate merge/deduplication

Structural activation-candidate discovery

Safe activation probing with collection-growth checks

Continuation discovery remains intentionally bounded and conservative.

📌 AI / Self-Healing Remains Future Work

The semantic AI used for field naming is not the self-healing engine.

The future self-healing architecture documented later in this README is still preserved and still planned:

Parser Failure
    ↓
Failure Classification
    ↓
Evidence Collection
    ↓
AI Repair Suggestion
    ↓
Deterministic Validation
    ↓
Promotion / Rejection

No automatic production source rewriting or unsafe self-deployment has been added.

✅ Crawling & Request Foundation

Implemented:

RequestManager

Crawlee RequestQueue

BasicCrawler

Coordinator

Logical ScrapeJob lifecycle

Retry lifecycle

Deferred retry scheduler

Pending user-action store

Runtime job state

Shared HTTP client architecture

✅ Access Layer

AccessController supports:

ALLOW

RETRY_LATER

USER_ACTION_REQUIRED

DENY

Current access handling includes:

Rate limits / 429

Authentication requirements

Forbidden responses

CAPTCHA/security challenges

Login requirements

Redirect analysis

Network/transport failures

Retry scheduling

Human-action pausing and resuming

Access failure is intentionally kept separate from parser failure.

✅ Fetch Layer

FastFetcher produces a structured:

FetchEnvelope

It preserves information such as:

URL

HTTP method

Status code

Headers

Final URL

Redirect chain

Timing

Response body

Body truncation

Content length

Transport errors

Body-read errors

Universal Requested Schema

Each scraping job defines its requested fields dynamically through:

RequestedField[]

Example:

{

    name: 'price',

    type: 'number',

    aliases: ['salePrice', 'currentPrice'],

    paths: ['offers.price'],

    required: true

}

Supported types:

string

number

boolean

array

There are no fixed business-specific output fields.

Universal Structured Data Discovery

Current deterministic extractors output:

DiscoveredProperty[]

Extraction is intentionally separated from requested-field matching.

✅ JSON-LD Extractor

Supports arbitrary JSON-LD structures including:

Product

JobPosting

Article

Organization

Person

Event

Nested objects

Arrays

@graph

Custom Schema.org structures

Example discovered paths:

$.offers.price

$.hiringOrganization.name

$.address.addressLocality

✅ Meta Extractor

Discovers metadata such as:

title

description

author

robots

og

og

og

og

twitter

twitter

article

Metadata stays field-agnostic until FieldMatcher runs.

✅ Microdata Extractor

Supports:

itemscope

itemtype

itemprop

Including nested Microdata structures such as:

Product

JobPosting

Article

Organization

PostalAddress

AggregateRating

Custom item types

✅ FieldMatcher

FieldMatcher connects:

RequestedField[]

        +

DiscoveredProperty[]

        ↓

DefaultFieldMatcher

        ↓

FieldExtraction[]

Matching priority:

Explicit path

Exact field name

Explicit alias

Normalized identifier

Conservative synonym mapping

Example:

Requested:

price

Discovered:

$.offers.price = 24999

Result:

price → 24999

Multiple candidates are preserved for FieldResolver.

✅ ParserOrchestrator

ParserOrchestrator:

Runs supported deterministic extractors

Aggregates discovered properties

Aggregates extractor warnings

Calls FieldMatcher

Groups candidates by requested field

Calculates missing fields

Output:

ExtractionResult

Parser statuses:

PARSED

PARTIAL

NO_DATA

Flow:

FetchEnvelope

    ↓

JSON-LD / Meta / Microdata

    ↓

DiscoveredProperty[]

    ↓

FieldMatcher

    ↓

FieldExtraction[]

    ↓

ExtractionResult

✅ FieldResolver

Different extraction sources may return multiple candidates.

Example:

price

├── JSON-LD      24999

├── Microdata   "24999"

└── Meta         25999

Resolution rules:

Highest confidence wins

If confidence ties → source priority

If still tied → first candidate wins

Source tie-breaking priority:

JSON_LD

↓

MICRODATA

↓

META

↓

NETWORK

↓

DOM

Output:

ResolvedExtraction

✅ Normalizer

Normalizer converts resolved values according to the requested type.

Example:

Requested:

price: number

Resolved:

"24999"

Normalized:

24999

Normalizer v1 intentionally uses conservative rules.

String

"Acme" → "Acme"

24999   → "24999"

true    → "true"

Number

Accepted:

"24999" → 24999

"-42.5" → -42.5

".75"   → 0.75

"1e3"   → 1000

Rejected:

₹24,999

$19.99

1,234

24k

12 lakh

NaN

Infinity

Boolean

Accepted:

true

false

"true"

"false"

Array

Currently supports:

string[]

No automatic comma splitting or scalar wrapping is performed.

✅ Validator

Validator determines whether the requested schema was successfully satisfied.

Statuses:

VALID

PARTIAL

INVALID

VALID

Every requested field is valid.

PARTIAL

Every required field is valid, but one or more optional fields are missing or invalid.

INVALID

A required field is missing/invalid, or no requested field is valid.

Validation issues distinguish:

MISSING_REQUIRED_FIELD

NORMALIZATION_FAILED

TYPE_MISMATCH

✅ DefaultParserPipeline

The deterministic parser components are now connected through one pipeline:

ParserInput

    ↓

ParserOrchestrator

    ↓

ExtractionResult

    ↓

FieldResolver

    ↓

ResolvedExtraction

    ↓

Normalizer

    ↓

NormalizedExtraction

    ↓

Validator

    ↓

ValidationResult

The pipeline returns:

ParserPipelineResult

which preserves every stage for future:

Monitoring

Diagnostics

Failure classification

Self-healing analysis

Parser version comparison

✅ ParserOutcomePolicy

Validation quality is kept separate from lifecycle state.

Current policy:

| Validation | Outcome | Quality |

|---|---|---|

| VALID | COMPLETE | FULL |

| PARTIAL | COMPLETE | PARTIAL |

| INVALID | PARSER_FAILURE | — |

Therefore:

VALID

    ↓

COMPLETE / FULL

PARTIAL

    ↓

COMPLETE / PARTIAL

INVALID

    ↓

PARSER_FAILURE

PARTIAL is not automatically treated as job failure if all required fields succeeded.

INVALID also does not automatically trigger AI/self-healing.

✅ Parser Lifecycle Integration — Complete

The next lifecycle state is:

PARSER_FAILED

It represents:

The page was accessed successfully, but the deterministic parser pipeline could not satisfactorily validate the requested schema.

Expected transition:

PROCESSING

    ↓

Fetch allowed

    ↓

ParserPipeline

    ↓

ParserOutcomePolicy

    ↓

PARSER_FAILURE

    ↓

PARSER_FAILED

PARSER_FAILED must not automatically:

retry

trigger AI

trigger self-healing

modify access retry counters

become FAILED_FINAL

The next step after this lifecycle checkpoint is integrating the ParserPipeline into Coordinator.

✅ Website Structure Discovery Foundation

Implemented as an isolated workflow without changing RequestManager, AccessController, Coordinator, or the normal parser pipeline.

Current structure-discovery work includes:

StructureNode / StructureTree contracts

NavigationEvidence

StructureSelection

SelectedTarget

Generic recursive checkbox-tree demo UI

Real Playwright-rendered website input

SiteStructureDiscoverer

Semantic navigation discovery

Header fallback discovery

Main-content structural discovery

Heading-linked navigation evidence

Nested-list navigation evidence

Repeated sibling/card structure evidence

ARIA navigation evidence

Same-site URL filtering

Duplicate URL suppression

Confidence-based node acceptance

Real live smoke verification

Verified live result:

Home + 18 dynamically discovered scrapeable nodes

19 total StructureNodes

No website-specific selectors, route patterns, category names, ecommerce rules, or hardcoded website logic are used.

Current structure-discovery flow:

Website URL

↓

PlaywrightRenderer

↓

RenderedPage

↓

SiteStructureDiscoverer

↓

StructureTree

↓

Checkbox Tree UI

↓

SelectedTarget[]

Next structure-discovery work:

Bounded recursive child/sub-child page discovery

Connect the real StructureTree directly to the checkbox UI

Connect SelectedTarget[] to the existing scraper later

📌 Still To Build

Major remaining components:

✅ Complete parser lifecycle integration

✅ ParserPipeline integration with Coordinator

Parser failure classification

✅ DOM Extractor

✅ Playwright dynamic renderer

✅ Browser network evidence collector

✅ Network extractor contracts (14A)

✅ DefaultNetworkDataExtractor (14B)

✅ Network provenance hardening

✅ NETWORK resolver source-priority hardening

✅ Structural context capture hardening

✅ Context-aware field matching hardening

✅ Exact duplicate network evidence suppression

✅ Large integer precision preservation

✅ Safe double-underscore property handling

✅ Sensitive network evidence redaction / URL diagnostic sanitization

✅ Error-response contamination filtering

✅ Third-party network response contamination filtering

📌 Network extraction integration into parser flow (14C)

Self-healing engine

AI-generated parser configurations/selectors

Healing validation

Parser configuration version management

Promotion / rollback

Monitoring dashboard

Persistent/distributed retry scheduler

Production persistence

Development Progress

✅ Phase 1  — Crawling & Access Foundation

✅ Phase 2  — Universal Structured Data Discovery

✅ Phase 3  — FieldMatcher

✅ Phase 4  — ParserOrchestrator

✅ Phase 5  — FieldResolver

✅ Phase 6  — Normalizer

✅ Phase 7  — Validator

✅ Phase 8  — Parser Pipeline

✅ Phase 9  — Parser Outcome Policy

✅ Phase 10 — Parser Lifecycle / Coordinator Integration

✅ Phase 11 — Universal DOM Extraction

✅ Phase 12 — Playwright Dynamic Renderer

✅ Phase 13 — Browser Evidence Collector

🚧 Phase 14 — Universal Network/API Data Extraction

✅ Phase 14A — Network extractor contracts

✅ Phase 14B — DefaultNetworkDataExtractor

✅ Hardening #1 — Network provenance

✅ Hardening #2 — NETWORK resolver source priority

✅ Hardening #3A — Structural context capture

✅ Hardening #3B — Context-aware field matching

✅ Hardening #4 — Exact duplicate evidence suppression

✅ Hardening #5 — Large integer precision

✅ Hardening #6 — Safe double-underscore property handling

✅ Hardening #7 — Sensitive evidence handling

✅ Hardening #8A — Error-response contamination filtering

✅ Hardening #8B — Third-party response contamination filtering

✅ Website Structure Discovery — Real first-level StructureTree discovery

📌 Website Structure Discovery — Bounded recursive child discovery

📌 Phase 14C — Network extraction integration into parser flow

📌 Phase 15 — Browser Action Discovery

📌 Phase 16 — Browser Action Executor

📌 Phase 17 — Goal / Action Planner

📌 Phase 18 — Observe → Extract → Validate → Plan → Act Loop

📌 Phase 19 — Generic Navigation Strategies

📌 Phase 20 — Browser Safety / Loop Bounds

📌 Phase 21 — Failure Classification

📌 Phase 22 — AI Self-Healing Browser Agent

📌 Phase 23 — Learned Strategy Persistence / Reuse / Versioning

Current Verified Baseline

Test Files: 23 passed

Tests:      269 passed

Failures:   0

TypeScript Typecheck: PASS

Build: PASS

Current fully verified test/build baseline includes Phase 14B and network hardening through Weakness #8.

The newer Website Structure Discovery work has also passed TypeScript typecheck and live browser smoke verification, dynamically discovering 19 StructureNodes from a real public website.

Tech Stack

Node.js

TypeScript

Crawlee

Crawlee BasicCrawler

Crawlee RequestQueue

GotScraping HTTP client

Playwright

Cheerio

tldts

Vitest

Playwright is installed but browser fallback is not yet connected to the parser pipeline.

Full System Architecture
```mermaid

flowchart TD

    A["Agent Scrape Request"]

    B["ScrapeJob<br/>RequestedField[]"]

    C["RequestManager"]

    D["Crawlee RequestQueue"]

    E["BasicCrawler"]

    F["Coordinator"]

    G["AccessController"]

    H{"Access Decision"}

    R1["RETRY_LATER"]

    R2["USER_ACTION_REQUIRED"]

    R3["DENY"]

    I["FastFetcher"]

    J["FetchEnvelope"]

    K["JSON-LD Extractor ✅"]

    L["Meta Extractor ✅"]

    M["Microdata Extractor ✅"]

    M2["DOM Extractor ✅"]

    N["DiscoveredProperty[] ✅"]

    O["FieldMatcher ✅"]

    P["FieldExtraction[]"]

    Q["ParserOrchestrator ✅"]

    R["ExtractionResult"]

    S["FieldResolver ✅"]

    T["ResolvedExtraction"]

    U["Normalizer ✅"]

    V["NormalizedExtraction"]

    W["Validator ✅"]

    X["ValidationResult"]

    Y["ParserOutcomePolicy ✅"]

    Z{"Parser Outcome"}

    AA["COMPLETE<br/>FULL / PARTIAL"]

    AB["PARSER_FAILURE"]

    AC["SUCCESS"]

    AD["PARSER_FAILED ✅"]

    AE["Failure Classification 📌"]

    AF["Playwright / DOM Evidence ✅"]

    AG["Self-Healing Engine 📌"]

    AH["Generated Parser Configuration 📌"]

    AI["Deterministic Validation 📌"]

    AJ["Version / Promotion 📌"]

    A --> B

    B --> C

    C --> D

    D --> E

    E --> F

    F --> G

    G --> H

    H -->|ALLOW| I

    H -->|RETRY_LATER| R1

    H -->|USER_ACTION_REQUIRED| R2

    H -->|DENY| R3

    I --> J

    J --> K

    J --> L

    J --> M

    J --> M2

    K --> N

    L --> N

    M --> N

    M2 --> N

    N --> O

    O --> P

    P --> Q

    Q --> R

    R --> S

    S --> T

    T --> U

    U --> V

    V --> W

    W --> X

    X --> Y

    Y --> Z

    Z -->|VALID| AA

    Z -->|PARTIAL| AA

    Z -->|INVALID| AB

    AA --> AC

    AB --> AD

    AD -. future .-> AE

    AE -. extraction issue .-> AF

    AF --> AG

    AG --> AH

    AH --> AI

    AI -->|PASS| AJ

    AI -->|FAIL| AG
```
AccessController Decision Flow
```mermaid

flowchart TD

    A["Coordinator receives request"]

    B["Preflight access evaluation"]

    C{"Preflight Decision"}

    D["FastFetcher"]

    E["FetchEnvelope"]

    F["Post-fetch access evaluation"]

    G{"Access Decision"}

    H["ALLOW<br/>Continue to parsing"]

    I["RETRY_LATER<br/>Schedule delayed retry"]

    J["USER_ACTION_REQUIRED<br/>Pause for external action"]

    K["DENY<br/>Stop execution"]

    A --> B

    B --> C

    C -->|ALLOW| D

    C -->|RETRY_LATER| I

    C -->|USER_ACTION_REQUIRED| J

    C -->|DENY| K

    D --> E

    E --> F

    F --> G

    G -->|ALLOW| H

    G -->|RETRY_LATER| I

    G -->|USER_ACTION_REQUIRED| J

    G -->|DENY| K
```
Universal Parser Flow

```mermaid

flowchart TD

    A["FetchEnvelope"]

    B["JSON-LD Extractor ✅"]

    C["Meta Extractor ✅"]

    D["Microdata Extractor ✅"]

    E["DOM Extractor ✅"]

    F["DiscoveredProperty[] ✅"]

    G["FieldMatcher ✅"]

    H["FieldExtraction[]"]

    I["ParserOrchestrator ✅"]

    J["ExtractionResult"]

    K["FieldResolver ✅"]

    L["ResolvedExtraction"]

    M["Normalizer ✅"]

    N["NormalizedExtraction"]

    O["Validator ✅"]

    P["ValidationResult"]

    Q["ParserOutcomePolicy ✅"]

    R["COMPLETE / FULL"]

    S["COMPLETE / PARTIAL"]

    T["PARSER_FAILURE"]

    A --> B

    A --> C

    A --> D

    A --> E

    B --> F

    C --> F

    D --> F

    E --> F

    F --> G

    G --> H

    H --> I

    I --> J

    J --> K

    K --> L

    L --> M

    M --> N

    N --> O

    O --> P

    P --> Q

    Q -->|VALID| R

    Q -->|PARTIAL| S

    Q -->|INVALID| T
```
Retry + Human Action Lifecycle
```mermaid


flowchart TD

    A["PROCESSING"]

    B{"Access Condition"}

    C["RATE_LIMITED"]

    D["RETRY_SCHEDULED"]

    E["DeferredRetryScheduler"]

    F["Requeue Existing Job"]

    G["Same ScrapeJob.id<br/>Fresh Crawlee request identity"]

    H["CAPTCHA / Login / Challenge"]

    I["USER_ACTION_REQUIRED"]

    J["PendingActionStore"]

    K["Human Action"]

    L["Resume"]

    M["Same ScrapeJob.id<br/>Fresh execution"]

    A --> B

    B -->|Rate Limited| C

    C --> D

    D --> E

    E --> F

    F --> G

    G --> A

    B -->|User Action Needed| H

    H --> I

    I --> J

    J --> K

    K --> L

    L --> M

    M --> A
```

Parser Failure Lifecycle

```mermaid

flowchart TD

    A["ValidationResult"]

    B{"Validation Status"}

    C["VALID"]

    D["PARTIAL"]

    E["INVALID"]

    F["COMPLETE<br/>Quality = FULL"]

    G["COMPLETE<br/>Quality = PARTIAL"]

    H["PARSER_FAILURE"]

    I["SUCCESS"]

    J["PARSER_FAILED"]

    K["Failure Classification 📌"]

    L["Extraction / Matching Failure"]

    M["Normalization / Data Failure"]

    N["Internal Type Contract Failure"]

    O["Possible Self-Healing 📌"]

    P["Normalization Strategy 📌"]

    Q["Internal Investigation 📌"]

    A --> B

    B -->|VALID| C

    B -->|PARTIAL| D

    B -->|INVALID| E

    C --> F

    D --> G

    E --> H

    F --> I

    G --> I

    H --> J

    J -. future .-> K

    K --> L

    K --> M

    K --> N

    L -. future .-> O

    M -. future .-> P

    N -. future .-> Q
```
Important Engineering Principle

Agentic Loop intentionally separates:

ACCESS FAILURE

        ≠

PARSER FAILURE

        ≠

NORMALIZATION FAILURE

        ≠

VALIDATION FAILURE

Examples of access problems:

429

CAPTCHA

403

network timeout

Examples of parser/extraction problems:

required field missing

incorrect extraction candidate

website structure changed

Example normalization/data problem:

"Salary not disclosed" → requested number

These failures should not all trigger the same retry or healing strategy.

Self-Healing Vision

Self-healing is not implemented yet.

The future architecture is:

```mermaid
flowchart TD

    A["Parser Failure"]

    B["Failure Classification"]

    C{"Healable?"}

    D["Collect Evidence"]

    E["DOM"]

    F["Network"]

    G["Existing Extraction Evidence"]

    H["Browser Evidence"]

    I["AI Healing Engine"]

    J["Generate Parser Configuration / Selectors"]

    K["Deterministic Test"]

    L["Validator"]

    M{"Valid?"}

    N["Promote Parser Version"]

    O["Reject Candidate"]

    A --> B

    B --> C

    C -->|No| O

    C -->|Yes| D

    D --> E

    D --> F

    D --> G

    D --> H

    E --> I

    F --> I

    G --> I

    H --> I

    I --> J

    J --> K

    K --> L

    L --> M

    M -->|Yes| N

    M -->|No| O
```
Core principle:

Deterministic first. AI last. Validate before promotion.

AI should generate parser configurations/selectors rather than blindly rewriting production source code.

Monitoring Foundation

Current runtime monitoring information includes:

status

attempt

deferredRetryCount

domain

lastAccessReason

lastError

updatedAt

Future monitoring will include:

Active jobs

Success rate

Parser failure rate

Retry rate

429 rate

CAPTCHA rate

Average scrape duration

Missing-field rate

Normalization failure rate

Validation failure rate

Healing attempts

Healing success rate

Domain health

Parser version health

A dedicated monitoring dashboard is still planned.

Run Project

Install dependencies:

npm install

Install Playwright Chromium:

npm run browser

Run development mode:

npm run dev

Run verification:

npm run typecheck

npm test

npm run build

Current Status

Core crawling infrastructure       ✅ Complete

Access-control foundation          ✅ Complete

Fast fetching                      ✅ Complete

Universal structured discovery     ✅ Complete

FieldMatcher                       ✅ Complete

ParserOrchestrator                 ✅ Complete

FieldResolver                      ✅ Complete

Normalizer                         ✅ Complete

Validator                          ✅ Complete

DefaultParserPipeline              ✅ Complete

ParserOutcomePolicy                ✅ Complete

Parser lifecycle integration       ✅ Complete

Coordinator parser integration     ✅ Complete

DOM extraction                     ✅ Complete

Playwright dynamic renderer        ✅ Complete

Browser network evidence collector ✅ Complete

Network extractor contracts 14A    ✅ Complete

DefaultNetworkDataExtractor 14B    ✅ Complete

Network provenance hardening       ✅ Complete

NETWORK resolver source priority   ✅ Complete

Structural context hardening       ✅ Complete

Context-aware matching hardening   ✅ Complete

Duplicate evidence suppression     ✅ Complete

Large integer precision            ✅ Complete

Double-underscore key handling     ✅ Complete

Sensitive evidence handling        ✅ Complete

Error-response contamination       ✅ Complete

Third-party response filtering     ✅ Complete

Website structure contracts        ✅ Complete

Real first-level structure discovery ✅ Complete

Checkbox structure-tree demo UI    ✅ Complete

Recursive structure discovery      ✅ Complete

Real StructureTree → checkbox UI   ✅ Complete

Network parser integration 14C     📌 Later

Failure classification             📌 Planned

Self-healing                       📌 Planned

Monitoring dashboard               📌 Planned

Additional Current Status

ResultStore / scrape-result persistence      ✅ Complete

Bounded recursive structure discovery       ✅ Complete

Real StructureTree → checkbox UI            ✅ Complete

Static page preview                          ✅ Complete

SelectedTarget → scraper bridge             ✅ Complete

Record discovery foundation                 ✅ Complete

Collection quality ranking                   ✅ Complete

Collection redundancy suppression            ✅ Complete

Nested record boundary guard                 ✅ Complete

Record-first target analysis                 ✅ Complete

Record field suggestion curation             ✅ Complete

Semantic field interpretation                ✅ Complete

Scrapable Data Preview                       ✅ Complete

Detected representative record values        ✅ Complete

Record-aware final scrape/export bridge      🚧 In progress / next

Continuation discovery                       🚧 Partial foundation complete

Failure classification                       📌 Planned

Self-healing                                 📌 Planned

Current Verified Baseline

23 test files

269 tests

269 / 269 passing

TypeScript Typecheck: PASS

Build: PASS

The project now has a complete deterministic universal parsing pipeline.

The immediate next work is bounded recursive website-structure discovery and connecting the real StructureTree to the checkbox UI. Phase 14C network-parser integration remains planned for later.