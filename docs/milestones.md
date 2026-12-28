---
title: FoodLoop Milestones
description: Draft delivery milestones and exit criteria for the FoodLoop Agentic SDLC
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. The decision baseline is approved; milestones describe future implementation and evidence.**

Milestones are ordered by dependency and risk, not calendar date. No effort,
delivery date, cost, performance result, or availability result is inferred.
The [backlog](./backlog.md) contains task-level dependencies and acceptance
criteria. **Decision Required:** The proposed BL-CORE-01 local-work exception
to the accepted ADR-001 sequence is not approved; see the
[backlog](./backlog.md). BL-CORE-02 retains BL-DEV-DEPLOY-01.

| Milestone | Outcome | Key tasks | Entry conditions | Exit criteria |
|---|---|---|---|---|
| M0 - Decision baseline and HVE workflow | Record approved DR-01 through DR-33 and DR-35 through DR-40, record DR-34 as an owner decision, and configure the repository HVE Core workflow | BL-DEC-01 to BL-DEC-23, BL-DEC-34, BL-FR-01, BL-HVE-01 | Human approvals recorded on 2026-12-14, 2026-12-17, and 2026-12-28; DR-34 owner decision recorded and mentor notification tracked; HVE Core plugin available | Decision register, ADR, requirements, architecture, traceability, backlog, repository instructions, and developer workflow guide reflect accurate decision statuses; no implementation is inferred |
| M1 - Tests and CI | Establish repeatable verification and CI gates | BL-TEST-01, BL-TEST-02, BL-TEST-03, BL-DB-01, BL-CI-01, BL-CI-02, BL-API-01 | M0 documentation sync complete | Backend/frontend checks and migration verification run in CI with retained evidence |
| M2 - Combined Docker image | Package FastAPI and React build in one image | BL-DOCKER-01, BL-DOCKER-02 | M1 test and CI gates pass | Image serves UI and API from one origin and contains no committed secret |
| M3 - Development deployment | Deploy dev-only Azure topology and externalize local/deployment secrets | BL-OPS-01, BL-SEC-02, BL-SEC-03, BL-SEC-04, BL-SEC-05, BL-DEC-19, BL-DEC-20, BL-INFRA-01, BL-DEV-DEPLOY-01, BL-OBS-01 | M2 image verified; Azure for Students and Azure SQL free offer eligibility confirmed | GHCR image runs on Container Apps min 0/max 1 with Azure SQL; migration, HTTPS, Origin, Secure cookie, health, and secret gates pass |
| M4 - Business-rule verification and corrections | Verify/test approved transitions, implement reservation and dispute decisions, and complete Admin controls | BL-CORE-01 to BL-CORE-05, BL-FR-02 to BL-FR-13, BL-FE-01, BL-AUDIT-01, BL-ADMIN-02, BL-FE-02, BL-FE-03 | ADR-001 orders deployment before business-rule corrections; the BL-CORE-01 local-work exception is not approved; BL-CORE-02 retains BL-DEV-DEPLOY-01 | Approved state-transition, authorization, pagination, audit, and concurrency tests pass; any new audit retention policy has human approval |
| M5 - Admin statistics | Deliver approved MVP distribution total | BL-ADMIN-01 | M4 transition baseline and M1 tests available | Admin-only total matches sum of completed reservation portions |
| M6 - Recipient AI UI | Connect approved recommendation endpoint to Recipient UI | BL-AI-03, BL-AI-04, BL-AI-05, BL-AI-01 | M5 complete; DR-14 provider-retention and notice gates satisfied | AI remains off by default until release gates pass; UI uses normal reservation flow, avoids provider-bound personal data and prompt logging, and passes response, eligibility, and fallback tests |
| M7 - Production gates and deferred scope | Track work outside the development sequence | BL-SEC-01, BL-PERF-01, BL-PERF-02, BL-AI-02 | Human approval to start; production work needs a separate approved architecture | Each item meets its own acceptance criteria; completion does not approve production deployment |

## Current evidence status

M1 has completed its BL-TEST-01, BL-TEST-02, and BL-CI-01 tasks. The current
recorded backend suite has 44 SQL Server-backed tests; migration, frontend
interaction, and API-contract evidence remain open. M2's BL-DOCKER-01
combined-image smoke-test evidence is recorded, but the wider milestone's
remaining work is open. BL-CORE-01 and BL-CORE-02 implementation and test
evidence comes from PR #5. PR #6 contains documentation/workflow changes and
does not add application implementation or test evidence. Both CORE tasks
remain In progress. BL-CORE-01's proposed local-work exception requires a
decision, and its deployment-dependent validation and final closure remain
gated by BL-DEV-DEPLOY-01. BL-CORE-02 retains BL-DEV-DEPLOY-01, so its
development-deployment validation remains open. M3 and later milestone work
remain incomplete unless their backlog acceptance evidence says otherwise.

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

The current recorded verification baseline is 44 SQL Server-backed backend
tests plus frontend lint/build in GitHub Actions. Migration-upgrade, OpenAPI,
remaining business-rule, and frontend interaction tests remain open; see
[requirements traceability](./requirements-traceability.md) and
[backlog](./backlog.md).
