---
title: FoodLoop Development Plan
description: Draft decision-led implementation sequence for establishing a documentation-driven Agentic SDLC
ms.date: 2026-12-31
---

## Document control

> **Status: DRAFT. DR-01 through DR-33 and DR-35 through DR-41 are approved; DR-34 is an owner decision, and the mentor will be informed and may override it. This document orders future implementation and does not authorize code changes in this documentation task.**

## Objective

Establish a documentation-driven Agentic SDLC for the existing FoodLoop
project. Use approved requirements, decisions, architecture, backlog, and
traceability as the inputs to later implementation phases. This plan is not
authorization to modify application code.

The repository workflow is documented in the
[HVE Core Agentic SDLC guide](./agentic-sdlc.md). It defines the required
requirements, planning, implementation, testing, review, and documentation
maintenance stages without changing the approved application architecture.

## Current progress reconciliation

The accepted ADR-001 sequence places development deployment before approved
business-rule corrections. Business-rule, Admin statistics, and Recipient AI
work also follows its individual backlog dependencies.
BL-TEST-01, BL-TEST-02, and BL-CI-01 are Done; BL-DOCKER-01 has recorded
smoke-test evidence. BL-CORE-01 and BL-CORE-02 remain In progress. BL-CORE-02
retains its BL-DEV-DEPLOY-01 dependency. Azure infrastructure, remaining
business-rule tasks, Admin statistics, and the Recipient AI UI remain open
unless their backlog acceptance evidence says otherwise.

**Decision Required:** A proposed BL-CORE-01 exception would allow local
implementation and SQL Server-backed testing after BL-TEST-02, while retaining
BL-DEV-DEPLOY-01 for deployment-dependent validation and final closure.
ADR-001 does not state this exception. It is not approved; see the
[backlog](./backlog.md) before relying on the proposed sequence.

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
* Follow accepted decisions and task-level dependencies. The proposed
  BL-CORE-01 local-work exception requires a decision; BL-CORE-02 retains its
  development-deployment dependency.

## Phase 0: Record the approved baseline

* Record the status of DR-01 through DR-41 in the decision register, including
  DR-34 as an owner decision and the mentor notification follow-up.
* Align requirements, architecture, traceability, backlog, and milestones
  with those outcomes.
* Record the development-only deployment topology in ADR-001.
* Preserve the pre-existing uncommitted FRS change; do not overwrite it.

**Exit criteria:** The approved decision baseline and development sequence
are recorded consistently. No implementation status is inferred.

## Phase 1: Establish tests and CI

* Preserve the existing SQL Server-backed backend test suite and GitHub
  Actions workflow as the initial verification baseline.
* Extend requirement-linked tests for authentication role boundaries, stock,
  deadline validation, business transitions, and migrations.
* Add frontend interaction and API contract tests; the current workflow runs
  frontend lint/build but does not deploy.
* Capture the approved OpenAPI contract and retain test/build results as
  workflow artifacts (BL-CI-02).

**Exit criteria:** CI runs the current 44 SQL Server-backed backend test cases
and frontend lint/build checks. Critical business paths, migration recovery,
API contract, and frontend interactions still require requirement-linked
evidence.

## Phase 2: Build the combined Docker image

* Build the React production assets and include them in the FastAPI image.
* Serve the frontend and API from one origin.
* Keep secrets external to source, image layers, and logs.
* Run as a non-root user with a container health check (BL-DOCKER-02).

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
* Revoke and replace the exposed Gemini key before provisioning (BL-SEC-05).
* Use the DR-19 SQL login with a Container Apps secret and the DR-20 one-off
  Container Apps Job for migrations and Admin seed before traffic.
* Document and test that the in-process 60-second lifecycle worker pauses
  while the app is scaled to zero.

**Exit criteria:** The dev app is reachable through one origin, uses the
approved services only, runs migrations before traffic, and exposes verified
health behavior without leaking secrets.

## Phase 4: Correct approved business rules

BL-CORE-01 lists BL-TEST-02 and has an unresolved sequencing decision concerning
local work before deployment. Deployment-dependent validation and final
closure remain gated by BL-DEV-DEPLOY-01. BL-CORE-02, BL-CORE-03, and
BL-CORE-04 retain their individual backlog dependencies. BL-CORE-02 remains
dependent on BL-DEV-DEPLOY-01; its development-deployment validation is still
required.

* Preserve partial reservations and the owning Donor completion action.
* Apply the scheduled-pickup plus 15-minute no-show rule and approved
  no-show/dispute policy.
* Preserve `CANCELLED` as terminal.
* Reject Donor cancellation while active reservations exist.
* Keep API-level deadline validation independent of the in-process worker.
* Under DR-41, enforce the active-reservation and three-per-Europe/Istanbul-day limits, route repeats to editing, and retain the existing stock-only portion bound (BL-FR-05).
* Implement the approved Recipient cancellation cutoff, deadline-change
  notification and penalty-free cancellation, reservation-edit date
  retention, repeat-reservation routing, penalty-lookup warning, reason codes,
  pagination, Admin user identification and block audit fields, session
  invalidation, no-show timestamp, and general dispute escalation
  (BL-FR-02 through BL-FR-13).

**Exit criteria:** Approved reservation and listing transitions pass
concurrency and boundary tests.

PR #5 completed the reservation lifecycle implementation and SQL Server-backed
tests; the final-review full backend suite passed 44 tests, including test-only
host safety and lifecycle integrity regressions.
BL-CORE-01 and BL-CORE-02 remain In progress. BL-CORE-01's proposed local-work
exception remains unapproved; BL-CORE-02's development-deployment validation
remains open under BL-DEV-DEPLOY-01. PR #5's final head `62cefa5`
passed the 44-test backend suite and frontend checks in Actions run
`49900581665`. PR #6 contains documentation/workflow changes; it is not the
source of the CORE implementation or test evidence.

## Phase 5: Add Admin statistics

* Add an Admin-only distribution total equal to the sum of portions in
  `COMPLETED` reservations.
* Verify authorization and accepted-dispute handling.

**Exit criteria:** API and Admin UI show a tested value matching the approved
definition.

## Phase 6: Integrate Recipient AI UI

* Add the Recipient request and recommendation experience using the existing
  backend endpoint and normal reservation flow, with the approved Turkish
  response and eligible-open-listing scope.
* Keep `AI_ENABLED` off by default, do not send personal data, and provide
  explicit no-result/error messages with fallback to manual browsing.
* Display the approved notice before AI processing.
* Do not log prompts.
* Verify and accept provider data-retention conditions before enabling the
  feature.
* Keep manual browsing available during AI errors and no-result responses.
* Make Turkish and English requests work against Turkish listings and add a
  provider timeout and per-user limit first (BL-AI-03, BL-AI-04).

**Exit criteria:** The AI release gates in DR-14 are met and the UI passes
privacy, eligibility, language, no-result, and failure-path tests.

## Deferred production and Donor AI work

* Production is outside the approved DR-18 scope. Distributed login
  throttling and CSRF-token protection are mandatory before any production
  deployment.
* Production hosting, identity, monitoring, backups, RPO/RTO, availability,
  and lifecycle scheduling require a separate approved architecture.
* Donor AI drafting is deferred under DR-15 and DR-17.
* Measure request-path lifecycle processing before proposing a redesign
  (BL-PERF-02); category ownership waits for DR-21 (BL-FE-01).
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
