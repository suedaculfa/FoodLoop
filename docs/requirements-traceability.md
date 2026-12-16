---
title: FoodLoop Requirements Traceability
description: Mapping from FoodLoop requirements to source evidence, existing tests, and remaining verification
ms.date: 2026-12-16
---

## Document control

> **Status: DRAFT. The current automated suite verifies only a subset of approved requirements.**

This matrix maps requirements to source evidence, existing tests, and
remaining verification work. `backend/tests/` contains 16 SQL Server-backed
test cases, including parameterized cases. GitHub Actions runs this suite,
frontend lint, and frontend build on pushes and pull requests; the workflow
does not deploy. Planned `T-*` references remain verification goals, not
existing test names. See the [functional requirements](./functional-requirements.md),
[non-functional requirements](./non-functional-requirements.md), and
[backlog](./backlog.md).

## Current test and CI baseline

| Existing test file | Verified scope | Important uncovered scope |
|---|---|---|
| [test_auth_api.py](../backend/tests/test_auth_api.py) | Recipient registration; successful login and current-user read; incorrect password; missing/untrusted Origin; missing/invalid authentication | Full role/organization authorization matrix, inactive accounts, registration boundary cases, password-hash persistence |
| [test_health_api.py](../backend/tests/test_health_api.py) | Liveness, untrusted Origin rejection, readiness with reachable/unavailable database | Deployed Azure SQL and Container Apps health behavior |
| [test_frontend_serving.py](../backend/tests/test_frontend_serving.py) | React static assets, SPA refresh, and unknown API 404 behavior | Browser interactions, navigation, forms, and API error UX |
| [test_admin_seed.py](../backend/tests/test_admin_seed.py) | Required/minimum-length Admin secret, hashing, rotation, and no secret in seeder output | Deployment secret injection and full image/log inspection |
| [ci.yml](../.github/workflows/ci.yml) | SQL Server backend tests; frontend lint and production build | Docker build/publish, migration upgrade/recovery, and Azure deployment |

The latest recorded local backend run was `16 passed`. Frontend lint and
production build passed; lint emitted seven existing warnings. CI runs these
checks but does not publish an image or deploy.

## Functional requirement traceability

| Requirement IDs | Primary code evidence | Existing verification and remaining work | Current evidence |
|---|---|---|---|
| FR-AUTH-01 to FR-AUTH-05 | `../backend/app/modules/auth/router.py`; auth schemas; organization models | `test_auth_api.py::test_registration_creates_recipient`; BL-TEST-02 for validation and atomicity cases | Registration success and `PENDING` status tested; boundary and rollback behavior remain unverified |
| FR-AUTH-06 to FR-AUTH-12 | Auth router/dependencies and `../backend/app/core/security.py` | `test_auth_api.py::test_login_sets_cookie_and_allows_current_user_read`; `test_auth_api.py::test_login_rejects_incorrect_password`; `test_auth_api.py::test_current_user_rejects_unauthenticated_access`; BL-TEST-02 and BL-API-01 | Login/cookie, incorrect credentials, and unauthenticated/invalid-token rejection tested; full role, active-user, and organization-approval matrix remains open |
| FR-AUTH-13 to FR-AUTH-18 | `../frontend/src/App.tsx`; auth context; auth schemas and routes | T-AUTH-04/05 remain planned; BL-TEST-03 | No frontend interaction or remaining registration-default tests |
| FR-DON-01 to FR-DON-05 | `../backend/app/modules/listings/router.py`; listing schemas | T-DON-01/02; BL-TEST-02 | No matching automated business-rule tests |
| FR-DON-06 to FR-DON-07 | Listings router and schemas | T-DON-03; BL-API-01 and BL-TEST-03 | No matching automated tests |
| FR-DON-08 to FR-DON-11 | `../backend/app/modules/reservations/router.py`; Donor dashboard; dispute component | T-DON-04/05; BL-CORE-03 and BL-TEST-02 | No completion, confirmation, or dispute lifecycle tests |
| FR-DON-12 to FR-DON-15 | Listing schemas | T-DON-06; BL-TEST-02 | No input-boundary or deadline tests |
| FR-REC-01 to FR-REC-06 | Listings router; Recipient dashboard | T-REC-01/02; BL-CORE-01 and BL-TEST-03 | No browse, filtering, stock enrichment, or partial-allocation tests |
| FR-REC-07 to FR-REC-10 | Reservations router and schemas | T-REC-03; BL-TEST-02 | No eligibility, concurrency, ownership, or pickup-time tests |
| FR-REC-11 to FR-REC-15 | Reservations router; `../backend/app/modules/reservations/penalties.py`; dispute component | T-REC-04/05; BL-CORE-02 and BL-TEST-02 | No reservation edit/cancel, penalty, or dispute tests |
| FR-ADMIN-01 to FR-ADMIN-10 | `../backend/app/modules/admin/router.py`; admin schemas and dashboard | T-ADMIN-01; BL-CORE-04 and BL-TEST-02 | No organization governance, moderation, or Admin authorization tests; block-reason persistence is outstanding The Admin UI cannot identify the user ID needed for block/unblock (BL-ADMIN-02) |
| FR-ADMIN-11 | No implementation found | T-ADMIN-02; BL-ADMIN-01 | Approved MVP statistic is not implemented or tested |
| FR-ADMIN-12 | `../backend/app/main.py`; scheduler; Admin dashboard | T-ADMIN-03; BL-API-01 and BL-TEST-02 | No manual sweep authorization or outcome tests |
| FR-SYS-01 to FR-SYS-02 | Scheduler, listing routes, and reservation routes | T-SYS-01; BL-TEST-02 and BL-DEV-DEPLOY-01 | No deadline-boundary or deployed worker tests |
| FR-SYS-03 to FR-SYS-04 | Listing/reservation routes and reservation models | T-SYS-02/03; BL-CORE-01, BL-CORE-02, and BL-TEST-02 | No no-show boundary or status-transition tests; the terminal `CANCELLED` guard is incomplete The lifecycle sweep can mark a `RESERVED` reservation of a `CANCELLED` listing as `NO_SHOW` (C15; BL-CORE-01) |
| FR-SYS-05 to FR-SYS-07 | Scheduler, penalty helper, and reservation routes | T-SYS-04/05/06; BL-TEST-02 and BL-DEV-DEPLOY-01 | No worker scale-to-zero, concurrent allocation, or penalty/dispute tests |
| FR-SYS-08 to FR-SYS-09 | `../backend/app/main.py` | `test_health_api.py::test_liveness_health_endpoint`; `test_health_api.py::test_readiness_returns_ok_when_database_is_reachable`; `test_health_api.py::test_readiness_returns_service_unavailable_when_database_fails`; BL-OPS-01 | Liveness and readiness success/failure are tested locally against SQL Server; Azure deployment checks remain open |

## AI requirement traceability

| Requirement IDs | Primary code evidence | Existing verification and remaining work | Current evidence |
|---|---|---|---|
| FR-AI-REC-01 to FR-AI-REC-04 | AI router and recommendation, matching, and ranking services | T-AI-REC-01/02/03; BL-AI-01 | Backend partial implementation; no matching automated test or Recipient UI |
| FR-AI-REC-05 to FR-AI-REC-08 | No matching user-facing feature found | T-AI-REC-04; BL-AI-01 | No implementation or tests |
| FR-AI-REC-09 to FR-AI-REC-10 | Ranking and Gemini services | T-AI-REC-05; BL-AI-01 | Notice and provider-retention evidence absent; AI publication remains blocked |
| FR-AI-DON-01 to FR-AI-DON-09 | AI schemas exist; no Donor draft endpoint or service found | Deferred under DR-15 and DR-17 | Deferred; no feature implementation test |

## Non-functional requirement traceability

| Requirement IDs | Primary code or resource | Existing verification and remaining work | Current evidence |
|---|---|---|---|
| NFR-SEC-01 to NFR-SEC-02 | Auth dependencies and security helpers | Current auth tests cover valid/invalid login and unauthenticated access; seed tests cover Admin hash creation/rotation | Partial; full authorization and registration hash assertions remain open |
| NFR-SEC-03 | Auth routes and configuration | BL-SEC-01 | Production login rate limiting remains unimplemented |
| NFR-SEC-04 | Auth routes, Origin middleware, and configuration | `test_auth_api.py::test_login_sets_cookie_and_allows_current_user_read`; `test_auth_api.py::test_registration_rejects_untrusted_or_missing_origin`; `test_health_api.py::test_health_endpoint_rejects_untrusted_origin`; BL-SEC-02 | Development `Secure`/`HttpOnly` cookie behavior and Origin validation are covered; production CSRF token requirement remains unimplemented |
| NFR-SEC-05 | Configuration, Compose, and Admin seeder | `test_admin_seed.py`; BL-SEC-03 and BL-SEC-04 | Admin secret handling is tested; tracked local SQL credential removal remains open |
| NFR-PRIV-01 | AI routes/services and deployment logging | T-NFR-PRIV-01; BL-AI-01 | No notice, provider-retention, or prompt-log verification; AI publication blocked |
| NFR-PERF-01 | API and database deployment under test | T-NFR-PERF-01: 100 concurrent virtual users, P95 at or below 2 seconds | No load-test code or result |
| NFR-AVL-01 | Azure deployment and monitoring | T-NFR-AVL-01: full-month availability evidence | No deployment or measurement |
| NFR-DATA-01 | Listing/reservation routes and Alembic revisions | T-NFR-DATA-01; BL-TEST-02 and BL-CORE-01 | Source exists; approved edge cases and concurrency remain untested |
| NFR-TIME-01 | Database helpers, request schemas, and frontend date utilities | T-NFR-TIME-01; BL-TEST-02 | Source checks exist; boundary and serialization tests absent |
| NFR-OBS-01 to NFR-OBS-02 | Health routes, worker, and future Azure diagnostics | `test_health_api.py`; T-NFR-OBS-02; BL-OPS-01 and BL-OBS-01 | Local health and readiness success/failure are tested; deployed diagnostics and worker scale-to-zero remain unverified |
| NFR-REC-01 | Azure SQL free offer under Azure for Students | T-NFR-REC-01; BL-DEV-DEPLOY-01 | No Azure resource or recovery evidence |
| NFR-API-01 | Current routers and FastAPI schema | T-NFR-API-01; BL-API-01 | No API-wide OpenAPI contract tests |
| NFR-DEP-01 | Dockerfile, GHCR, Azure Container Apps, and Azure SQL | Local Docker/migration smoke checks; BL-DOCKER-01 and BL-DEV-DEPLOY-01 | Combined image is locally verified; CI does not build/publish/deploy; Azure deployment absent |
| NFR-TEST-01 | Backend suite, frontend checks, and evidence storage | `backend/tests/`; `.github/workflows/ci.yml`; T-NFR-TEST-01 | 16 backend tests and frontend lint/build run in CI; full requirement coverage remains open |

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
