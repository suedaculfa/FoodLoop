---
title: FoodLoop Consistency Review
description: Repository-evidence review of documentation drift, implementation gaps, and follow-up tasks
ms.date: 2026-12-15
---

## Scope and evidence

The previously referenced `docs/2026-12-15-consistency-review.md` was not
present in the working tree or Git history. With authorization to proceed
without that file, this report reconstructs findings C2-C13 from the current
repository. It does not infer a missing C1 or claim evidence not inspected.
The related BRD/TDD and FRS are preserved in [the archive](../archive/README.md).

The working tree was clean before this documentation change. Evidence below
is based on current documentation, source, tests, Docker configuration, and
GitHub Actions workflow. The backend test suite has 16 cases, including
parameterized cases; the recorded latest result is `16 passed`. CI runs the
backend suite plus frontend lint and build, with no deployment job.

## Findings

| ID | Priority | Finding and evidence | Disposition |
|---|---|---|---|
| C2 | P1 | Traceability and NFR documents said no tests or CI existed. `backend/tests/` contains auth, health, SPA-serving, and Admin-seed tests; `.github/workflows/ci.yml` runs SQL Server-backed tests and frontend lint/build. | Corrected in [requirements traceability](../requirements-traceability.md) and [NFRs](../non-functional-requirements.md); BL-TEST-01 is Done. |
| C3 | P1 | Architecture documentation described an absolute localhost API URL and treated the application image as absent. `frontend/src/api/client.ts` defaults `VITE_API_BASE_URL` to an empty string; `Dockerfile` builds React and packages it with FastAPI. | Corrected in [system architecture](../system-architecture.md) and [its diagram](../diagrams/system-architecture.md); BL-DOCKER-01 is Done. |
| C4 | P1 | The root README named AKS as orchestration, conflicting with approved DR-18, and lacked local run steps. | Corrected in [README](../../README.md); local run instructions are documented. |
| C5 | P1 | API/requirements documentation described `GET /health/ready` as missing even though `backend/app/main.py` implements it and `backend/tests/test_health_api.py` tests database success and failure. | Corrected in [API design](../api-design.md), [functional requirements](../functional-requirements.md), and traceability; BL-OPS-01 is Done. |
| C6 | P1 | FR-ADMIN-06 did not state the actual status-transition defects or penalty outcome. `backend/app/modules/admin/router.py` changes suspended Recipient reservations to `CANCELLED`; the penalty query counts `NO_SHOW`, not `CANCELLED`, so suspension cancellations do not create a no-show penalty. Separately, `_sync_listing_status_from_stock` has no `CANCELLED` guard, and `cancel_listing` does not check for active reservations. | Corrected FR-ADMIN-06's note; the code fixes and tests remain mapped to BL-CORE-01/02. |
| C7 | P1 | `_sync_listing_status_from_stock` can recalculate a cancelled listing as `COMPLETED`, `RESERVED`, `OPEN`, or `EXPIRED`; this conflicts with DR-12. | Open; BL-CORE-01. |
| C8 | P1 | `cancel_listing` permits cancellation of an `OPEN` listing without checking for `RESERVED` reservations; partial reservations can leave a listing `OPEN`. This conflicts with DR-13. | Open; BL-CORE-01. |
| C9 | P1 | Admin UI accepts a block reason, but the backend block operation does not persist it. | Open; BL-CORE-04, linked to FR-ADMIN-08 and DR-07. |
| C10 | P1 | Admin actions do not have a unified audit trail. Organization review fields record some reviewer/time data, but there is no general append-only record for the actor, action, target, and time. | Open; add BL-AUDIT-01. Define retention and event scope before implementation. |
| C11 | P1 | `docker-compose.yml` contains a tracked SQL Server administrator credential rather than obtaining it from an external local secret. Its value is intentionally omitted from this report. | Open; add BL-SEC-04. Do not reuse it outside isolated local development. |
| C12 | P1/P2 | The 16 tests do not cover the approved lifecycle and concurrency matrix, all role/organization authorization cases, migration-upgrade recovery, API OpenAPI behavior, or frontend interaction flows. | Open; BL-TEST-02, BL-TEST-03, BL-DB-01, and BL-API-01. |
| C13 | P1 | No Azure infrastructure, GHCR publishing, or deployment workflow/evidence exists. The approved Container Apps target is not deployed; CI does not deploy. | Open; BL-INFRA-01, BL-DEV-DEPLOY-01, and BL-OBS-01. |

## Current validation baseline

* Backend: SQL Server-backed suite, 16 passed in the latest recorded run.
* Frontend lint: passed with seven existing warnings in the latest recorded
  run.
* Frontend production build: passed in the latest recorded run.
* Docker: local combined image build, migration, and Admin seed were verified;
  no Azure deployment was performed.
* GitHub Actions: backend tests and frontend lint/build only; no deploy job.

These results verify only the tested scope. C7-C13 remain open until their
backlog acceptance criteria are met and evidence is retained.
