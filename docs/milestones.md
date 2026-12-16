---
title: FoodLoop Milestones
description: Draft delivery milestones and exit criteria for the FoodLoop Agentic SDLC
ms.date: 2026-12-14
---

## Document control

> **Status: DRAFT. The decision baseline is approved; milestones describe future implementation and evidence.**

Milestones are ordered by dependency and risk, not calendar date. No effort,
delivery date, cost, performance result, or availability result is inferred.
The [backlog](./backlog.md) contains task-level dependencies and acceptance
criteria.

| Milestone | Outcome | Key tasks | Entry conditions | Exit criteria |
|---|---|---|---|---|
| M0 - Approved decision baseline | Record approved DR-01 through DR-18 and align documentation | BL-DEC-01 to BL-DEC-18 | Human decision approval received on 2026-12-14 | Decision register, ADR, requirements, architecture, traceability, and backlog reflect the approvals; no implementation is inferred |
| M1 - Tests and CI | Establish repeatable verification and CI gates | BL-TEST-01, BL-TEST-02, BL-TEST-03, BL-DB-01, BL-CI-01, BL-API-01 | M0 documentation sync complete | Backend/frontend checks and migration verification run in CI with retained evidence |
| M2 - Combined Docker image | Package FastAPI and React build in one image | BL-DOCKER-01 | M1 test and CI gates pass | Image serves UI and API from one origin and contains no committed secret |
| M3 - Development deployment | Deploy dev-only Azure topology | BL-OPS-01, BL-SEC-02, BL-SEC-03, BL-INFRA-01, BL-DEV-DEPLOY-01, BL-OBS-01 | M2 image verified; Azure for Students and Azure SQL free offer eligibility confirmed | GHCR image runs on Container Apps min 0/max 1 with Azure SQL; migration, HTTPS, Origin, Secure cookie, health, and secret gates pass |
| M4 - Business-rule corrections | Fix approved listing and reservation transitions | BL-CORE-01, BL-CORE-02, BL-CORE-03 | M1 tests and M3 dev deployment available | Approved state-transition and concurrency tests pass |
| M5 - Admin statistics | Deliver approved MVP distribution total | BL-ADMIN-01 | M4 transition baseline and M1 tests available | Admin-only total matches sum of completed reservation portions |
| M6 - Recipient AI UI | Connect approved recommendation endpoint to Recipient UI | BL-AI-01 | M5 complete; DR-14 provider-retention and notice gates satisfied | AI UI uses normal reservation flow, does not log prompts, and passes privacy and failure-path tests |

## Current evidence status

M1 has partially begun: SQL Server-backed backend integration tests and
GitHub Actions backend/frontend checks exist, while concurrency, migration,
frontend, and API-contract evidence remain open. M2 has combined-image source
and Docker smoke-test evidence recorded in the backlog, but cloud publication
is not completed. M3–M6 remain gated on their backlog dependencies and
retained acceptance evidence; none should be treated as complete merely
because source code or a design document exists.

## Human review gates

* **Gate A:** CI and tests pass before packaging.
* **Gate B:** the combined image passes smoke checks before Azure deployment.
* **Gate C:** dev budget, Azure SQL offer, secrets, one-origin controls, and
  readiness are verified before provisioning.
* **Gate D:** business transitions pass approved state and concurrency tests.
* **Gate E:** AI remains disabled until DR-14 release conditions pass.
* **Production gate:** login throttling, CSRF tokens, production topology,
  recovery objectives, and operational evidence require completion and
  approval beyond this development plan.

The completion of a milestone does not automatically approve a production
deployment or complete a later milestone.
