---
title: FoodLoop Implementation Backlog
description: Human-approved FoodLoop decision records and prioritized implementation tasks with dependencies and acceptance criteria
ms.date: 2026-12-14
---

## Document control

> **Status: DRAFT. Decision approvals are recorded; implementation tasks remain open until validated.**

All implementation tasks below are planning items, not evidence that work has
started. The approved sequence is test and CI, Docker, development deployment,
business-rule corrections, Admin statistics, and Recipient AI UI. Do not
start production deployment under the development-only DR-18 approval.

## Existing implementation baseline

The following capabilities were observed in source code. They are not marked
accepted or test-complete unless a task below has retained test evidence:

* Registration, login/logout, profile, password hashing, JWT cookie, and
  role/organization checks
* Listing create/update/cancel, recipient browse, reservations, stock
  calculations, confirmation/completion, and lifecycle processing
* Admin organization governance, user block/unblock, manual sweep, and
  no-show disputes/penalties
* Backend Gemini recipient recommendation endpoint and ranking fallback
* Four Alembic revisions, a SQL Server-only local compose service, and a
  combined FastAPI/React Dockerfile
* SQL Server-backed backend integration tests and GitHub Actions backend and
  frontend CI checks

See [functional requirements](./functional-requirements.md) and
[requirements traceability](./requirements-traceability.md) for source
references and verification gaps.

## Approved decision records

Human approval for DR-01 through DR-18 was recorded on 2026-12-14 and reflected
in [decisions](./decisions.md). These documentation tasks are complete; their
dependent implementation tasks below remain open.

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DEC-01 | P0 | Done | Product Owner agent; Human approver | None | Record owning Donor completion and align FR-DON-09, API, and UI documentation | - |
| BL-DEC-02 | P0 | Done | Product Owner agent; Human approver | None | Record scheduled pickup plus 15-minute no-show rule and listing outcome | - |
| BL-DEC-03 | P0 | Done | Product Owner agent; Architecture agent; Human approver | None | Record partial reservations bounded by total stock | - |
| BL-DEC-04 | P0 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record development-only min 0/max 1 Container Apps setting and existing worker | - |
| BL-DEC-05 | P1 | Done | Product Owner agent; Human approver | None | Record MVP statistics as completed reservation portions | - |
| BL-DEC-06 | P1 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record database readiness endpoint and status codes | - |
| BL-DEC-07 | P0 | Done | Architecture agent; Backend agent; Human approver | None | Record current source routes and methods as canonical | - |
| BL-DEC-08 | P1 | Done | Product Owner agent; Human approver | None | Record no-show count, block, dispute window, and Donor resolution policy | - |
| BL-DEC-09 | P1 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Donor-authored evidence only and prohibit allergen inference | - |
| BL-DEC-10 | P0 | Done | Security agent; Platform/DevOps agent; Human approver | None | Record login throttling as a production gate; exclude Redis from development | - |
| BL-DEC-11 | P0 | Done | Security agent; Architecture agent; Human approver | None | Record one-origin development, Secure cookie, Origin validation, and production CSRF gate | - |
| BL-DEC-12 | P0 | Done | Backend agent; Architecture agent; Human approver | None | Record `CANCELLED` as terminal | - |
| BL-DEC-13 | P0 | Done | Product Owner agent; Backend agent; Human approver | None | Record that active reservations block Donor listing cancellation | - |
| BL-DEC-14 | P0 | Done | Security agent; AI integration agent; Human approver | None | Record AI notice, no prompt logging, and provider-retention release condition | - |
| BL-DEC-15 | P2 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Donor AI language scope as deferred with Donor drafting | - |
| BL-DEC-16 | P1 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Recipient AI MVP scope and DR-14 release condition | - |
| BL-DEC-17 | P2 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Donor AI drafting as deferred | - |
| BL-DEC-18 | P0 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record development-only Azure for Students, Container Apps, Azure SQL free offer, and GHCR topology in ADR-001 | - |

## M1: Tests and CI

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-TEST-01 | P0 | Done | QA agent; Backend agent | Approved documentation baseline | Added SQL Server-backed health, registration, login, and unauthorized-access tests; documented invocation; latest suite including Docker SPA tests: 8 passed against SQL Server | `cc8058c`; PR #1; merged as `696120c` |
| BL-TEST-02 | P0 | Done | QA agent; Backend agent | BL-TEST-01 | Add separate-session concurrency and state-transition tests for approved reservation, no-show, cancellation, suspension, dispute, and terminal-state behavior | PR #5 final review: full SQL Server backend suite, 44 passed locally and in Actions run `49899868939`, attempt 2, on `e0860f3`; includes test-host safety and lifecycle integrity regressions. Both backend and frontend jobs passed. |
| BL-TEST-03 | P1 | Not started | QA agent; Frontend agent | Approved documentation baseline | Approve frontend test approach and cover role navigation, filters, pagination, reservation states, and user-visible errors | - |
| BL-DB-01 | P1 | Not started | QA agent; Backend agent | BL-TEST-01 | Verify migration upgrade from an empty database and a supported existing revision; record recovery expectations | - |
| BL-CI-01 | P0 | Done | Platform/DevOps agent; QA agent; Backend agent; Frontend agent | BL-TEST-01 | Added GitHub Actions backend-test and frontend lint/build jobs with no deployment; user confirmed GitHub Actions passed after ODBC Driver 18 installation | `ea846c9`; PR #1; merged as `696120c` |
| BL-API-01 | P0 | Not started | Architecture agent; Backend agent; QA agent | BL-TEST-01, BL-CI-01 | Capture OpenAPI for the approved current routes; test authorization, methods, schemas, status codes, and existing FastAPI error behavior | - |

## M2: Combined Docker image

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DOCKER-01 | P1 | Done | Backend agent; Frontend agent; Platform/DevOps agent | BL-TEST-01, BL-CI-01 | Built and ran the combined image with SQL Server; all four migrations applied; `/health/live`, SPA refresh, and authenticated `/users/me` returned 200; registration returned 201, login 200, unknown API 404; 8 backend tests passed; image excludes environment files and runtime secrets | `5864a08`; PR #2; merged as `11abc99` |

## M3: Development deployment

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-OPS-01 | P1 | Done | Backend agent; Platform/DevOps agent; QA agent | BL-TEST-01, BL-CI-01 | Added `GET /health/ready`; returns 200 after `SELECT 1` succeeds and 503 on SQLAlchemy database errors; SQL Server-backed health tests: 3 passed | `a08a721` |
| BL-SEC-02 | P0 | Done | Security agent; Backend agent; Frontend agent; QA agent | BL-TEST-01, BL-CI-01 | `APP_ORIGIN` is required configuration for CORS and exact Origin validation; state-changing requests reject missing/untrusted origins; auth cookie defaults to `Secure`; local Vite origin remains configurable; 11 health/auth tests passed | `555535e` |
| BL-SEC-03 | P0 | Done | Security agent; Platform/DevOps agent | None | Admin seeding requires runtime `ADMIN_PASSWORD`, rejects missing/short values, synchronizes existing credentials, and never prints the password; 16 backend tests passed on SQL Server; Docker migrations and seeding passed, and the stored Admin hash verified against the runtime secret; frontend lint passed with 7 existing warnings and production build passed; image contains the seeder but no password | This commit |
| BL-INFRA-01 | P0 | Not started | Platform/DevOps agent; Security agent; Architecture agent | BL-DOCKER-01, BL-DEC-18 | Define only the approved dev Container Apps and Azure SQL free-offer resources using the existing Bicep direction where suitable; use GHCR; exclude AKS, Redis, ACR, and Static Web Apps; validate Azure for Students eligibility and limits | - |
| BL-DEV-DEPLOY-01 | P0 | Not started | Platform/DevOps agent; Backend agent; QA agent | BL-INFRA-01, BL-DOCKER-01, BL-OPS-01, BL-SEC-02, BL-SEC-03, BL-CI-01 | Publish image to GHCR and deploy to Container Apps with min replicas 0/max 1; run migration before traffic; verify one-origin HTTPS health; document scale-to-zero worker behavior | - |
| BL-OBS-01 | P1 | Not started | Platform/DevOps agent; Security agent | BL-DEV-DEPLOY-01 | Verify available Container Apps and Azure SQL diagnostics within the approved dev scope; redact secrets and prompts; do not add unapproved services or exceed the credit | - |

## M4: Approved business-rule corrections

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-CORE-01 | P0 | In progress | Backend agent; QA agent | BL-TEST-02, BL-DEV-DEPLOY-01 | Preserve `CANCELLED` as terminal; reject Donor listing cancellation when any active reservation exists; test all stock-changing paths | Implementation/tests in this PR; dev deployment validation remains open |
| BL-CORE-02 | P0 | In progress | Backend agent; Platform/DevOps agent; QA agent | BL-TEST-02, BL-DEV-DEPLOY-01 | Apply the approved scheduled-pickup plus 15-minute no-show rule; test portion release and listing outcome; preserve immediate API deadline checks | Implementation/tests in this PR; dev deployment validation remains open |
| BL-CORE-03 | P1 | Not started | Backend agent; Frontend agent; QA agent | BL-TEST-01, BL-DEV-DEPLOY-01 | Verify the owning Donor completes a reservation and unauthorized roles are rejected; keep API, UI, and requirements aligned | - |
| BL-CORE-04 | P1 | Not started | Backend agent; QA agent | BL-TEST-02, BL-DEV-DEPLOY-01 | Persist the moderation reason already submitted by the Admin UI and expose it only through authorized Admin reads; test persistence and access control | - |

## M5: Admin statistics

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-ADMIN-01 | P1 | Not started | Product Owner agent; Backend agent; Frontend agent; QA agent | BL-TEST-01, BL-CORE-01, BL-CORE-02 | Add an Admin-only statistic equal to the sum of `reserved_portions` for `COMPLETED` reservations; test authorization, accepted disputes, and aggregation | - |

## M6: Recipient AI interface

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-AI-01 | P1 | Not started | AI integration agent; Frontend agent; Security agent; QA agent | BL-TEST-01, BL-DEC-09, BL-DEC-14, BL-DEC-16, BL-ADMIN-01 | Add Recipient UI using the existing endpoint and normal reservation flow; show notice before processing; verify provider retention conditions; do not log prompts; test language, eligibility, no-result, and outage behavior | - |

## Production gates and deferred scope

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-SEC-01 | P0 | Not started; production gate | Security agent; Backend agent; Platform/DevOps agent; QA agent | BL-TEST-01 | Before production, enforce at most five failed attempts per account/IP in 15 minutes across replicas; return tested 429/`Retry-After`; choose and verify a production shared-counter technology | - |
| BL-AI-02 | P2 | Deferred | AI integration agent; Frontend agent; Security agent; QA agent | Reopen DR-15 and DR-17 through human approval | Do not implement Donor AI drafting in the current MVP; if reopened, require editable drafts and explicit Donor submission | - |
| BL-FE-01 | P2 | Not started | Frontend agent; Backend agent; QA agent | BL-TEST-03, BL-API-01 | Align category matching and pagination; schedule after the approved MVP sequence | - |
| BL-PERF-01 | P1 | Not started; future release evidence | QA agent; Platform/DevOps agent | BL-CI-01, BL-DEV-DEPLOY-01 | Measure the existing 100-virtual-user and P95 target in an approved environment; retain conditions and results without claiming a production SLO | - |

## BL-TEST-02 / BL-CORE-01 / BL-CORE-02 evidence

* Follow-up implementation commit: `e4a44587470aae08fe0e7e1ab66a855fc26a6495`.
* Follow-up documentation commit: `83e1069a8ff4c41d1d04b6ec00a0d77fc7c24e57`.
* SQL Server tests create a unique `FoodLoopTest_<random>` database per run
  and drop only that generated database; external `TEST_DATABASE_URL` values
  must first name the dedicated test database namespace.
* Final review on 2026-12-16 requires explicit
  `TEST_DATABASE_APPROVED_HOST=host:port` approval of a disposable test-only
  instance for setup and cleanup, rejects connection overrides, and never
  reuses or drops a pre-existing generated database.
* Final-review SQL Server: dedicated disposable Docker container
  `foodloop-pr5-review-fa011e1`, loopback port 32768, SQL Server 2022
  (`16.0.4335.5`), ODBC Driver 18; not the development Compose instance.
* Focused command: `cd backend && .venv/bin/python -m pytest -q tests/test_reservation_lifecycle.py`
  with test-only host/port, matching host approval, and temporary credentials
  supplied in the environment. Result: 28 passed.
* Full backend command: `cd backend && .venv/bin/python -m pytest -q tests`
  with the same environment. Final-review result: 44 passed.
* A query of `sys.databases` after fixture cleanup found zero
  `FoodLoopTest_*` databases.
* Completion remains stock-derived: all portions must be completed and no
  active reservation may remain. No-show processing raises an integrity
  error before mutations if a `COMPLETED` or `CANCELLED` listing has an active
  reservation; no automatic repair or new no-show policy is assumed.
* GitHub Actions PR run `49899868939`, attempt 2, passed on correction commit
  `e0860f3dcef76a1aac53b57b51af4c5e268ee6aa`: backend 44 passed; frontend
  lint/build passed with seven existing lint warnings. The initial attempt
  concluded `action_required` without jobs; a rerun produced the retained
  passing evidence. Final-head checks must also pass before merge.
* Remaining evidence gap: Azure Container Apps deployment and scale-to-zero
  lifecycle behavior are not claimed because BL-DEV-DEPLOY-01 remains open.

## Backlog rules

* No implementation task is `Done` because source code exists; acceptance
  tests and evidence are required.
* Decision approval removes the approval blocker but does not complete
  dependent implementation work.
* Production-only security tasks remain mandatory before a production
  deployment, even though DR-18 approves development only.
* Deferred work stays out of the active milestone sequence. Reopen it only
  through human approval and updated requirements.
* Any priority or dependency change must remain consistent with
  [milestones](./milestones.md) and
  [development plan](./development-plan.md).
