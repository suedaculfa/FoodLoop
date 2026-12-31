---
title: FoodLoop Requirements Traceability
description: Mapping from FoodLoop requirements to source evidence, existing tests, and remaining verification
ms.date: 2026-12-31
---

## Document control

> **Status: DRAFT. The current automated suite verifies only a subset of approved requirements.**

This matrix maps requirements to current code and verification work.
The repository now has SQL Server-backed backend integration tests and
GitHub Actions backend/frontend CI checks. Every `T-*` identifier below is a
planned or existing test reference only when linked to a retained test; an
identifier by itself is not completed evidence. Remaining state,
concurrency, migration, frontend, load, and release-gate coverage is tracked
in the backlog and must not be inferred from source or CI configuration. See the
[functional requirements](./functional-requirements.md), [non-functional
requirements](./non-functional-requirements.md), and
[backlog](./backlog.md).

## Current test and CI baseline

| Existing test file | Verified scope | Important uncovered scope |
|---|---|---|
| [test_auth_api.py](../backend/tests/test_auth_api.py) | Recipient registration; successful login and current-user read; incorrect password; missing/untrusted Origin; missing/invalid authentication | Full role/organization authorization matrix, inactive accounts, registration boundary cases, password-hash persistence |
| [test_health_api.py](../backend/tests/test_health_api.py) | Liveness, untrusted Origin rejection, readiness with reachable/unavailable database | Deployed Azure SQL and Container Apps health behavior |
| [test_frontend_serving.py](../backend/tests/test_frontend_serving.py) | React static assets, SPA refresh, and unknown API 404 behavior | Browser interactions, navigation, forms, and API error UX |
| [test_admin_seed.py](../backend/tests/test_admin_seed.py) | Required/minimum-length Admin secret, hashing, rotation, and no secret in seeder output | Deployment secret injection and full image/log inspection |
| [test_reservation_lifecycle.py](../backend/tests/test_reservation_lifecycle.py) | Separate-session partial-allocation concurrency; cancellation, terminal-state, no-show, completion, dispute, suspension, and test-database safety behavior | Full role/organization matrix, rolling no-show policy boundaries, deployed scale-to-zero behavior |
| [ui-tests](../frontend/ui-tests) | Mocked API tests for role navigation, Recipient filtering and pagination, reservation states, penalty status, and visible errors; cookie-client credential setting | Real API/browser integration, Donor pagination, and Admin user selection |
| [ci.yml](../.github/workflows/ci.yml) | SQL Server backend tests; frontend lint, tests, and production build | Docker build/publish, migration upgrade/recovery, and Azure deployment |

PR #5's final head `62cefa5` recorded a full SQL Server backend run of
`44 passed` locally and in Actions run `49900581665`; the backend and
frontend jobs passed. The suite includes isolated reservation lifecycle tests
and test-host safety regressions. PR #6 contains documentation/workflow
changes, not implementation or test evidence. The C7 source guard has no
direct regression test; AS-09 also remains partial for reservation-edit and
dispute-resolution behavior on `CANCELLED` listings.

BL-TEST-03 local frontend validation on 2026-12-29: `npm test` passed 3 Node
tests and 7 Vitest tests, with UI test type-checking; `npm run build` passed;
`npm run lint` passed with 7 pre-existing warnings. Hosted Actions run
[52546909291](https://github.com/suedaculfa/FoodLoop/actions/runs/52546909291)
passed the same frontend checks and 44 backend SQL Server tests. The UI tests
mock API responses and run in jsdom; they are not real API/browser integration
tests and do not establish backend authorization or browser acceptance. The
DR-38 database boundary remains unverified under BL-TEST-04. Mentor
notification for BL-TEST-03 is still pending.

BL-FR-08 and BL-FR-06 Recipient validation on 2026-12-29, from `frontend`:
`npm test` passed 3 Node tests and 18 Vitest tests; `npm run build` passed;
`npm run lint` passed with 7 pre-existing warnings. The Recipient UI tests
mock API responses and do not establish real API or browser acceptance.

BL-FE-03, BL-FR-04, BL-FR-06, and Recipient reservations under BL-FR-08 on
2026-12-29, from `frontend`: `npm test` passed 3 Node tests and 32 Vitest
tests, `npm run build` passed, and `npm run lint` passed with the same 7
warnings as the pre-change baseline. These UI tests mock API responses and
do not establish full real API, browser, or backend business-rule acceptance.
The user reported manual checks of reservation, partial reservation, status
filtering, date retention, cancellation, and the mobile modal; the test
environment was not independently verified.

PR #12 review fixes for FR-REC-01, FR-REC-04, FR-REC-05, FR-REC-11 and
FR-REC-13 (BL-FR-08 and BL-FR-06) on 2026-12-30, from `frontend`:
`npm test` passed 3 Node tests and 22 Vitest tests; `npm run lint` passed
with 7 existing warnings; `npm run build` passed. Mocked UI tests cover
reservation titles across filters, debounced location requests, and
restriction refresh after a failed check. Real API and browser acceptance
remain outstanding.

PR #12 follow-up for FR-REC-01, FR-REC-05, FR-REC-11 and FR-REC-13
(BL-FR-08 and BL-FR-06) on 2026-12-30, from `frontend`: `npm test` passed
3 Node tests and 27 Vitest tests; `npm run lint` passed with 8 warnings;
`npm run build` passed. Mocked UI tests cover reservation detail cache reuse
and invalidation, overlapping listing reads, reservation retry, and rejected
reservation eligibility checks. Real API and browser acceptance remain
outstanding.

PR #13 integration preparation, with current main merged into the PR branch:
`npm test` passed 3 Node tests and 46 Vitest tests across 3 files;
`npm run lint` passed with 9 warnings; `npm run build` passed. The combined
mocked Recipient suite retains reservation-detail caching and invalidation,
in-flight request reuse, eligibility revalidation, retry, overlapping reads,
and visible-detail retention across a late reservation-guard response alongside
status filtering, pagination, reservation modal validation, date/DST handling,
errors, accessibility, and category-band presentation.
Lint reports 3 warnings in `RecipientDashboard.tsx`; the other 6 are in
existing Donor, Admin, AuthContext, and Disputes files. This is local
merge-preparation evidence, not a hosted CI result. Real API/browser acceptance,
backend business-rule acceptance, mentor acceptance, DR-38 boundary coverage,
and performance measurement remain pending.

## Functional requirement traceability

DR-25 approves the current-behavior portions of MVP FR IDs within each row's
stated scope; specific behavior changes are linked below and do not widen that
approval. DR-34 is an owner decision recording the code-derived Donor
permission matrix; the mentor will be informed and may override it. The
affected FR-to-DR links are:

| Decision | Linked requirements |
|---|---|
| DR-21 | FR-DON-01, FR-DON-12, FR-REC-04, FR-AI-REC-01 to FR-AI-REC-04 |
| DR-22, DR-23 | FR-DON-11, FR-REC-14, FR-SYS-07, FR-ADMIN-13, FR-ADMIN-14, FR-SYS-10 |
| DR-19, DR-20 | FR-SYS-05 |
| DR-24 | FR-REC-03 |
| DR-26 | FR-DON-02, FR-REC-03, FR-REC-10 |
| DR-27 | FR-REC-15 |
| DR-28 | FR-REC-02, FR-REC-09, FR-REC-12 |
| DR-41 (amends DR-28) | FR-REC-02, FR-REC-09, FR-REC-12 |
| DR-29 | FR-REC-13 |
| DR-30 | FR-DON-08, FR-REC-14, FR-SYS-03 |
| DR-31 | FR-DON-06, FR-REC-01, FR-REC-11 |
| DR-32 | FR-ADMIN-08, FR-ADMIN-10 |
| DR-33 | FR-ADMIN-08 |
| DR-34 (owner decision) | FR-AUTH-02, FR-AUTH-05, FR-AUTH-07, FR-AUTH-11, FR-AUTH-12, FR-DON-01 to FR-DON-15 |
| DR-35 | FR-AUTH-09, FR-ADMIN-08 |
| DR-36 | FR-AI-REC-01 to FR-AI-REC-10 |
| DR-37 | FR-SYS-03, FR-SYS-07 |
| DR-38 | FR-REC-14 |
| DR-39 | FR-DON-10, FR-DON-11, FR-REC-14, FR-ADMIN-13, FR-SYS-07 |
| DR-40 | FR-ADMIN-02 |

Specific rows below supplement grouped rows where decisions add narrower
dispute behavior. Existing general dispute tests do not verify AS-13 or AS-14.

| Requirement IDs | Primary code evidence | Existing verification and remaining work | Current evidence |
|---|---|---|---|
| FR-AUTH-01 to FR-AUTH-05 | `../backend/app/modules/auth/router.py`; `../backend/app/modules/auth/schemas.py`; `../backend/app/modules/organizations/models.py` | T-AUTH-01 registration validation and atomic record creation | SQL Server-backed registration test exists |
| FR-AUTH-06 to FR-AUTH-12 | `../backend/app/modules/auth/router.py`; `../backend/app/modules/auth/dependencies.py`; `../backend/app/core/security.py` | T-AUTH-02 login/cookie; T-AUTH-03 roles, active user, and organization approval | Login, cookie, incorrect-password, and unauthenticated-access tests exist; role and approval matrices remain absent |
| FR-AUTH-13 to FR-AUTH-18 | `../frontend/src/App.tsx`; `../frontend/src/context/AuthContext.tsx`; `../backend/app/modules/auth/schemas.py`; `../backend/app/modules/auth/router.py` | T-AUTH-04 role routing; T-AUTH-05 registration defaults and validation | Vitest role-navigation tests cover Donor, Recipient, and Admin dashboards, navigation anchors, and unauthenticated redirect with a mocked API; registration defaults and validation tests remain absent |
| FR-DON-01 to FR-DON-05 | `../backend/app/modules/listings/router.py`; `../backend/app/modules/listings/schemas.py` | T-DON-01 create/update/cancel ownership and state; T-DON-02 committed-stock edit boundaries | Active-reservation cancellation rejection and terminal-state status codes are verified against SQL Server |
| FR-DON-06 to FR-DON-07 | `../backend/app/modules/listings/router.py`; `../backend/app/modules/listings/schemas.py` | T-DON-03 listing ownership, filters, and pagination | None found |
| FR-DON-08 to FR-DON-11 | `../backend/app/modules/reservations/router.py`; `../frontend/src/pages/DonorDashboard.tsx`; `../frontend/src/components/Disputes.tsx` | T-DON-04 owning-Donor confirmation/completion; T-DON-05 approved dispute lifecycle; BL-CORE-03 | None found |
| FR-DON-11 | Existing dispute resolution; DR-22 and DR-23 insufficient-stock behavior | AS-13 and AS-14: conflict, unchanged state, stock safety, and owning Donor acceptance after escalation | General dispute transitions are partially tested; the specified insufficient-stock and post-escalation behavior is unverified |
| FR-DON-12 to FR-DON-15 | `../backend/app/modules/listings/schemas.py` | T-DON-06 input bounds, timezone, and future-deadline validation | None found |
| FR-REC-01, FR-REC-03 to FR-REC-08, FR-REC-10 | `../backend/app/modules/listings/router.py`; `../frontend/src/pages/RecipientDashboard.tsx`; `../backend/app/modules/reservations/router.py` | T-REC-01 browse/detail/filter consistency; T-REC-02 stock enrichment; allocation, cancellation, and eligibility; BL-CORE-01 | `test_concurrent_partial_reservations_never_exceed_stock` asserts separate-session 409 conflict and committed stock total; cancellation and terminal-state tests pass |
| FR-REC-02, FR-REC-09, FR-REC-12 | `../backend/app/modules/reservations/router.py`; `../backend/app/modules/reservations/models.py`; `../frontend/src/pages/RecipientDashboard.tsx` | BL-FR-05, DR-41: one active reservation per Recipient organization/listing, repeat-attempt editing, 3 reservation creations per Europe/Istanbul calendar day, original creation timestamp independent of final status, and stock-only portion bound | Full backend SQL Server suite: 49 passed, including `test_recipient_can_have_only_one_active_reservation_per_listing`, `test_daily_reservation_limit_uses_istanbul_midnight_and_all_statuses`, `test_daily_reservation_limit_serializes_concurrent_cross_listing_requests`, `test_daily_limit_stays_serialized_when_overdue_cleanup_runs`, and `test_reservation_waiting_across_istanbul_midnight_uses_creation_time`. Frontend `npm test`: 3 Node and 47 Vitest tests passed, including the mocked repeat-attempt editor regression. |
| FR-REC-11 to FR-REC-15 | `../backend/app/modules/reservations/router.py`; `../backend/app/modules/reservations/penalties.py`; `../frontend/src/components/Disputes.tsx` | T-REC-04 reservation filtering/edit/cancel; T-REC-05 approved block and dispute boundaries; BL-TEST-02 | Cancellation, no-show, dispute, and suspension tests pass against SQL Server |
| FR-REC-14 | Existing dispute transitions; DR-22 and DR-23 insufficient-stock behavior | AS-13 and AS-14: pending review status and DR-23 non-countable rejection exception | General dispute transitions are partially tested; review visibility and the exception are unverified |
| FR-ADMIN-01 to FR-ADMIN-10 | `../backend/app/modules/admin/router.py`; `../backend/app/modules/admin/schemas.py`; `../frontend/src/pages/AdminDashboard.tsx` | T-ADMIN-01 review/suspension/user-status transitions | `test_suspension_cancels_reservations_and_preserves_cancelled_listings` passes against SQL Server |
| FR-ADMIN-11 | No implementation found | T-ADMIN-02 sum of completed reservation portions and Admin authorization; BL-ADMIN-01 | None found |
| FR-ADMIN-12 | `../backend/app/main.py`; `../backend/app/core/scheduler.py`; `../frontend/src/pages/AdminDashboard.tsx` | T-ADMIN-03 manual sweep authentication, outcomes, and counts | None found |
| FR-ADMIN-13 | No escalation or Admin-resolution implementation found | DR-22, amended by DR-23; AS-13 and AS-14: 48-hour escalation, pending status, penalty exclusion, and authorized resolution | Implementation: Missing; no tests for the specified behavior |
| FR-ADMIN-14 | No DR-23 resolution implementation found | DR-22 and DR-23; AS-13 as amended by AS-14: Admin outcomes, owning Donor acceptance, authorization, and first-resolution conflict | Implementation: Missing; no tests for the specified behavior |
| FR-SYS-01 to FR-SYS-02 | `../backend/app/core/scheduler.py`; `../backend/app/modules/listings/router.py`; `../backend/app/modules/reservations/router.py` | T-SYS-01 deadline boundary and API enforcement; verify worker behavior with min 0/max 1 under BL-DEV-DEPLOY-01 | None found |
| FR-SYS-03 to FR-SYS-04 | `../backend/app/modules/listings/router.py`; `../backend/app/modules/reservations/router.py`; `../backend/app/modules/reservations/models.py` | T-SYS-02 scheduled pickup plus 15-minute no-show boundary; T-SYS-03 status matrix with terminal `CANCELLED`; BL-CORE-01 and BL-CORE-02 | SQL Server tests cover 14m59s, 15m, 15m01s, deadline expiry, missing-schedule fallback, valid stock-derived completion, and explicit integrity errors before any no-show mutation for terminal listings with active reservations (`test_no_show_rejects_active_reservations_on_terminal_listings`, `test_completed_listing_requires_all_stock_completed`) |
| FR-SYS-05 to FR-SYS-07 | `../backend/app/core/scheduler.py`; `../backend/app/modules/reservations/penalties.py`; `../backend/app/modules/reservations/router.py` | T-SYS-04 one-replica dev worker and scale-to-zero behavior; T-SYS-05 concurrent partial reservations; T-SYS-06 approved penalty/dispute effects; BL-TEST-02 | Separate-session concurrency, no-show/dispute, penalty, and suspension tests pass; deployment scale-to-zero remains unverified |
| FR-SYS-07 | Existing penalty logic; DR-22 and DR-23 insufficient-stock behavior | AS-13 and AS-14: pending exclusion after escalation and the non-countable rejection exception | General penalty and dispute tests exist; these escalation and exception outcomes are unverified |
| FR-SYS-08 to FR-SYS-09 | `../backend/app/main.py`; `../backend/tests/test_health_api.py` | T-SYS-07 liveness and database readiness: 200 reachable, 503 unavailable; BL-OPS-01 | Liveness and readiness implemented; reachable and unavailable database behavior covered by SQL Server-backed tests |
| FR-SYS-10 | No DR-23 non-countable rejection exception found | DR-22 and DR-23; AS-13 context and AS-14: exclude the exceptional rejection while retaining ordinary rejected no-shows as countable | Implementation: Missing; no tests for the specified behavior |

For FR-REC-01 and BL-FR-08, the Recipient listings API uses offset pagination.
If listings change between page requests, results can be missed or repeated.
This known limitation is accepted for the current task. Recipient continuation
has mocked UI test coverage; real API and browser acceptance remain open.

FR-REC-11 reservation continuation also uses offset pagination and has the
same changing-data limitation. Mocked tests cover status filtering, successive
pages, retry, and stale responses; real API and browser acceptance remain open.

Backend follow-up BL-FR-02 must enforce the DR-24 cancellation cutoff,
including the listing-deadline fallback and boundary tests. Backend follow-up
BL-FR-03 must implement the DR-26 deadline guard, affected-Recipient
notification, and penalty-free cancellation. Until those backend capabilities
are available and verified, this frontend task does not hide cancellation or
display a donor-time-change banner. BL-FR-05's repeat-attempt routing and reservation limits are governed by
DR-41, which amends DR-28; backend and frontend evidence is recorded in its
requirement row above. BL-FR-05 validation: backend `python -m pytest -q
tests` (49 passed) against the isolated SQL Server test container; frontend
`npm test` (3 Node, 47 Vitest passed); `npm run build` passed; `npm run lint`
passed with 9 existing warnings.
The Recipient UI's listing check still examines only the first 50 unfiltered
reservations. An active reservation beyond that page may leave its listing
visible without an edit shortcut, but the backend rejects a duplicate
reservation under DR-41.

For FR-REC-05 and FR-REC-11, PR #12 head `011dcf7` may issue one
listing-detail request per distinct reservation listing during a cold initial
load. The source-derived theoretical upper bound is 53 dashboard API requests
for a single production-mode mount, excluding the session/profile request.
Development React StrictMode may trigger additional mount effects and requests.
This estimate predates the later reservation-detail caching and invalidation
work; it is not an estimate for the integrated code. Current request counts,
latency, and database impact remain unmeasured. BL-PERF-03 tracks measurement
in an approved disposable environment. Human performance acceptance remains
pending.

The Recipient UI sends category and location parameters on each page. The API
uses case-insensitive substring matching, rather than the previous UI's
normalized exact match on the final legacy category segment. Existing values
such as `and` versus `&` can therefore produce different results.
The fixed category list and legacy alignment remain in BL-FE-01.

For FR-REC-04, location substring search uses the database collation.
With the local `Turkish_CI_AS` collation, `Kadıköy` matched 0 records and
`Kadikoy` matched 5. BL-API-02 tracks the unresolved choice between an
accent-insensitive collation, a normalized search column, and retaining the
current behavior. Mentor discussion is planned for 2026-12-31; no option is
approved. Turkish dotted and dotless `i` need separate verification.

For FR-REC-13, `GET /api/v1/reservations/me/penalty` has an empty success
response schema in OpenAPI. The route returns `blocked_until`, but the
generated contract does not describe that field. Contract coverage remains
open under BL-API-01; no backend change is included in BL-TEST-03.

## AI requirement traceability

| Requirement IDs | Primary code evidence | Existing verification and remaining work | Current evidence |
|---|---|---|---|
| FR-AI-REC-01 to FR-AI-REC-04 | AI router and recommendation, matching, and ranking services | T-AI-REC-01/02/03; BL-AI-01 | Backend partial implementation; no matching automated test or Recipient UI |
| FR-AI-REC-05 to FR-AI-REC-08 | No matching user-facing feature found | T-AI-REC-04; BL-AI-01 | No implementation or tests |
| FR-AI-REC-09 to FR-AI-REC-10 | Ranking and Gemini services | T-AI-REC-05; BL-AI-01 | Notice and provider-retention evidence absent; AI publication remains blocked |
| FR-AI-DON-01 to FR-AI-DON-09 | AI schemas exist; no Donor draft endpoint or service found | Deferred under DR-15 and DR-17 | Deferred; no feature implementation test |

## Non-functional requirement traceability

NFR-SEC-05 and NFR-DEP-01 link to DR-19 and DR-20 for Azure SQL
authentication and the pre-traffic migration/seed Job. NFR-PRIV-01 links to
DR-36 for the AI default-off, data-minimization, response, and fallback
requirements; its release and verification gates remain open.

| Requirement IDs | Primary code or resource | Existing verification and remaining work | Current evidence |
|---|---|---|---|
| NFR-SEC-01 to NFR-SEC-02 | `../backend/app/modules/auth/dependencies.py`; `../backend/app/core/security.py` | T-NFR-SEC-01 auth matrix; T-NFR-SEC-02 password persistence and verification | Source present; tests absent |
| NFR-SEC-03 to NFR-SEC-05 | `../backend/app/modules/auth/router.py`; `../backend/app/main.py`; `../backend/app/core/config.py`; `../docker-compose.yml`; `../backend/seed_admin.py` | T-NFR-SEC-03 production rate-limit behavior; T-NFR-SEC-04 dev Origin/Secure-cookie and production CSRF checks; T-NFR-SEC-05 external Admin secret and origin review; BL-SEC-01 to BL-SEC-03 | Required protections/configuration not fully present; production gates remain mandatory |
| NFR-PRIV-01 | `../backend/app/modules/ai/router.py`; `../backend/app/modules/ai/services/recommendation_service.py`; deployment log configuration | T-NFR-PRIV-01 notice visibility, provider-retention verification, and prompt-log inspection; BL-AI-01 | No notice or provider verification evidence; AI publication remains blocked |
| NFR-PERF-01 | API and database deployment under test | T-NFR-PERF-01 load test: 100 concurrent virtual users, P95 at or below 2 seconds | No load-test code or result found |
| NFR-AVL-01 | Azure deployment and monitoring | T-NFR-AVL-01 full-month availability evidence | No deployment or measurement found |
| NFR-DATA-01 | `../backend/app/modules/listings/router.py`; `../backend/app/modules/reservations/router.py`; `../backend/alembic/versions/` | T-NFR-DATA-01 partial-allocation, terminal-state, active-reservation cancellation, no-show, and dispute tests; BL-TEST-02 and BL-CORE-01 | PR #5 final head `62cefa5`: full SQL Server backend suite, 44 passed locally and in Actions run `49900581665`. Includes explicit test-only host approval, connection-override rejection, isolated database names, and terminal-state integrity regressions in `backend/tests/test_reservation_lifecycle.py`. Zero generated test databases remained after local cleanup. Backend and frontend jobs passed; Azure deployment remains unverified. |
| NFR-TIME-01 | `../backend/app/core/database.py`; listing/reservation schemas; frontend date utilities | T-NFR-TIME-01 UTC serialization and boundary tests | Source checks present; tests absent |
| NFR-OBS-01 to NFR-OBS-02 | `../backend/app/main.py`; Azure Container Apps and Azure SQL development diagnostics | T-NFR-OBS-01 secret/prompt redaction and health tests; T-NFR-OBS-02 lifecycle and readiness checks; BL-OPS-01 and BL-OBS-01 | Liveness and readiness are implemented and tested; prompt-log verification and Azure diagnostics remain outstanding |
| NFR-REC-01 | Azure SQL free offer under Azure for Students | T-NFR-REC-01 verify offer eligibility/limits for dev; production restore exercise with approved RPO/RTO; BL-DEV-DEPLOY-01 | No resource or recovery evidence found |
| NFR-API-01 | Current routers and FastAPI schema | T-NFR-API-01 current OpenAPI route/error contract tests; BL-API-01 | No contract tests found |
| NFR-DEP-01 | Combined Docker image, GHCR, Azure Container Apps, Azure SQL | T-NFR-DEP-01 migration failure gate and post-deploy health validation; BL-DOCKER-01 and BL-DEV-DEPLOY-01 | A combined Dockerfile and Docker smoke-test evidence exist; GHCR publication and Azure deployment are absent |
| NFR-TEST-01 | Test suites and evidence storage | T-NFR-TEST-01 audit that every approved requirement has retained verification | Backend integration tests and frontend CI checks exist; requirement-wide verification evidence remains incomplete |

## Test evidence rules

* Existing test references name actual files/functions; they verify only the
  stated behavior and do not imply broader requirement coverage.
* Planned `T-*` IDs must be linked to actual test files and execution results
  before a requirement can be marked verified.
* Tests for approved behavior must encode the decision-register outcome.
  Future changes to an approved decision require human review before test
  expectations are changed.
* The expected concurrency test uses separate database sessions and asserts
  that successful allocations never exceed the listing's available portions.
* CI results are available as GitHub Actions job logs; the workflow does not
  upload test or build artifacts (BL-CI-02). Docker, migration-upgrade,
  image-publication, and deployment validation gates remain backlog work.
