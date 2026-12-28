---
title: FoodLoop Technical Design
description: Draft technical design separating the observed FoodLoop implementation from the approved development Azure target
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. DR-01 through DR-33 and DR-35 through DR-40 have human approval; DR-34 is an owner decision. Application and deployment work remains unimplemented unless noted.**

## Purpose and sources

The design records the current repository as observed during research and the
development target selected by approved decisions. It distinguishes approval
from implementation and verification. Detailed requirements, interfaces,
security, database, deployment, and decision records are maintained in the
linked documents below.

* [Functional requirements](./functional-requirements.md)
* [Non-functional requirements](./non-functional-requirements.md)
* [System architecture](./system-architecture.md)
* [Database design](./database-design.md)
* [API design](./api-design.md)
* [Security design](./security-design.md)
* [Deployment architecture](./deployment-architecture.md)
* [Decision register](./decisions.md)

The source references are the archived
[BRD/TDD](<./archive/FoodLoop – Food Waste Redistribution Platform (1).docx>),
[working FRS](<./archive/FoodLoop_Functional_Requirements_Specification.docx>),
and source files linked throughout this documentation. Their status entries
are historical evidence to verify, not approval or test results; see the
[archive note](./archive/README.md).

## Authoritative decision reconciliation

The BRD/TDD and working FRS contain older alternatives that conflict with the
decision register. DR-01 through DR-33 and DR-35 through DR-40 are authoritative
for approved current scope and behavior; DR-34 records the owner-decided
code-derived Donor permissions:

* DR-01 assigns pickup completion to the owning Donor, not the Recipient.
* DR-02 uses 15 minutes after scheduled pickup, or the listing deadline when
  no scheduled time exists.
* DR-03 permits multiple partial reservations bounded by listing stock.
* DR-04 and DR-18 supersede the BRD/TDD Kubernetes/CronJob and Redis/AKS
  directions for development. Production scheduling remains undecided.
* DR-05 keeps Admin distribution statistics in MVP.
* DR-06 defines database readiness behavior, now implemented in source.
* DR-08, DR-12, DR-13, and DR-14–DR-17 govern no-shows, terminal states,
  Donor cancellation, and AI scope.
* DR-19 and DR-20 select SQL-login secret handling and a pre-traffic
  migration/Admin-seed Job for development deployment.
* DR-21 fixes the server-side food-category list.
* DR-23 selects `penalty_exempt`; DR-24 through DR-33 and DR-35 through DR-40
  define approved reservation, dispute, Admin, session, and Recipient-AI
  behavior. DR-34 records the owner decision on the code-derived Donor
  permission matrix.

Legacy BRD/TDD values for Recipient completion, a 60-minute no-show grace
period, one active reservation per listing, and AKS/Redis deployment remain
historical evidence only. They must not be used to infer current requirements.

## Current implementation

| Layer | Observed implementation |
|---|---|
| Web client | React, TypeScript, Vite, React Router; role-specific dashboards; fetch-based API client |
| API | FastAPI modular application with synchronous route handlers |
| Persistence | SQLAlchemy ORM, synchronous sessions, Microsoft SQL Server dialect, `pyodbc` |
| Schema changes | Alembic migrations; current schema has Organizations, Users, FoodListings, and Reservations |
| Authentication | Argon2 password hashing and JWT access token in an HttpOnly cookie |
| AI | Google Gemini client for recipient request interpretation and listing ranking |
| Local infrastructure | Docker Compose starts SQL Server; a multi-stage application Dockerfile builds the React client and serves it from FastAPI |
| Operational support | `/health/live`, database-backed `/health/ready`, in-process lifecycle worker, and authenticated manual lifecycle sweep |

Primary evidence: [backend/app/main.py](../backend/app/main.py),
[backend/app/core](../backend/app/core),
[backend/app/modules](../backend/app/modules),
[backend/alembic/versions](../backend/alembic/versions),
[frontend/src](../frontend/src), and
[docker-compose.yml](../docker-compose.yml).

## Existing TDD direction

The existing TDD describes a modular monolith, React/TypeScript frontend,
FastAPI backend, SQLAlchemy, Alembic, Azure SQL, Docker, AKS, Azure Container
Registry, Key Vault, Azure Monitor, Static Web Apps, Managed Redis, Bicep, and
GitHub Actions. Its AKS, ACR, Static Web Apps, and Redis deployment direction
was superseded for development by approved DR-18. It remains historical
context, not the current development target.

## Approved development target

The approved development deployment is one container containing FastAPI and
the built React application, hosted on Azure Container Apps with minimum
replicas 0 and maximum replicas 1. Publish the image to GHCR and use the Azure
SQL free offer under Azure for Students with USD 100 credit. AKS, Redis, ACR,
and Static Web Apps are excluded. Azure SQL uses a SQL login with its password
stored as a Container Apps secret; a one-off Container Apps Job runs migrations
and Admin seed before traffic under DR-19 and DR-20. The complete decision and
consequences are recorded in [ADR-001](./adr/ADR-001-dev-deployment-topology.md).

This decision is development-only. It does not approve production hosting or
service-level performance. With minimum replicas 0, the in-process lifecycle
worker cannot run while the container is scaled to zero; test and document
this limitation before relying on scheduled transitions.

## Design principles for approval

* Preserve the existing React, TypeScript, FastAPI, SQLAlchemy, Alembic,
  SQL Server/Azure SQL, and Gemini choices, subject to approved DR-18
  development topology.
* Keep current implementation facts distinct from target proposals.
* Keep stock and eligibility decisions in the backend; AI output must not
  bypass standard API validation.
* Treat database transactions and authorization as application invariants
  requiring automated verification.
* Do not claim production readiness, service-level attainment, or test
  completion without evidence.
* Implement the approved decisions recorded in [decisions](./decisions.md);
  do not infer production architecture from development approval.

## Known gaps and constraints

The repository now has SQL Server-backed health, registration, login, and
authorization tests; GitHub Actions backend/frontend checks; and a combined
Dockerfile for the FastAPI/React application image. Container Apps resources,
infrastructure-as-code, GHCR publication, and Azure deployment evidence remain
absent. The Admin statistics feature is absent. Recipient recommendation code exists in the
backend but is not connected to the frontend; DR-16 approves completing its
UI subject to DR-14. Donor AI drafting is deferred. See
[requirements traceability](./requirements-traceability.md) and
[deployment architecture](./deployment-architecture.md), and the
[2026-12-15 consistency review](./planning/2026-12-15-consistency-review.md).

Reservation lifecycle implementation now preserves terminal `CANCELLED` and
valid stock-derived `COMPLETED` listing states, rejects Donor cancellation
with active `RESERVED` reservations, applies the 15-minute scheduled-pickup
no-show cutoff, and uses one shared stock and status recalculation helper for
reservation and suspension transitions.
SQL Server-backed integration coverage in
`backend/tests/test_reservation_lifecycle.py` uses separate sessions for
partial-allocation concurrency and verifies cancellation, completion, no-show,
dispute, and suspension transitions. The test fixture creates a unique
`FoodLoopTest_*` database per run and only drops that generated database.
Destructive setup and cleanup require an explicit matching
`TEST_DATABASE_APPROVED_HOST=host:port` approval for a disposable test-only
SQL Server instance; alternate connection overrides are rejected.

PR #5's final head `62cefa5` recorded 44 SQL Server-backed backend tests
passing locally and in GitHub Actions run `49900581665`; backend and frontend
checks passed. PR #6 contains documentation/workflow changes, not lifecycle
implementation or test evidence. These results do not establish Azure
deployment or scale-to-zero acceptance.

A `COMPLETED` listing requires all its portions in `COMPLETED` reservations
and no active `RESERVED` reservations, consistent with the existing stock
calculation and DR-03. No-show processing rejects active reservations on
`COMPLETED` or `CANCELLED` listings with an explicit integrity error before
mutating any reservations. The lifecycle worker logs that error through its
existing exception handler; API calls fail rather than report successful
processing. Repairing corrupt historical data is not an approved business
transition and is not performed automatically.

The terminal-state and active-reservation fixes are verified in PR #5.
Acceptance coverage for reservation-edit and dispute-resolution behavior on
`CANCELLED` listings remains incomplete under AS-09 and BL-CORE-01.

## Approval boundary

This design remains a draft of current facts and approved targets. The
[development plan](./development-plan.md) and [backlog](./backlog.md) order
implementation; approval of a decision does not mean its dependent feature
has been built or verified.
