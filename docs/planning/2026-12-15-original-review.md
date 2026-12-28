---
title: FoodLoop Consistency Review
description: Repository-evidence review of documentation drift, implementation gaps, and follow-up tasks
ms.date: 2026-12-17
---

> [!NOTE]
> Historical pre-PR #5 snapshot. Its 16-test baseline and C7/C8/C15 `Open`
> dispositions describe the state before PR #5 merged. Current evidence and
> dispositions are recorded in the reconciliation section and backlog.

## Scope and evidence

The previously referenced `docs/2026-12-15-consistency-review.md` was not
present in the working tree or Git history. With authorization to proceed
without that file, this report reconstructs findings C2-C13 from repository
evidence before PR #5. It does not infer a missing C1 or claim evidence not
inspected.
The related BRD/TDD and FRS are preserved in [the archive](../archive/README.md).

The working tree was clean before this historical review. The findings and
validation details below preserve the pre-PR #5 documentation, source, tests,
Docker configuration, and GitHub Actions evidence. At that time, the
historical backend suite had 16 cases, including parameterized cases, and the
recorded result was `16 passed`. PR #5 later superseded that test baseline.

## Findings

| ID | Priority | Finding and evidence | Disposition |
|---|---|---|---|
| C2 | P1 | Traceability and NFR documents said no tests or CI existed. `backend/tests/` contains auth, health, SPA-serving, and Admin-seed tests; `.github/workflows/ci.yml` runs SQL Server-backed tests and frontend lint/build. | Corrected in [requirements traceability](../requirements-traceability.md) and [NFRs](../non-functional-requirements.md); BL-TEST-01 is Done. |
| C3 | P1 | Architecture documentation described an absolute localhost API URL and treated the application image as absent. `frontend/src/api/client.ts` defaults `VITE_API_BASE_URL` to an empty string; `Dockerfile` builds React and packages it with FastAPI. | Corrected in [system architecture](../system-architecture.md) and [its diagram](../diagrams/system-architecture.md); BL-DOCKER-01 is Done. |
| C4 | P1 | The root README named AKS as orchestration, conflicting with approved DR-18, and lacked local run steps. | Corrected in [README](../../README.md); local run instructions are documented. |
| C5 | P1 | API/requirements documentation described `GET /health/ready` as missing even though `backend/app/main.py` implements it and `backend/tests/test_health_api.py` tests database success and failure. | Corrected in [API design](../api-design.md), [functional requirements](../functional-requirements.md), and traceability; BL-OPS-01 is Done. |
| C6 | P1 | Historical pre-PR #5 review: FR-ADMIN-06 did not state the actual status-transition defects or penalty outcome. The suspension path changes Recipient reservations to `CANCELLED`, which are not counted as `NO_SHOW` penalties. At that time, terminal-state and active-reservation cancellation defects were also present. | FR-ADMIN-06's note was corrected; PR #5 fixed the defects described in C7, C8, and C15. C7's direct recalculation-guard test remains open. |
| C7 | P1 | Historical pre-PR #5 finding: stock synchronization could recalculate a cancelled listing as `COMPLETED`, `RESERVED`, `OPEN`, or `EXPIRED`, conflicting with DR-12. | Fixed in PR #5 source. No direct regression test exercises the `CANCELLED` recalculation guard; AS-09 remains partial and BL-CORE-01 remains In progress. |
| C8 | P1 | Historical pre-PR #5 finding: `cancel_listing` permitted cancellation of an `OPEN` listing with `RESERVED` reservations, conflicting with DR-13. | Fixed and tested in PR #5 by `test_donor_cancellation_requires_no_active_reservations`; broader AS-09 coverage remains partial. |
| C9 | P1 | Admin UI accepts a block reason, but the backend block operation does not persist it. | Open; BL-CORE-04, linked to FR-ADMIN-08 and DR-07. |
| C10 | P1 | Admin actions do not have a unified audit trail. Organization review fields record some reviewer/time data, but there is no general append-only record for the actor, action, target, and time. | Open; add BL-AUDIT-01. Define retention and event scope before implementation. |
| C11 | P1 | `docker-compose.yml` contains a tracked SQL Server administrator credential rather than obtaining it from an external local secret. Its value is intentionally omitted from this report. | Open; add BL-SEC-04. Do not reuse it outside isolated local development. |
| C12 | P1/P2 | Historical pre-PR #5 16-test baseline did not cover the approved lifecycle and concurrency matrix, all role/organization authorization cases, migration-upgrade recovery, API OpenAPI behavior, or frontend interaction flows. | PR #5 added lifecycle and concurrency coverage. The role/organization authorization matrix, migration-upgrade recovery, API OpenAPI behavior, and frontend interaction flows remain open under BL-TEST-03, BL-DB-01, and BL-API-01. |
| C13 | P1 | No Azure infrastructure, GHCR publishing, or deployment workflow/evidence exists. The approved Container Apps target is not deployed; CI does not deploy. | Open; BL-INFRA-01, BL-DEV-DEPLOY-01, and BL-OBS-01. |
| C14 | P0 | A Gemini API key was present in `backend/.env` inside a shared archive. The file is not tracked by Git. The value is intentionally omitted. | Open; human action required; BL-SEC-05. |
| C15 | P0 | Historical pre-PR #5 finding: cancelling a partially reserved listing could leave `RESERVED` reservations that the lifecycle sweep later marked `NO_SHOW`, creating a countable no-show for the Recipient. | Fixed and tested in PR #5 by the cancellation guard and terminal-listing no-show integrity check. AS-09's remaining terminal-listing paths are unverified; BL-CORE-01 remains In progress. |
| C16 | P1 | `database-design.md` said no new column was needed, while BL-CORE-04 and BL-AUDIT-01 require schema work. | Corrected in [database design](../database-design.md). |
| C17 | P1 | No current acceptance scenarios existed after the BRD was archived; BRD section 7 (AKS) and the 99.5% target conflict with DR-18 and NFR-AVL-01. | Added [acceptance scenarios](../acceptance-scenarios.md) and extended the [archive note](../archive/README.md). |
| C18 | P1 | Azure SQL authentication and the way migrations and the Admin seed run in Container Apps are not decided; the image runs only the web server. | Open decisions DR-19 and DR-20; BL-DEC-19, BL-DEC-20. |
| C19 | P1 | The Admin UI asks for a numeric user ID that no screen or route exposes. | Open; BL-ADMIN-02. |
| C20 | P1 | The reservation edit form rebuilds the pickup timestamp from time of day only, resetting the date to today or tomorrow. | Open; BL-FE-02. |
| C21 | P2 | The Recipient dashboard hides listings the organization already reserved, although DR-03 adds no uniqueness rule. | Open; BL-FE-03. |
| C22 | P1 | AI prompts require English output while listings are Turkish, so the keyword fallback and location filter can miss matches. | Open; BL-AI-03. |
| C23 | P1 | The recommendation endpoint has no provider timeout or per-user limit. | Open; BL-AI-04. |
| C24 | P1 | Overdue-reservation processing runs on most API requests, loads all `RESERVED` rows, and `Reservations.status` has no index. Not yet measured. | Open; BL-PERF-02. |
| C25 | P1 | The API stores free-text categories and matches by substring; the UI uses a fixed list and filters the first page client-side. | Open decision DR-21; BL-FE-01. |
| C26 | P2 | Documents said CI retains results; the workflow keeps job logs only and runs on both `push` and `pull_request`. | Wording corrected; BL-CI-02. |
| C27 | P2 | The image runs as root, has no health check, and installs a frozen dependency dump. | Open; BL-DOCKER-02. |
| C28 | P2 | Open product questions: re-application after rejection, a time limit for pending disputes, and request-correlation logging dropped from the archived TDD. | Open question; a human decision is needed before any task. |
| C29 | P2 | BL-SEC-01, BL-PERF-01, BL-FE-01, and BL-AI-02 were absent from milestones. | Corrected in [milestones](../milestones.md). |

## Historical validation baseline before PR #5

* Backend: historical SQL Server-backed suite, 16 passed in the recorded run.
* Frontend lint: passed with seven existing warnings in the recorded run.
* Frontend production build: passed in the recorded run.
* Docker: local combined image build, migration, and Admin seed were verified;
  no Azure deployment was performed.
* GitHub Actions: backend tests and frontend lint/build only; no deploy job was
  present in the recorded workflow.

## Reconciliation after PR #5

* Current backend baseline: 44 SQL Server-backed tests passed locally and in
  PR #5 final-head Actions run `49900581665` on `62cefa5`; backend and frontend
  jobs passed.
* PR #5 contains the lifecycle implementation and test evidence. PR #6 contains
  documentation/workflow changes, not CORE implementation or test evidence.
* C7, C8, and C15 are fixed in PR #5. C8 and C15 have targeted tests; C7's
  `CANCELLED` recalculation guard has no direct regression test. AS-09 remains
  partial for reservation-edit and dispute-resolution behavior.
* BL-CORE-01 and BL-CORE-02 remain In progress. BL-CORE-01 lists BL-TEST-02,
  but its proposed local-work exception to ADR-001 requires a decision; its
  deployment-dependent validation and final closure remain gated by
  BL-DEV-DEPLOY-01. BL-CORE-02 retains BL-DEV-DEPLOY-01.
* DR-01 through DR-18 remain Approved; DR-19 through DR-21 remain Open.

C14 to C29 were added by the static follow-up review on 2026-12-16. Other
findings remain open or resolved as recorded in the current
[backlog](../backlog.md); do not infer current status from this historical
snapshot.
