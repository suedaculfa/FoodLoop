---
title: FoodLoop Decision Review
description: Evidence-based review of OPEN FoodLoop decisions DR-01 through DR-18 for human approval
ms.date: 2026-12-15
---

## Document control

> **Status: HISTORICAL DECISION REVIEW. DR-01 through DR-18 are approved in
> [decisions](../decisions.md); this report's earlier OPEN/approval-needed
> sections do not supersede that register.**

This document records the evidence and options considered before human
approval. It is retained for traceability, but it is not an approval or
implementation authority. Use the decision register, functional requirements,
architecture, and backlog for current scope. Statements below that describe a
decision as unresolved reflect the pre-approval state of this historical
review and are not current project status.

This review evaluates the decisions in [decisions](../decisions.md) against
the [backlog](../backlog.md), [development plan](../development-plan.md),
requirements, technical design, the existing
[BRD/TDD](<./FoodLoop – Food Waste Redistribution Platform (1).docx>),
the [working FRS](<./FoodLoop_Functional_Requirements_Specification.docx>),
and repository source. The BRD/TDD and FRS are treated as evidence, not as
proof that a feature is implemented, tested, or approved.

All source findings below are inspection findings. No application behavior,
Azure deployment, external security control, or test result was executed or
verified during this review. The report does not include environment values
or secrets. Existing decision statuses and project files other than this new
report are unchanged.

## Historical decisions requiring approval

The backlog marks the following decisions P0. They block work that could
change core state, security, or deployment behavior.

| Decision | Approval needed before dependent work |
|----------|---------------------------------------|
| DR-01 | Choose who may mark pickup complete and align authorization, UI, and requirements |
| DR-02 | Set the no-show grace interval, time anchor, completion allowance, and listing outcome |
| DR-03 | Choose one-reservation or partial-reservation cardinality and same-recipient rules |
| DR-04 | Select lifecycle execution, schedule, concurrency behavior, and ownership |
| DR-07 | Approve the canonical API methods, paths, schemas, and error contract |
| DR-10 | Confirm external login throttling or approve shared rate-limit implementation and behavior |
| DR-11 | Approve CSRF, Origin, cookie, CORS, and HTTPS policy |
| DR-12 | Approve one listing-state invariant, including terminal-state handling |
| DR-13 | Decide how donor cancellation handles active reservations |
| DR-14 | Approve AI input disclosure, personal-data handling, provider retention, and logging |
| DR-18 | Approve Azure environments, region, network, identity, budget/quota, and recovery constraints |

P0 is the backlog's proposed priority, not an approval or a finding that the
decision is already resolved. DR-05, DR-06, DR-08, DR-09, DR-15, DR-16, and
DR-17 also require an explicit human decision before dependent scope is
treated as approved.

## Evidence conventions

* **Documented behavior** describes the requirements or target design found in
  project documents. Where the BRD/TDD and FRS disagree, the disagreement is
  stated rather than reconciled silently.
* **Implementation evidence** describes repository source only. It is not
  acceptance-test evidence.
* **Recommendation** is a technical recommendation for the accountable human
  owner to consider. It does not change any decision status.
* Backlog task IDs refer to the current draft [backlog](../backlog.md).
  They remain unapproved and are included to identify impact, not to authorize
  implementation.

## DR-01: Pickup completion actor

### Documented behavior

The BRD/TDD says the Recipient marks a reservation completed after physically
collecting the food. The FRS has conflicting material: its role summary
describes the Donor as marking pickups complete, while the completion
requirement leaves the role to DR-01. The decision register correctly leaves
the actor unresolved.

### Implementation evidence

`POST /api/v1/reservations/{reservation_id}/complete` requires an approved
Donor and verifies that the Donor owns the listing. The Donor dashboard
exposes the pickup-completion action. The Recipient reservation flow does not
own this transition. See [reservations/router.py](../../backend/app/modules/reservations/router.py)
and [DonorDashboard.tsx](../../frontend/src/pages/DonorDashboard.tsx).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Recipient marks completion | Matches the BRD/TDD and Recipient's direct knowledge of collection | A Recipient could attest to collection without Donor confirmation |
| Donor marks completion | Matches the current endpoint and dashboard; Donor can confirm hand-off | Conflicts with the BRD/TDD and gives the Recipient no direct completion control |
| Two-party confirmation | Captures both parties' reports and supports disagreement handling | Adds states, timeout rules, UI, and dispute operations not currently specified |

### Impact

* Backend: endpoint authorization and any completion transition change with the
  selected actor.
* Frontend: the completion action and reservation status messaging must match
  that actor.
* Database: existing completion status and timestamp may suffice for a
  single-actor rule; two-party confirmation likely needs additional state.
* Testing: verify allowed and forbidden roles, ownership, repeated completion,
  and status transitions.
* Azure: no direct service change; audit logging and support procedures depend
  on the selected accountability model.

### Dependencies

BL-DEC-01, BL-CORE-03, and BL-TEST-02. FR-DON-09 and API authorization are
affected.

### Non-binding recommendation

Prefer the Recipient as the completion actor for the initial baseline because
that is the explicit BRD/TDD behavior and it describes the person who collects
the food. Do not infer this as approved: the conflicting FRS role summary and
current Donor implementation require the product owner to confirm or revise
the documented behavior. Treat bilateral confirmation as a separate scope
decision.

### Human or mentor approval questions

1. Is Recipient self-attestation the authoritative completion event?
2. Is Donor confirmation required, optional, or out of scope?
3. What correction or dispute path applies after an incorrect completion?

## DR-02: No-show policy and timing

### Documented behavior

The BRD/TDD specifies that an uncompleted pickup becomes `NO_SHOW` 60 minutes
after the listing pickup deadline and that the related listing becomes
`EXPIRED`. It also describes completion after physical pickup. The working
FRS records this rule and flags the implementation mismatch.

### Implementation evidence

`release_overdue_reservations` uses `scheduled_pickup_at + 15 minutes` when a
scheduled time exists. If it is absent, the cutoff is the listing deadline
with no additional grace interval. After release, the listing can become
`OPEN` when its deadline is still in the future; it becomes `EXPIRED` only
when the deadline has passed. The lifecycle worker runs this check on its
schedule, while reservation operations also call the release function. See
[listings/router.py](../../backend/app/modules/listings/router.py),
[reservations/router.py](../../backend/app/modules/reservations/router.py),
and [scheduler.py](../../backend/app/core/scheduler.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| BRD/TDD baseline: 60 minutes after listing deadline, then expire listing | Preserves the documented rule and one clear deadline anchor | Can retain reservations past a scheduled pickup time and may not suit listings with multiple recipients |
| Current code: 15 minutes after each scheduled pickup, reopening eligible stock | Uses the recipient-selected pickup time and can return portions to availability sooner | Differs from BRD/TDD; reopening, multiple reservations, and completion timing need an explicit combined rule |
| Explicit policy based on scheduled pickup, bounded by listing deadline | Can reflect operational pickup slots while preventing reservations beyond the listing window | Requires defining deadline precedence, grace interval, completion allowance, and listing state together |

### Impact

* Backend: cutoff calculations, expiration, and synchronous deadline checks
  must use the same approved rule.
* Frontend: pickup-time selection, countdowns, and no-show explanations must
  match the server rule.
* Database: current scheduled time and listing deadline fields exist; no schema
  change is necessarily required.
* Testing: use boundary-time tests for just-before, at, and just-after cutoff,
  including multiple reservations and delayed job execution.
* Azure: job cadence and alert thresholds interact with the grace interval;
  Azure SQL timing and time-zone behavior require validation.

### Dependencies

BL-DEC-02, BL-CORE-02, BL-TEST-02, and BL-OBS-01. FR-SYS-03 and FR-SYS-04
are affected.

### Non-binding recommendation

Keep the BRD/TDD's 60-minute-after-deadline behavior as the candidate baseline
unless the product owner confirms scheduled pickup time is the intended
operational anchor. It is the only explicit BRD/TDD policy. Resolve the
listing outcome and whether completion remains possible during the grace
period at the same time; choosing a duration alone would leave ambiguous
transitions.

### Human or mentor approval questions

1. Does the timer start at each scheduled pickup or at the listing deadline?
2. Is the grace period 15 minutes, 60 minutes, or another approved value?
3. Can completion be recorded during the grace period, and what happens to
   remaining stock after a no-show?

## DR-03: Reservation cardinality

### Documented behavior

The BRD/TDD describes one active reservation per listing. The current FRS
research notes that the later migration removes the filtered unique index and
that the implementation supports partial reservations by multiple
organizations. The decision register asks for cardinality and
same-recipient behavior to be confirmed.

### Implementation evidence

The reservation route accepts a requested portion count, locks the listing,
and calculates committed portions from `RESERVED` and `COMPLETED`
reservations. The migration
[d4b2a8c1e5f3_allow_partial_reservations.py](../../backend/alembic/versions/d4b2a8c1e5f3_allow_partial_reservations.py)
removes the filtered unique index. See
[reservations/router.py](../../backend/app/modules/reservations/router.py)
and [FoodListing model](../../backend/app/modules/listings/models.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| One active reservation per listing | Matches BRD/TDD; simpler user experience and stock transitions | Prevents splitting large listings across Recipients; conflicts with the later migration and current behavior |
| Multiple partial reservations | Uses the existing portion model and row-locking flow; supports distribution across organizations | Requires rigorous cross-row stock and status invariants; current code has no automated concurrency evidence |
| Multiple reservations but one per Recipient organization | Prevents duplicate same-organization bookings while still splitting stock | Adds a uniqueness and update rule not established by current documents |

### Impact

* Backend: allocation, locking, editing, no-show release, dispute resolution,
  and listing status calculations depend on this rule.
* Frontend: reservation controls must communicate remaining quantity and any
  organization-level limit.
* Database: a single-reservation policy could reintroduce a filtered unique
  index; partial reservation policy requires suitable indexes and transaction
  guarantees.
* Testing: separate-session concurrency tests must prove that committed
  portions never exceed stock under the chosen rule.
* Azure: Azure SQL transaction isolation and deployment migration behavior
  must be validated; no additional Azure service is implied.

### Dependencies

BL-DEC-03, BL-CORE-01, BL-TEST-02, and BL-DB-01. FR-REC-02, FR-REC-03,
FR-REC-09, and FR-SYS-06 are affected.

### Non-binding recommendation

If the product accepts multiple Recipients per listing, preserve partial
reservations because they fit the existing `portion_count` and
`reserved_portions` model and the later migration. This option is not
documented as approved. Do not adopt it until same-Recipient behavior,
cancellation, no-show, and concurrency semantics are approved and tested.

### Human or mentor approval questions

1. Can one listing have multiple active reservations?
2. Can one Recipient organization hold more than one active reservation for
   the same listing?
3. Does cancellation or no-show release portions for another Recipient?

## DR-04: Lifecycle execution model

### Documented behavior

The TDD proposes a Kubernetes CronJob every five minutes with
`concurrencyPolicy: Forbid`. The FRS requires the lifecycle schedule to be
approved under DR-04. The documented target includes AKS but is not deployed.

### Implementation evidence

FastAPI's lifespan starts `periodic_lifecycle_worker`; the worker runs a
database sweep every 60 seconds in each application process. An authenticated
manual sweep is also exposed. See [main.py](../../backend/app/main.py),
[scheduler.py](../../backend/app/core/scheduler.py), and
[admin/router.py](../../backend/app/modules/admin/router.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Dedicated Kubernetes CronJob | Matches TDD; separates job execution from API replicas and supports job-level monitoring | Requires AKS job configuration, concurrency controls, and safe retry/idempotency behavior |
| One dedicated scheduler process | Avoids running the sweep in every API replica and can work outside Kubernetes | Adds a separately operated process and leader/ownership considerations |
| In-process worker per API process | Matches current code and is straightforward locally | Multiple replicas can run overlapping sweeps; cadence follows process lifecycle and error handling is only logged |

### Impact

* Backend: sweep idempotency, locking, transaction boundaries, and manual
  invocation must agree with the runner.
* Frontend: no direct user interface change; admin sweep feedback should
  remain distinct from scheduled processing.
* Database: concurrent sweep behavior and SQL Server locking need integration
  tests.
* Testing: verify retries, overlap prevention, delayed runs, and duplicate
  execution safety.
* Azure: directly affects AKS CronJob/pod design, identity, job alerts, and
  workload ownership.

### Dependencies

BL-DEC-04, BL-CORE-02, BL-INFRA-01, and BL-OBS-01. FR-SYS-01 and FR-SYS-05
are affected.

### Non-binding recommendation

Prefer a dedicated Kubernetes CronJob if AKS remains the approved target.
That matches the TDD and avoids coupling scheduled work to every API replica.
Retain immediate deadline validation in API requests, make the sweep safe to
retry, and approve the interval and overlap policy before deployment.

### Human or mentor approval questions

1. Is AKS the approved runtime for the lifecycle job?
2. Is five minutes the required interval, or is another latency target needed?
3. Who owns failure response, retries, duplicate prevention, and manual
   execution?

## DR-05: Admin distribution statistics

### Documented behavior

The BRD/TDD requires an Admin distribution-statistics view. The FRS defines
the metric as the total number of portions distributed through
`COMPLETED` reservations.

### Implementation evidence

The Admin router contains organization governance, user blocking, and manual
sweep operations, but no statistics endpoint. The Admin dashboard displays
governance and sweep feedback, not distribution totals. See
[admin/router.py](../../backend/app/modules/admin/router.py) and
[AdminDashboard.tsx](../../frontend/src/pages/AdminDashboard.tsx).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Implement the FRS total for MVP | Satisfies a specific documented measure and can be an aggregate query | Requires agreement on whether disputed accepted pickups count and suitable authorization |
| Defer statistics from MVP | Reduces initial scope and avoids presenting an undefined metric | Leaves a stated BRD/TDD capability unavailable |
| Expand to historical or filtered analytics | Supports operational analysis | Adds definitions, UI, query, retention, and privacy scope not established in the current request |

### Impact

* Backend: add an Admin-only aggregate route if approved.
* Frontend: add a clearly defined statistic to the Admin view.
* Database: likely aggregate completed reservation portions; performance depends
  on data volume and indexes.
* Testing: verify authorization and equality to the sum of qualifying
  `COMPLETED` reservation portions, including accepted disputes.
* Azure: no new service implied; monitor query latency if the dataset grows.

### Dependencies

BL-DEC-05 and BL-ADMIN-01. FR-ADMIN-11 is affected.

### Non-binding recommendation

Implement only the single FRS metric for MVP if the product owner confirms the
scope and definition. Keep richer analytics deferred. Do not describe the
feature as complete based on source inspection; no route or UI is present.

### Human or mentor approval questions

1. Is the total distributed-portions metric required for MVP?
2. Does it include accepted no-show disputes that become `COMPLETED`?
3. Should the metric be lifetime total only or support date ranges?

## DR-06: Readiness endpoint

### Documented behavior

The TDD specifies `GET /health/ready`, returning HTTP 200 when Azure SQL is
reachable and HTTP 503 otherwise. The FRS repeats this contract. The draft
NFR also proposes alerting on sustained readiness failure.

### Implementation evidence

The FastAPI application exposes public `GET /health/live`, which returns a
process status. No readiness route or database reachability check appears in
[main.py](../../backend/app/main.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Add DB-backed readiness as specified | Matches TDD and gives AKS a dependency-aware readiness signal | Each probe can query the database; must avoid treating transient DB failure as liveness failure |
| Readiness checks only process initialization | Low database load | Does not establish that the API can serve database-backed requests |
| Defer readiness until a hosted runtime is approved | Avoids an unused probe contract during local-only development | Delays a documented deployment requirement and related alerting |

### Impact

* Backend: add a separate route and bounded database check; keep liveness
  independent.
* Frontend: no direct change.
* Database: probe frequency and query cost should be bounded; no schema change
  expected.
* Testing: verify 200/503 behavior with reachable and unavailable database
  conditions.
* Azure: AKS readiness probes and rollout routing depend on the result; Azure
  Monitor alerting needs an agreed threshold.

### Dependencies

BL-DEC-06, BL-OPS-01, BL-INFRA-01, and BL-OBS-01. FR-SYS-08, FR-SYS-09, and
NFR-OBS-01 are affected.

### Non-binding recommendation

Add DB-backed readiness if the API is deployed to AKS, consistent with the
TDD. Keep Gemini out of readiness because recommendations are an optional
feature and Gemini availability should not make core listing and reservation
operations unready. Maintain the existing liveness endpoint as a distinct
process check.

### Human or mentor approval questions

1. Is readiness required for the approved MVP hosting environment?
2. Is Azure SQL the only dependency that should fail readiness?
3. What response body, probe cadence, and alert threshold are required?

## DR-07: Canonical API contract

### Documented behavior

The TDD API table differs from the current routes. The draft API design
records the source contract without replacing the TDD contract and notes that
the uniform error envelope is not implemented consistently.

### Implementation evidence

The source provides `GET /api/v1/reservations/me`; cancellation and completion
are `POST` action routes. It also exposes reservation edit, confirm, dispute,
penalty, and manual-sweep routes. The TDD describes different reservation
paths and methods. See [reservations/router.py](../../backend/app/modules/reservations/router.py),
[admin/router.py](../../backend/app/modules/admin/router.py), and
[api-design](../api-design.md).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Adopt current source routes as canonical and update docs | Avoids changing existing frontend calls and makes current OpenAPI authoritative | Requires explicit acceptance of deviations from the TDD and any inconsistent error shapes |
| Change source to match the TDD | Preserves the older documented contract | May break frontend callers and still requires contract clarification for routes added later |
| Introduce a versioned compatibility contract | Allows staged clients and migration | Adds parallel routes, support burden, and a deprecation policy not currently requested |

### Impact

* Backend: route methods, paths, schemas, response codes, and error handling
  must be made consistent.
* Frontend: API calls and error rendering must follow the chosen contract.
* Database: no direct schema impact.
* Testing: generate and review OpenAPI; contract tests should cover success,
  failure, authorization, and validation responses.
* Azure: API gateway or ingress configuration may depend on stable paths; no
  service choice is forced by this decision.

### Dependencies

BL-DEC-07 and BL-API-01, with BL-TEST-01 as the test foundation. NFR-API-01
and Recipient/Donor reservation requirements are affected.

### Non-binding recommendation

Use the current source routes as the MVP contract and update the TDD/API
design only after the product and architecture owners approve that choice.
The existing frontend already targets the current routes, and source
inspection is a stronger description of present behavior than the older
endpoint table. Capture OpenAPI and test it before declaring the contract
stable.

### Human or mentor approval questions

1. Are existing frontend routes the canonical MVP contract?
2. Is backward compatibility required for any external client?
3. Should the TDD error envelope be adopted for every error class, including
   validation errors?

## DR-08: No-show restriction and dispute policy

### Documented behavior

The BRD/TDD does not establish a repeated-no-show restriction or a dispute
window. The working FRS specifies a sliding 30-day window, a three-day
reservation block after three countable no-shows, a 24-hour dispute period,
and Donor resolution. The decision register correctly treats the policy as
unapproved.

### Implementation evidence

`penalties.py` implements the three-no-show/30-day calculation and a
three-day block. Reservation routes allow disputes within 24 hours and allow
the Donor to resolve them. A Recipient-facing penalty message exists. See
[penalties.py](../../backend/app/modules/reservations/penalties.py),
[reservations/router.py](../../backend/app/modules/reservations/router.py),
and [Disputes.tsx](../../frontend/src/components/Disputes.tsx).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Approve the current policy | Keeps current behavior and gives a stated consequence for repeated missed pickups | Requires fairness, exception, appeal, and user-notice policy not established in BRD/TDD |
| Remove or defer penalties and disputes | Avoids enforcing undocumented sanctions | Requires changing existing behavior and may leave contested no-shows unresolved |
| Define a revised, configurable policy | Allows operational adjustments with an explicit human-owned policy | Adds configuration, audit, and policy-version complexity |

### Impact

* Backend: penalty calculations, countable no-shows, accepted/rejected
  disputes, and reservation eligibility depend on the approved policy.
* Frontend: error messaging, dispute actions, timelines, and appeals need
  consistent wording.
* Database: current no-show and dispute timestamps/statuses support the
  implemented flow; a formal appeal or policy audit may require schema work.
* Testing: cover sliding-window boundaries, disputed cases, repeat offenses,
  and whether accepted disputes lift a block.
* Azure: no direct service change; support and audit retention requirements
  should inform monitoring and operational procedures.

### Dependencies

BL-DEC-08 and BL-TEST-02. FR-SYS-07, FR-REC-13, FR-REC-14, FR-DON-10, and
FR-DON-11 are affected. The backlog currently has no dedicated
implementation task for changing or formally activating the penalty policy;
BL-TEST-02 covers state-transition testing but does not itself approve the
policy.

### Non-binding recommendation

Keep the current policy OPEN and do not treat its presence in code or the FRS
as approval. Before further rollout, the product owner should either approve
the complete policy, including appeal and communication rules, or explicitly
defer/replace it and add a corresponding backlog task.

### Human or mentor approval questions

1. Are three countable no-shows in a rolling 30 days and a three-day block
   acceptable?
2. What grounds and evidence can a Recipient submit in a dispute?
3. Is Donor resolution final, or is an Admin appeal required?
4. Which users receive notice, and when are blocks lifted?

## DR-09: Ingredient, cuisine, allergen, and safety data

### Documented behavior

The FRS proposes AI matching against listing text and prohibits claims about
ingredients, cuisine, allergens, or safety unless supported by Donor-provided
information. It identifies the decision between structured Donor-supplied
tags and text-only matching. The BRD/TDD places food information
responsibility on the Donor and does not establish a certified safety data
source.

### Implementation evidence

`FoodListing` stores title, description, category, portion count, location,
deadline, and status; it has no structured ingredient, cuisine, allergen, or
food-safety fields. The Donor form asks for allergen or storage details in
free-text description. AI intent and ranking operate over text and existing
listing fields. See [models.py](../../backend/app/modules/listings/models.py),
[DonorDashboard.tsx](../../frontend/src/pages/DonorDashboard.tsx), and
[recommendation_service.py](../../backend/app/modules/ai/services/recommendation_service.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Text-only matching with no unsupported claims | Avoids schema expansion and is consistent with current listing data | Text may be incomplete, ambiguous, or inconsistent; cannot support reliable structured filtering |
| Add Donor-supplied structured fields | Makes filtering and display more explicit and testable | Requires migration, user entry/maintenance, and clear responsibility for accuracy |
| Use an external food/allergen taxonomy | Could standardize terminology | No data source, licensing, provenance, update, or safety-governance decision exists |

### Impact

* Backend: matching rules and validation must distinguish stated data from
  model-generated interpretation.
* Frontend: Donor entry, Recipient filters, and safety disclaimers depend on
  the selected evidence model.
* Database: text-only requires no schema change; structured tags require a
  reviewed schema and migration.
* Testing: ensure AI never asserts an unsupported ingredient/allergen/safety
  fact and test missing or contradictory Donor descriptions.
* Azure: no direct service change; data governance and provider transmission
  remain relevant to Gemini use.

### Dependencies

BL-DEC-09, BL-AI-01, and BL-AI-02. FR-AI-REC-05 and FR-AI-DON-06 are affected.

### Non-binding recommendation

For any initial AI scope, use only Donor-provided listing text and existing
fields; do not infer allergen or food-safety claims. Add structured
Donor-supplied fields only if the product owner defines their meaning,
maintenance responsibility, and user-facing disclaimers. Do not imply that
either approach certifies food safety.

### Human or mentor approval questions

1. Is text-only matching sufficient for the MVP?
2. If structured fields are added, which exact attributes are required and
   who is responsible for their accuracy?
3. What safety language must appear to Donors and Recipients?

## DR-10: Login throttling

### Documented behavior

The TDD specifies no more than five failed attempts per account and source IP
within 15 minutes, using shared Redis counters across backend replicas. The
draft NFR records HTTP 429 and a `Retry-After` header as acceptance criteria.

### Implementation evidence

The login route validates credentials and returns 401 on failure, but no
account/IP counter or throttling implementation was found. Backend settings
do not include Redis configuration. See [auth/router.py](../../backend/app/modules/auth/router.py),
[config.py](../../backend/app/core/config.py), and
[deployment-architecture](../deployment-architecture.md).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Shared Redis counters as documented | Consistent across replicas; matches the TDD and proposed Azure Managed Redis | Adds a dependency, operational configuration, and a Redis failure policy |
| In-process counters | Low setup overhead for a single local process | Not shared across replicas and reset on process restart; unsuitable for the documented deployment |
| Edge/WAF throttling only | Can absorb broad abusive traffic before it reaches the API | May not enforce the account-and-IP pair rule or produce the required application response semantics |

### Impact

* Backend: atomically count failures by the approved key and return consistent
  429/`Retry-After` behavior.
* Frontend: display a non-sensitive retry message without exposing account
  existence.
* Database: no schema change if Redis is selected; an alternative persistence
  design would require additional review.
* Testing: verify threshold, expiry boundary, shared replica behavior, account
  enumeration resistance, and Redis outage handling.
* Azure: Managed Redis and network/identity configuration become deployment
  dependencies if the documented design is retained.

### Dependencies

BL-DEC-10, BL-SEC-01, BL-INFRA-01, and BL-CI-01. NFR-SEC-03 is affected.

### Non-binding recommendation

If the TDD policy remains in force, use shared, atomic Redis counters rather
than process-local counters. Confirm the precise counter keys, trusted
source-IP handling behind ingress, and behavior during Redis failure before
implementation. Do not claim there is an external control without evidence.

### Human or mentor approval questions

1. Does the five-attempt threshold apply to each account/IP pair or separately
   to account and IP?
2. Which proxy headers are trusted for source IP?
3. Should login fail open or fail closed when Redis is unavailable?
4. Is Azure Managed Redis approved for the target environment?

## DR-11: Cookie, CSRF, Origin, and CORS policy

### Documented behavior

The TDD requires HTTPS-only secure cookies, a deployment-dependent `SameSite`
setting, anti-CSRF tokens, Origin validation, and an explicit CORS allowlist.
The security design keeps cookie authentication and treats production origin
configuration as unresolved.

### Implementation evidence

The JWT cookie is HttpOnly and `SameSite=Lax`; `Secure` is controlled by a
setting that defaults to false. CORS allows two localhost origins with
credentials. No CSRF token or Origin validation was found. See
[auth/router.py](../../backend/app/modules/auth/router.py),
[config.py](../../backend/app/core/config.py), and
[main.py](../../backend/app/main.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Keep cookie auth; add CSRF and strict Origin controls | Preserves the current session model and matches the TDD security direction | Requires coordination between frontend, API, and domain/cookie deployment configuration |
| Use a same-site frontend/API routing arrangement | Can simplify cookie policy and reduce cross-site behavior | Requires an approved DNS, routing, and hosting topology; not established by current deployment evidence |
| Replace cookies with bearer tokens | Removes browser ambient-cookie CSRF behavior | Changes authentication storage and exposure risks; not aligned with the documented cookie design |

### Impact

* Backend: configure secure cookie attributes, Origin checks, CSRF validation,
  and environment-specific CORS.
* Frontend: send the approved CSRF value and use credentialed requests only
  with approved origins.
* Database: no direct schema impact.
* Testing: reject missing/invalid CSRF values and unauthorized origins; verify
  cookies are Secure in production configuration.
* Azure: Static Web Apps/API domains, TLS termination, ingress, custom domains,
  and forwarded headers determine cookie and CORS behavior.

### Dependencies

BL-DEC-11, BL-SEC-02, BL-INFRA-01, and BL-TEST-01. FR-AUTH-08, NFR-SEC-04,
and NFR-SEC-05 are affected.

### Non-binding recommendation

Retain HttpOnly cookie authentication and implement explicit CSRF and Origin
validation with non-wildcard, environment-specific CORS. Set production
`Secure` unconditionally. Select `SameSite` only after the frontend/API domain
topology is approved; do not assume the local `Lax` setting is sufficient for
the Azure cross-origin flow.

### Human or mentor approval questions

1. Will the frontend and API use same-site custom domains or separate sites?
2. Which CSRF token mechanism and state-changing methods are in scope?
3. Which exact origins, methods, and headers are allowed per environment?
4. What is the approved production cookie policy?

## DR-12: Listing status invariant

### Documented behavior

The FRS defines listing status from total, completed, reserved, and available
portions, and says the same rule applies across reservation creation,
cancellation, edit, completion, no-show, accepted dispute, and suspension.
It also states that cancelled listings should not be reopened. The decision
register identifies inconsistent recalculation as OPEN.

### Implementation evidence

`_sync_listing_status_from_stock` calculates `COMPLETED`, `RESERVED`, `OPEN`,
or `EXPIRED`, but does not guard `CANCELLED`. The function is called from
reservation transitions. Other paths directly set listing status, including
no-show release and organization suspension. See
[reservations/router.py](../../backend/app/modules/reservations/router.py),
[listings/router.py](../../backend/app/modules/listings/router.py), and
[admin/router.py](../../backend/app/modules/admin/router.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Central invariant with `CANCELLED` terminal | Prevents ordinary reservation updates from reopening a cancelled listing | Must define any explicit administrator correction or restoration path |
| Recompute every status from stock and deadline | Consistent derived state and less duplicated transition logic | Cannot represent cancellation as a derived value without separate terminal-state precedence |
| Keep flow-specific assignments | Minimizes immediate code change | Preserves divergent transitions and makes edge cases hard to test or reason about |

### Impact

* Backend: centralize transitions and define precedence for `CANCELLED`,
  `COMPLETED`, `EXPIRED`, `RESERVED`, and `OPEN`.
* Frontend: status badges, available quantities, and cancellation actions must
  reflect the invariant.
* Database: existing status enum/check constraint can represent the states;
  transaction rules may need adjustment.
* Testing: verify every stock-changing path, including cancellation,
  no-show, suspension, and accepted dispute.
* Azure: no direct service change; correctness depends on transaction and
  concurrency behavior in Azure SQL.

### Dependencies

BL-DEC-12, BL-CORE-01, and BL-TEST-02. FR-SYS-04, FR-REC-03, FR-REC-12, and
FR-ADMIN-06 are affected.

### Non-binding recommendation

Use a single status transition function with `CANCELLED` treated as terminal
for ordinary reservation operations. Reconcile all direct status assignments
against it. This is technically safer than independently recalculating
statuses, but the owner must approve restoration and precedence rules.

### Human or mentor approval questions

1. Is `CANCELLED` terminal, and can an Admin ever restore a cancelled listing?
2. When all portions are completed but some reservations are still active,
   which status has precedence?
3. How should expired listings with still-reserved portions be represented?

## DR-13: Donor cancellation with active reservations

### Documented behavior

The FRS says Donor organization suspension cancels active reservations, but
the BRD/TDD does not define ordinary listing cancellation while reservations
exist. The decision register offers blocking, cascading cancellation, or
another approved workflow.

### Implementation evidence

Donor cancellation is allowed for an `OPEN` listing. With partial
reservations, an `OPEN` listing can still have active `RESERVED` reservations.
The cancel route sets the listing to `CANCELLED` and does not update those
reservations. Donor suspension separately cancels active reservations. See
[listings/router.py](../../backend/app/modules/listings/router.py) and
[admin/router.py](../../backend/app/modules/admin/router.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Block donor cancellation while active reservations exist | Avoids silently invalidating Recipient reservations and requires no unimplemented notification system | Can prevent urgent withdrawal of unsafe or unavailable food |
| Atomically cancel the listing and active reservations | Leaves no active reservation attached to a cancelled listing | Recipients need timely notice; notification delivery is not implemented |
| Allow cancellation but preserve reservations for hand-off | Avoids automatically cancelling Recipient claims | Leaves unclear whether pickup can proceed and risks inconsistent UI/status behavior |

### Impact

* Backend: cancellation eligibility, transaction scope, and reservation
  transitions must be defined together.
* Frontend: Donors need a clear block/cascade result; Recipients need to know
  if a booking remains valid.
* Database: current status and cancellation timestamps can represent a
  cascade; notification history would require additional design.
* Testing: verify listing and reservation transitions are atomic and no active
  reservation becomes orphaned.
* Azure: no direct service change; if notification is chosen, a delivery
  service and operational guarantees need a separate decision.

### Dependencies

BL-DEC-13, BL-CORE-01, and BL-TEST-02. FR-DON-03 and NFR-DATA-01 are affected.

### Non-binding recommendation

Until reliable Recipient notification exists, block ordinary Donor
cancellation when active reservations are present, with an explicit
operational exception for urgent safety withdrawal. If the owner instead
chooses cascade cancellation, require an approved notice mechanism and make
the listing/reservation updates atomic. This avoids silent invalidation.

### Human or mentor approval questions

1. Should cancellation be blocked, cascade, or preserve existing pickups?
2. Is urgent food-safety withdrawal an exception, and how is it handled?
3. Is a notification channel required before cancellation can proceed?

## DR-14: Gemini personal-data and retention policy

### Documented behavior

The FRS and security design identify that Recipient prompts may contain
personal data. They leave filtering, user notice, provider retention/training,
and request/response logging policy unresolved. The current design says AI
output does not replace authorization or normal reservation validation.

### Implementation evidence

The recommendation route passes `payload.query` to the Gemini-backed
recommendation service. Candidate listing content is also used for ranking.
No masking or disclosure policy is present in the repository documentation
or code findings. See [ai/router.py](../../backend/app/modules/ai/router.py),
[recommendation_service.py](../../backend/app/modules/ai/services/recommendation_service.py),
and [security-design](../security-design.md).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Minimize outbound data and establish provider controls before use | Reduces unnecessary data transfer and creates a reviewable retention boundary | Requires provider-contract/configuration review and may constrain prompts |
| Detect or redact likely personal data before transmission | Can reduce accidental disclosure | Detection is imperfect and can remove useful food/location context |
| Disable external AI until policy is approved | Avoids sending free text to a third party before approval | Defers the feature and leaves the current backend route to be gated or otherwise addressed |

### Impact

* Backend: constrain fields, define redaction and logging, and enforce
  approved provider configuration.
* Frontend: provide an accurate disclosure and avoid requesting unnecessary
  personal information.
* Database: define whether prompts/responses are retained; do not persist
  them by default without an approved purpose and retention period.
* Testing: use representative PII cases, verify outbound payload boundaries,
  and ensure secrets/prompts are excluded from logs.
* Azure: Gemini API key storage, outbound network policy, provider access, and
  monitoring require approved configuration; no provider retention behavior
  is assumed here.

### Dependencies

BL-DEC-14, BL-AI-01, and BL-AI-02. FR-AI-REC-09, FR-AI-REC-10, and privacy
NFRs are affected.

### Non-binding recommendation

Do not release the Gemini-backed path until the owner approves disclosure,
provider handling, outbound fields, and retention/logging. Minimize data to
the user query and candidate fields needed for ranking, and avoid storing
prompt/response content unless a documented purpose and retention period are
approved. No claim is made here about Google's current retention settings.

### Human or mentor approval questions

1. What notice and consent, if any, are required before sending a query?
2. Which provider retention/training terms are acceptable and who verifies
   them?
3. Are prompts, candidate records, or model responses retained in logs or
   telemetry, and for how long?
4. Is AI disabled if the approved data-handling conditions cannot be met?

## DR-15: Donor AI language support

### Documented behavior

The FRS proposes Turkish and English for Recipient recommendation input. It
does not establish Donor AI language behavior; the decision register asks
whether Donor drafting should support Turkish and English if that feature is
approved.

### Implementation evidence

The implemented recommendation service instructs Gemini to return English
values. No Donor drafting route or service was found. The Donor AI schemas
are not evidence of an implemented language workflow. See
[recommendation_service.py](../../backend/app/modules/ai/services/recommendation_service.py)
and [AI schemas](../../backend/app/modules/ai/schemas.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Turkish and English input/output | Aligns with the FRS Recipient language proposal and local user context | Requires bilingual quality and validation testing; not currently implemented for Donor drafting |
| English only | Narrows initial prompt and quality scope | May not serve Donors using Turkish and conflicts with likely local usage |
| Detect input language and return the same language | More flexible user experience | Language detection and mixed-language handling add failure modes and test scope |

### Impact

* Backend: define language detection, output constraints, and validation for
  any approved drafting endpoint.
* Frontend: labels, correction flow, and errors need localization behavior.
* Database: no schema change expected unless language metadata is retained.
* Testing: verify Turkish and English examples, missing fields, and that
  generated content does not invent safety or inventory facts.
* Azure: no direct service change; Gemini model capability, outbound
  configuration, and monitoring are shared with DR-14.

### Dependencies

BL-DEC-15 and BL-AI-02. FR-AI-DON-08 is affected.

### Non-binding recommendation

If Donor AI is approved, support Turkish and English as the candidate scope
because the FRS proposes those languages for the related Recipient AI flow.
Keep this conditional on DR-17 approval and validate each language before
claiming support.

### Human or mentor approval questions

1. Is Donor AI drafting in scope at all?
2. Should output follow the detected input language or use a fixed language?
3. Are mixed-language inputs and user translation controls required?

## DR-16: Recipient AI recommendation scope

### Documented behavior

The working FRS labels Recipient recommendations proposed and specifies
Turkish/English request interpretation, ranking, no unsupported food claims,
and hand-off to the normal reservation flow. The decision register asks
whether the feature belongs in MVP and what its release conditions are.

### Implementation evidence

An approved-Recipient-only backend route exists at
`POST /api/v1/ai/recommendations`. It calls Gemini to interpret query text,
then ranks database candidates. No frontend integration was found. This is
partial implementation, not an end-to-end feature or verified behavior. See
[ai/router.py](../../backend/app/modules/ai/router.py),
[recommendation_service.py](../../backend/app/modules/ai/services/recommendation_service.py),
[listing_match_service.py](../../backend/app/modules/ai/services/listing_match_service.py),
and [RecipientDashboard.tsx](../../frontend/src/pages/RecipientDashboard.tsx).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Complete and release in MVP | Uses existing backend work and offers a distinct natural-language discovery experience | Requires frontend, privacy, language, reliability, safety, and AI test work |
| Defer and keep unavailable until approved | Prevents an unapproved external-AI feature from being treated as product scope | Requires a release gate for the existing route and delays user feedback |
| Release as a limited opt-in experiment | Enables measured learning without claiming a core requirement is complete | Requires experiment consent, metrics, support ownership, and an explicit boundary |

### Impact

* Backend: keep candidate eligibility and reservation validation authoritative;
  define outage and no-result behavior.
* Frontend: add a user-facing request, recommendation results, and normal
  reservation hand-off only if approved.
* Database: current listing fields support current matching; structured data
  depends on DR-09.
* Testing: verify approved language, actual listing IDs, eligibility,
  fallback behavior, and no AI bypass of normal reservation checks.
* Azure: Gemini credentials, outbound access, cost limits, privacy, and
  service monitoring require approval.

### Dependencies

BL-DEC-16 and BL-AI-01. BL-TEST-01 is a prerequisite; BL-TEST-03 is relevant
to the frontend experience. FR-AI-REC-01 through FR-AI-REC-10 are affected.

### Non-binding recommendation

Treat the feature as not accepted for MVP until DR-14 privacy controls and
the user experience are approved. If released, complete the Recipient
frontend integration and preserve normal backend reservation checks. Gate the
existing route according to the approved release scope rather than assuming
that a backend endpoint constitutes a delivered feature.

### Human or mentor approval questions

1. Is Recipient AI in the approved MVP, an opt-in experiment, or deferred?
2. Which languages, recommendation count, and user disclosure are required?
3. What outage and no-result experience is acceptable?
4. What release evidence and AI quality criteria are required?

## DR-17: Donor AI listing drafts

### Documented behavior

The FRS proposes natural-language Donor input to prefill a draft listing. It
requires explicit Donor review and submission, missing-field handling, and
prohibits invented ingredient or safety claims. The decision register leaves
MVP scope and submit boundaries open.

### Implementation evidence

AI schemas include draft-related data structures, but no Donor drafting
endpoint or service was found. The existing Donor dashboard publishes
listings through its standard form and API. See [AI schemas](../../backend/app/modules/ai/schemas.py),
[DonorDashboard.tsx](../../frontend/src/pages/DonorDashboard.tsx), and
[listings/router.py](../../backend/app/modules/listings/router.py).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Defer Donor AI | Avoids adding a second external-AI workflow before Recipient AI privacy and quality are established | Does not deliver the proposed convenience feature |
| Implement editable, non-persisted drafts | Keeps the Donor in control and avoids automatic publication | Requires missing-field UX, language, privacy, validation, and prompt-quality work |
| Generate and publish listings automatically | Reduces Donor steps | Bypasses the intended human review boundary and risks inventing operational facts |

### Impact

* Backend: add a separate draft endpoint only if approved; normal listing
  validation remains authoritative.
* Frontend: drafts must be editable, discardable, and explicitly submitted.
* Database: no draft persistence is needed for an in-browser draft; persisted
  drafts would require lifecycle and retention design.
* Testing: verify no listing is created until explicit submission and that
  absent facts remain absent.
* Azure: shares Gemini key, egress, data handling, and monitoring requirements
  from DR-14.

### Dependencies

BL-DEC-17 and BL-AI-02. FR-AI-DON-01 through FR-AI-DON-09 are affected.

### Non-binding recommendation

Defer Donor AI until Recipient AI privacy and operational safeguards are
approved and evaluated. If later approved, use an editable, non-persisted
draft that cannot publish without explicit Donor submission. Do not generate
missing inventory quantities, pickup locations, deadlines, ingredients, or
safety facts.

### Human or mentor approval questions

1. Is Donor AI drafting in MVP or deferred?
2. Must drafts be ephemeral, or may they be saved?
3. What fields may be inferred, and which must always be entered by the
   Donor?
4. Which language scope and privacy disclosure apply?

## DR-18: Azure deployment constraints and readiness

### Documented behavior

The TDD proposes Azure Static Web Apps for React, Azure SQL, AKS for the
FastAPI service and jobs, Azure Container Registry, Key Vault, Azure Monitor
and Log Analytics, Azure Managed Redis, Bicep, and GitHub Actions. It also
describes workload identity, SQL token authentication, and a migration job.
The repository does not specify environment, region, network, budget/quota,
or recovery objectives.

### Implementation evidence

The tracked Compose setup runs SQL Server for local development; it does not
build or run the API or frontend. The draft deployment design records no
application Dockerfile, Kubernetes manifests, infrastructure code, CI/CD
workflow, Azure resource configuration, migration job, or deployment
evidence. See [docker-compose.yml](../../docker-compose.yml),
[deployment-architecture](../deployment-architecture.md), and
[technical-design](../technical-design.md).

### Options

| Option | Advantages | Disadvantages |
|--------|------------|---------------|
| Provision the full TDD target at once | Closely follows the documented Azure topology and can support production-style integration | Commits to AKS and multiple services before cost, quota, network, or operational fit is known |
| Stage environments, validating one gate at a time | Preserves the documented stack while controlling cost and surfacing identity, migration, and networking issues incrementally | Requires explicit environment promotion and may defer production readiness |
| Reconsider the hosting topology before provisioning | Allows assessment of simpler hosting if AKS's operational burden is not justified | Changes the documented deployment direction and requires an approved architecture decision, not an implicit substitution |

### Service evaluation

| Service | Assessment from repository evidence |
|---------|-------------------------------------|
| Azure Static Web Apps | A plausible host for the Vite build; frontend deployment, SPA fallback, API origin, and credentialed cookie behavior remain unvalidated |
| Azure SQL | Aligns with SQL Server models and dialect use; identity, network access, migrations, backup, and restore remain unconfigured |
| AKS | Matches the TDD target and supports API containers/jobs; no image, probes, ingress, identity, capacity, or operational-cost evidence exists |
| Azure Container Registry | Required by the documented AKS image flow; no registry or image pipeline exists |
| Key Vault | Appropriate candidate for production secrets; workload identity and role assignments are not configured |
| Azure Monitor and Log Analytics | Appropriate candidate for health, job, and API telemetry; instrumentation, dashboards, alerts, and retention are absent |
| Azure Managed Redis | Matches the TDD rate-limit design; no integration exists and its need depends on DR-10 |

No Azure cost, quota, availability, or recovery measurement is asserted.

### Impact

* Backend: containerization, configuration, workload identity, SQL access, job
  deployment, and readiness are affected.
* Frontend: Static Web Apps build, routing, API origin, and cookie/CSRF
  behavior must be validated against DR-11.
* Database: Azure SQL connectivity, Alembic migration sequencing, backup,
  restore, and approved RPO/RTO are required.
* Testing: CI needs build, test, migration, image, infrastructure, and
  post-deployment checks; no such pipeline is present.
* Azure: all listed services require approved regions, networking, identity,
  quota, budget, ownership, and monitoring policies.

### Dependencies

BL-DEC-18, BL-DOCKER-01, BL-INFRA-01, BL-CI-01, BL-OBS-01, and BL-PERF-01.
NFR-REC-01 and NFR-DEP-01 are affected. DR-04, DR-06, DR-10, and DR-11
constrain the target.

### Non-binding recommendation

Preserve the documented technology choices, but use staged environment
approval rather than provisioning the complete target before constraints are
known. Validate local containerization and migration behavior first, then a
non-production Azure environment, and only then production gates. Retain AKS
as the documented candidate, but require an explicit operational-fit,
capacity, and cost review before committing to it. Do not assign RPO/RTO,
region, budget, or availability values without the responsible human owner.

### Human or mentor approval questions

1. Which environments are required, and who owns each?
2. Which Azure region, network boundaries, DNS/custom domains, and identity
   model are approved?
3. What budget and quota constraints apply, and is AKS's operational burden
   acceptable?
4. Are Static Web Apps, Azure SQL, AKS, ACR, Key Vault, Monitor, and Redis
   all in scope, or are any conditional?
5. What backup retention, recovery procedure, RPO, and RTO must be approved?
6. Who approves production access, incident response, and resource lifecycle?

## Cross-decision inconsistencies and follow-up

1. **Completion actor conflict:** BRD/TDD says Recipient; the FRS role summary
   and source say Donor. FR-DON-09 defers the actor to DR-01.
2. **No-show timing conflict:** BRD/TDD uses 60 minutes after the listing
   deadline and expires the listing. Source uses a scheduled-time cutoff with
   a 15-minute grace when scheduled time exists, and may reopen the listing.
3. **Reservation cardinality conflict:** BRD/TDD describes one active
   reservation; the migration and source support partial reservations.
4. **Lifecycle hosting mismatch:** the TDD's five-minute CronJob differs from
   the per-process 60-second worker. These models have different overlap,
   operations, and observability implications.
5. **Status and cancellation coupling:** DR-12 and DR-13 cannot be resolved
   independently of partial-reservation policy and no-show behavior. The
   backlog's `BL-CORE-01` correctly groups these prerequisites.
6. **Undocumented penalties:** the code implements no-show restrictions and
   disputes; the BRD/TDD does not establish them. The FRS adds detail, but
   implementation alone does not approve the policy.
7. **AI status ambiguity:** the Recipient endpoint exists but the FRS labels
   the feature proposed and the frontend is not integrated. Donor schemas do
   not amount to a Donor feature.
8. **Security/deployment coupling:** production cookie and CSRF behavior
   cannot be finalized until Azure frontend/API domain and routing choices
   are known.
9. **Backlog coverage gap:** DR-08 has a decision task and general
   transition-test coverage, but no dedicated implementation or deferral task
   for the undocumented penalty policy. Update the backlog only after a human
   selects the policy.
10. **Verification remains incomplete:** backend integration tests and GitHub
    Actions backend/frontend checks now exist, but the source inspection did
    not execute the broad state, concurrency, migration, load, or deployment
    evidence required to verify all requirements.

## Approval boundary

DR-01 through DR-18 are approved in [decisions](../decisions.md). This
historical review does not modify that register or infer implementation
completion. Approval must be combined with implementation, retained tests,
and operational evidence before a dependent requirement or backlog task is
marked verified or done.
