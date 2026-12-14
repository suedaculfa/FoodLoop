---
title: FoodLoop Deployment Architecture
description: Draft current deployment facts and approved development-only Azure architecture
ms.date: 2026-12-14
---

## Document control

> **Status: DRAFT. DR-18 approves a development-only Azure target; it is not deployed or production-approved.**

## Current deployment evidence

The only tracked container configuration is
[docker-compose.yml](../docker-compose.yml), which defines a SQL Server 2022
development database and a persistent volume. It does not build or run the API
or frontend. No application Dockerfile, Container Apps configuration,
infrastructure template, GitHub Actions workflow, Azure resource, deployment
migration gate, readiness endpoint, or deployment evidence was found.

The frontend API client points to `http://localhost:8000`. Backend settings
load required database and JWT settings from the environment, with `.env`
support. The repository `.gitignore` excludes environment files and permits
`.env.example`, but no tracked example file was found.

## Approved development target

DR-18 and [ADR-001](./adr/ADR-001-dev-deployment-topology.md) approve only a
development environment with:

| Component | Approved development use |
|---|---|
| Azure for Students | USD 100 credit; validate remaining balance and resource limits before provisioning |
| Azure Container Apps | Run one container with minimum replicas 0 and maximum replicas 1 |
| Application image | Include FastAPI and the production React build; FastAPI serves the client from the same origin |
| GHCR | Store the application image |
| Azure SQL free offer | Development database; confirm eligibility, limits, and offer availability before provisioning |
| Excluded services | AKS, Redis, Azure Container Registry, and Azure Static Web Apps |

Do not silently add other Azure services or use production-oriented
infrastructure under this development approval. The previous TDD topology is
historical context. No Azure resource or service-level result is claimed.

## Approved deployment sequence

The [development plan](./development-plan.md) and [backlog](./backlog.md)
sequence the work as follows:

1. Establish backend/frontend tests and CI checks.
2. Build one Docker image containing FastAPI and the React production build.
3. Configure the development Container App, Azure SQL free offer, GHCR
   publishing, secret injection, health checks, and one-origin security.
4. Fix and test approved business-rule behavior.
5. Add and test the Admin distribution-statistics endpoint and UI.
6. Integrate the Recipient AI interface only after DR-14's notice,
   no-prompt-logging, and provider-retention conditions are met.

For development, Container Apps uses minimum replicas 0 and maximum replicas
1. The existing lifecycle worker runs every 60 seconds inside the FastAPI
process. When the app scales to zero, that worker is not running. Therefore
the 60-second cadence is not guaranteed during idle periods; validate this
behavior and retain API-level deadline checks. This development choice does
not define production lifecycle scheduling.

## Secret and origin handling

* Never commit passwords, tokens, connection strings, or other secrets.
* Supply the development Admin password as a strong, unique deployment
  secret. Do not copy its value into this document, the backlog, or logs.
* Serve React and API from one HTTPS origin in development.
* Set the authentication cookie `Secure` and validate request Origin.
* Implement login throttling and CSRF-token validation before production.
  Redis is not part of this approved development topology.

## Deployment acceptance gates

* CI gate: approved backend tests and frontend checks pass before Docker work
  is promoted.
* Image gate: the combined image starts FastAPI and serves the React build
  from the same origin.
* Secret gate: image publication and Container Apps deployment use GHCR and
  do not expose secrets in source, image layers, logs, or workflow output.
* Budget gate: Azure for Students credit and Azure SQL free-offer eligibility
  and limits are confirmed before resource creation.
* Security gate: development Origin validation, HTTPS, `Secure` cookie, and
  external secret injection pass tests. Production additionally requires
  login throttling and CSRF-token controls.
* Health gate: liveness and database readiness match the approved response
  contract.
* Migration gate: migration succeeds before the new application version
  receives traffic; a failed migration blocks rollout.
* Lifecycle gate: the scale-to-zero effect on the in-process worker is
  documented and tested; no fixed background-processing latency is claimed
  while replicas are zero.
* AI release gate: user notice is visible, prompts are not logged, and
  provider data-retention conditions are verified before Recipient AI is
  enabled.

See the Mermaid [deployment diagram](./diagrams/deployment.md),
[security design](./security-design.md), and
[non-functional requirements](./non-functional-requirements.md).

## Production boundary

Production is not approved by DR-18. Before production, DR-10 requires
distributed login throttling and DR-11 requires CSRF-token protection.
Provider retention conditions must be verified before AI publication under
DR-14. Production hosting, identity, monitoring, budget, backup, RPO/RTO,
availability objectives, and lifecycle scheduling require a separate
approved design. The existing BRD/TDD's AKS, Redis, ACR, and Static Web Apps
services are excluded from the approved development architecture and must not
be provisioned for it.
