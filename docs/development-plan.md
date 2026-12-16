---
title: FoodLoop Development Plan
description: Draft decision-led implementation sequence for establishing a documentation-driven Agentic SDLC
ms.date: 2026-12-14
---

## Document control

> **Status: DRAFT. DR-01 through DR-18 are approved. This document orders future implementation and does not authorize code changes in the current documentation task.**

## Objective

Establish a documentation-driven Agentic SDLC for the existing FoodLoop
project. Use approved requirements, decisions, architecture, backlog, and
traceability as the inputs to later implementation phases. This plan is not
authorization to modify application code.

## Current progress reconciliation

The approved sequence remains test/CI, Docker, development deployment,
business-rule corrections, Admin statistics, and Recipient AI UI.
Repository evidence now shows that BL-TEST-01 and BL-CI-01 are implemented
and that a combined Dockerfile exists under BL-DOCKER-01. Azure infrastructure,
business-rule correction tests, Admin statistics, and the Recipient AI UI
remain open unless their backlog acceptance evidence says otherwise.

## Planning principles

* Treat the research report, current source, BRD/TDD, and working FRS as
  separate evidence sources. Record their conflicts instead of silently
  selecting a winner.
* Preserve the current React, TypeScript, FastAPI, SQLAlchemy, Alembic,
  SQL Server/Azure SQL, and Gemini choices unless an approved decision changes
  them.
* Keep code-observed behavior separate from acceptance-tested behavior.
* Implement the approved decisions recorded in [decisions](./decisions.md);
  approval is not evidence that implementation is complete.
* Make the test and traceability backlog an early gate; no feature is
  considered complete without approved acceptance evidence.
* Make security, data integrity, migration safety, and operational readiness
  gates for the appropriate development or production environment.
* Do not invent estimates, performance results, availability results, Azure
  costs, RPO, or RTO.
* Follow the approved sequence: tests and CI, Docker, development deployment,
  business-rule corrections, Admin statistics, then Recipient AI UI.

## Phase 0: Record the approved baseline

* Record human approval of DR-01 through DR-18 in the decision register.
* Align requirements, architecture, traceability, backlog, and milestones
  with those outcomes.
* Record the development-only deployment topology in ADR-001.
* Preserve the pre-existing uncommitted FRS change; do not overwrite it.

**Exit criteria:** The approved decision baseline and development sequence
are recorded consistently. No implementation status is inferred.

## Phase 1: Establish tests and CI

* Create backend and frontend test strategies that fit the existing stacks.
* Provide a SQL Server-compatible integration-test environment for
  SQL Server-specific locking and migration behavior.
* Add requirement-linked tests for authentication, role boundaries, stock,
  deadline validation, and migration behavior.
* Add GitHub Actions CI for backend tests and frontend lint/build. CI does not
  deploy in this phase.
* Capture the approved OpenAPI contract and retain test/build results.

**Exit criteria:** CI can run the approved test suites, and critical paths
have repeatable test evidence. A passing build alone does not satisfy this
gate.

## Phase 2: Build the combined Docker image

* Build the React production assets and include them in the FastAPI image.
* Serve the frontend and API from one origin.
* Keep secrets external to source, image layers, and logs.

**Exit criteria:** The combined image starts locally, serves the SPA and API,
and passes the CI checks.

## Phase 3: Deploy the development environment

* Publish the image to GHCR.
* Deploy one Container Apps container with minimum replicas 0 and maximum
  replicas 1.
* Use Azure for Students USD 100 credit and the Azure SQL free offer after
  confirming eligibility, limits, and budget.
* Set up one-origin HTTPS, a `Secure` cookie, Origin validation, external
  secret injection, migration gating, liveness, and readiness.
* Use a strong, unique development Admin password supplied as a secret.
* Document and test that the in-process 60-second lifecycle worker pauses
  while the app is scaled to zero.

**Exit criteria:** The dev app is reachable through one origin, uses the
approved services only, runs migrations before traffic, and exposes verified
health behavior without leaking secrets.

## Phase 4: Correct approved business rules

* Preserve partial reservations and the owning Donor completion action.
* Apply the scheduled-pickup plus 15-minute no-show rule and approved
  no-show/dispute policy.
* Preserve `CANCELLED` as terminal.
* Reject Donor cancellation while active reservations exist.
* Keep API-level deadline validation independent of the in-process worker.

**Exit criteria:** Approved reservation and listing transitions pass
concurrency and boundary tests.

Reservation lifecycle implementation and SQL Server-backed tests are in the
current PR; the final-review full SQL Server backend suite passes 44 tests,
including test-only host safety and lifecycle integrity regressions.
Development deployment remains a separate dependency and is not claimed
complete by this change. Actions PR run `49899868939`, attempt 2, passed both
backend and frontend jobs on correction commit `e0860f3`; subsequent head
commits still require passing checks.

## Phase 5: Add Admin statistics

* Add an Admin-only distribution total equal to the sum of portions in
  `COMPLETED` reservations.
* Verify authorization and accepted-dispute handling.

**Exit criteria:** API and Admin UI show a tested value matching the approved
definition.

## Phase 6: Integrate Recipient AI UI

* Add the Recipient request and recommendation experience using the existing
  backend endpoint and normal reservation flow.
* Display the approved notice before AI processing.
* Do not log prompts.
* Verify and accept provider data-retention conditions before enabling the
  feature.
* Keep manual browsing available during AI errors and no-result responses.

**Exit criteria:** The AI release gates in DR-14 are met and the UI passes
privacy, eligibility, language, no-result, and failure-path tests.

## Deferred production and Donor AI work

* Production is outside the approved DR-18 scope. Distributed login
  throttling and CSRF-token protection are mandatory before any production
  deployment.
* Production hosting, identity, monitoring, backups, RPO/RTO, availability,
  and lifecycle scheduling require a separate approved architecture.
* Donor AI drafting is deferred under DR-15 and DR-17.
* Do not provision AKS, Redis, ACR, or Static Web Apps for the approved
  development environment.

## Dependency model

The [backlog](./backlog.md) is the task-level source of priorities, owners,
dependencies, and acceptance criteria. The
[milestones](./milestones.md) group those tasks into delivery gates. Approved
decisions still require implementation and verification evidence.

## Agent roles

| Role | Responsibility |
|---|---|
| Product Owner agent | Maintain business scope, user acceptance, and approved requirement outcomes |
| Architecture agent | Maintain current/target boundaries, interfaces, deployment design, and decision records |
| Backend agent | Implement approved API, domain, persistence, and migration work |
| Frontend agent | Implement approved React flows and client/API alignment |
| AI integration agent | Implement only approved Gemini features and provider safeguards |
| QA agent | Build requirement-linked test plans, automate tests, and preserve results |
| Security agent | Review threat controls, configuration, privacy, and release gates |
| Platform/DevOps agent | Define containers, Bicep, Azure resources, CI/CD, observability, and recovery |
| Human approver | Approve requirements, changes to approved decisions, target architecture, and release gates |

No agent role may change an approved human decision or infer production
architecture from development approval.
