---
title: FoodLoop Technical Design
description: Draft technical design separating the observed FoodLoop implementation from the approved development Azure target
ms.date: 2026-12-15
---

## Document control

> **Status: DRAFT. DR-01 through DR-18 have human approval; application and deployment work remains unimplemented unless noted.**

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
and Static Web Apps are excluded. The complete decision and consequences are
recorded in [ADR-001](./adr/ADR-001-dev-deployment-topology.md).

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

The repository has 16 SQL Server-backed tests for authentication, health and
readiness, SPA serving, and Admin seeding. GitHub Actions runs the backend
suite and frontend lint/build, with no deploy job. The multi-stage Dockerfile
builds the React production assets into the FastAPI image. Local Docker and
migration smoke checks have passed. Container Apps resources,
infrastructure-as-code, GHCR publication, and Azure deployment evidence
remain absent. API-level role/business-rule, migration-upgrade, OpenAPI
contract, and frontend interaction coverage remain incomplete. The Admin
statistics feature is absent. Recipient recommendation code exists in the
backend but is not connected to the frontend; DR-16 approves completing its
UI subject to DR-14. Donor AI drafting is deferred. See
[requirements traceability](./requirements-traceability.md) and
[deployment architecture](./deployment-architecture.md), and the
[2026-12-15 consistency review](./planning/2026-12-15-consistency-review.md).

## Approval boundary

This design remains a draft of current facts and approved targets. The
[development plan](./development-plan.md) and [backlog](./backlog.md) order
implementation; approval of a decision does not mean its dependent feature
has been built or verified.
