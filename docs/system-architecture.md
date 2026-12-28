---
title: FoodLoop System Architecture
description: Draft current-state and approved development-target architecture for the FoodLoop modular monolith
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. The development topology and its deployment details are approved under DR-18 through DR-20; it is not deployed or production-approved.**

## Current architecture

FoodLoop currently consists of a React/TypeScript SPA and a FastAPI modular
backend. The backend is organized into authentication, admin, listing,
reservation, organization, and AI modules. Synchronous SQLAlchemy sessions
connect the API to SQL Server. Alembic migrations describe the database
schema. A Gemini client is called by the backend recommendation service.

The frontend dashboard calls the API directly and uses an absolute localhost
base URL. Docker Compose currently defines only a SQL Server service. There
is a combined application Dockerfile that builds React and packages FastAPI,
but Docker Compose does not start the application container and there are no
Azure deployment manifests or cloud resource definitions in the repository.

Evidence: [backend/app/main.py](../backend/app/main.py),
[backend/app/core/database.py](../backend/app/core/database.py),
[backend/app/modules](../backend/app/modules),
[frontend/src/App.tsx](../frontend/src/App.tsx),
[frontend/src/api/client.ts](../frontend/src/api/client.ts),
[frontend/vite.config.ts](../frontend/vite.config.ts),
[Dockerfile](../Dockerfile), and [docker-compose.yml](../docker-compose.yml).

## Approved development target architecture

The approved development topology is documented in
[ADR-001](./adr/ADR-001-dev-deployment-topology.md):

* One Azure Container Apps container runs FastAPI and serves the production
  React build from the same origin.
* The container image is published to GHCR.
* Azure SQL uses the free offer under Azure for Students with USD 100 credit.
* Container Apps is configured for minimum replicas 0 and maximum replicas 1.
* AKS, Redis, ACR, and Static Web Apps are excluded from this development
  topology.
* The existing 60-second in-process lifecycle worker is retained for
  development only. It stops while the app is scaled to zero, so lifecycle
  timing is not guaranteed during idle periods.
* Secrets are injected from deployment configuration, never committed to the
  repository. The development Admin password must be a strong, unique secret.
  Azure SQL uses a SQL login with a Container Apps secret under DR-19; a
  one-off Container Apps Job applies migrations and seeds Admin before traffic
  under DR-20.
* Development uses one origin, a `Secure` cookie, and Origin validation.
  Login throttling and CSRF tokens are production release gates.

The USD 100 credit and Azure SQL free-offer eligibility, limits, and
availability must be confirmed before provisioning. No resource has been
deployed or measured.

## Runtime boundaries

| Component | Current responsibility | Proposed target responsibility |
|---|---|---|
| React SPA | Authentication UI and donor, recipient, and admin dashboards; relative API paths by default | Built into the FastAPI image and served from the same HTTPS origin |
| FastAPI API | Authentication, authorization, listing and reservation operations, admin actions, and recommendation endpoint | Modular monolith on one Container Apps replica maximum; approved API contract and readiness behavior |
| SQL Server/Azure SQL | Persistent organizations, users, listings, and reservations | Durable relational store with approved migrations, backups, and identity configuration; approved data changes include `token_version`, `penalty_exempt`, optional reason codes, and user-block metadata |
| Gemini | Interpret recipient query and rank a bounded set of database candidates | Recipient AI is disabled by default; only eligible open listings, Turkish responses, no provider-bound personal data, and clear fallback; DR-14 notice, no-prompt-logging, and verified provider retention remain release gates |
| Lifecycle worker | One worker task per FastAPI process at 60-second interval | Retained for development; scale-to-zero pauses it; production scheduling is not approved |
| GHCR | No current image registry | Stores the combined development application image |
| Azure services | None configured in the repository | Development only: Container Apps and Azure SQL free offer under the stated student credit |

## Cross-cutting concerns

* Authentication and authorization are backend-enforced. Frontend dashboard
  routing is a navigation aid, not a security boundary.
* Reservation eligibility and stock mutation are backend responsibilities.
  Listing status consistency has known edge cases and requires decision-led
  tests.
* AI recommendations return candidate records, not reservations. Any user
  action must use the normal reservation API. Donor AI drafting is deferred.
* Development uses one origin, a `Secure` cookie, and Origin validation.
  Login throttling and CSRF tokens must be in place before production.
* No secret, including the development Admin password, may be committed.
* Production hosting and lifecycle scheduling are outside the approved
  development architecture.

See the Mermaid [system architecture diagrams](./diagrams/system-architecture.md)
for current and approved development-target views.

## Decisions that constrain the target

DR-01 through DR-33 and DR-35 through DR-40 are approved and recorded in
[decisions](./decisions.md); DR-34 is an owner decision recording the
code-derived Donor permission matrix. The mentor will be informed and may
override it. Approval does not remove implementation, verification, or
production release gates.
