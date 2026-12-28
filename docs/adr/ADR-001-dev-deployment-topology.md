---
title: ADR-001 Development Deployment Topology
description: Approved development-only Azure architecture for FoodLoop using a combined application container
ms.date: 2026-12-28
---

## Status

Accepted on 2026-12-14 by human approval recorded in
[decisions](../decisions.md) as DR-18.
The development SQL authentication and migration/seed execution details were
approved on 2026-12-28 under DR-19 and DR-20.

## Context

The existing TDD proposed Azure Kubernetes Service, Azure Container Registry,
Azure Static Web Apps, and Azure Managed Redis. The repository does not yet
contain a cloud deployment or infrastructure configuration. It does contain a
root Dockerfile that builds the React assets and packages FastAPI and the SPA
in one image. The approved scope is a development environment constrained
to Azure for Students credit of USD 100. This ADR records the development
topology only; it does not select a production architecture.

## Decision

For development:

* Package FastAPI and the production React build in one container image.
  FastAPI serves the React client so browser and API requests use one origin.
* Publish the image to GitHub Container Registry (GHCR).
* Run the image in Azure Container Apps with minimum replicas 0 and maximum
  replicas 1.
* Use the Azure SQL free offer under Azure for Students, subject to confirming
  eligibility, offer availability, quotas, and budget before provisioning.
* Authenticate to Azure SQL with a SQL login whose password is stored as a
  Container Apps secret (DR-19).
* Run migrations and the development Admin seed in a one-off Container Apps
  Job before the new revision receives traffic (DR-20). Supply
  `ADMIN_PASSWORD` as a secret.
* Do not use AKS, Redis, Azure Container Registry, or Azure Static Web Apps.
* Inject secrets through deployment configuration. Never put secrets,
  including the strong unique development Admin password, in source control,
  image layers, logs, or documentation.
* Use HTTPS, a `Secure` cookie, one application origin, and Origin validation
  in the development deployment.
* Keep the existing 60-second in-process lifecycle worker for development.
  Login throttling and CSRF-token protection are mandatory before production.

The existing TDD names Bicep for infrastructure. Retain Bicep as the
infrastructure-as-code candidate if it supports this topology within the
approved scope; do not use it to provision excluded services.

## Alternatives considered

| Alternative | Reason not selected for development |
|---|---|
| AKS, ACR, Static Web Apps, Azure SQL, Redis | Higher service and operational scope than the approved USD 100 development envelope; AKS, ACR, Static Web Apps, and Redis are explicitly excluded |
| Separate frontend and API hosting | Requires cross-origin cookie/CORS configuration and additional deployment components; the approved topology uses one origin and one image |
| Local-only development | Does not validate the approved Azure development path |

## Consequences

### Positive

* One image and one application origin reduce the number of development
  deployment components.
* GHCR avoids provisioning Azure Container Registry.
* Azure SQL retains compatibility with the current SQL Server data model.
* A single-replica maximum avoids multiple in-process workers in the approved
  development environment.

### Constraints and risks

* Minimum replicas 0 means the in-process lifecycle worker does not run while
  the app is scaled to zero. A 60-second lifecycle execution cadence is not
  guaranteed during idle periods. API-level deadline checks remain necessary.
* One replica is a development choice and provides no production availability
  or horizontal-scaling commitment.
* Azure SQL free-offer eligibility, capacity, and current availability must be
  checked before provisioning. USD 100 is a credit limit, not a measured cost
  estimate.
* React static-file serving, SPA fallback, the pre-traffic migration/seed
  Job, Container Apps secrets, image publication, and readiness behavior
  require implementation and testing.
* Production hosting, rate limiting, CSRF-token protection, identity,
  monitoring, backup, recovery objectives, and lifecycle scheduling are not
  decided by this ADR.

## Implementation sequence

Follow the approved sequence in
[development plan](../development-plan.md): test and CI foundation, combined
Docker image, development deployment, approved business-rule corrections,
Admin statistics, then Recipient AI UI. Recipient AI remains blocked from
publication until the DR-14 notice, no-prompt-logging, and provider
data-retention conditions are met.

## References

* [DR-18](../decisions.md)
* [DR-19](../decisions.md)
* [DR-20](../decisions.md)
* [Development deployment architecture](../deployment-architecture.md)
* [Implementation backlog](../backlog.md)
