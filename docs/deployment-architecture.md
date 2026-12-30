---
title: FoodLoop Deployment Architecture
description: Draft current deployment facts and approved development-only Azure architecture
ms.date: 2026-12-30
---

## Document control

> **Status: DRAFT. DR-18 through DR-20 approve a development-only Azure target and its SQL authentication and migration/seed method; it is not deployed or production-approved.**

## Current deployment evidence

The local SQL Server configuration in
[docker-compose.yml](../docker-compose.yml) defines a SQL Server 2022
development database and a persistent volume. The root
[Dockerfile](../Dockerfile) builds the React production assets and packages
them with FastAPI in one image. FastAPI serves both from the same origin; the
image can be run locally with SQL Server but is not deployed to Azure.
Container Apps configuration, infrastructure templates, Azure resources,
Container Apps Job automation, and Azure deployment evidence remain absent.
The app exposes `/health/live` and the database-backed `/health/ready`
endpoint, with SQL Server-backed tests for database success and failure.

The frontend API client uses a relative API path by default, with an optional
`VITE_API_BASE_URL` override. The Vite development server proxies `/api` and
`/health` to the backend at `http://127.0.0.1:8000` by default; configure
`FOODLOOP_API_PROXY_TARGET` to use another local backend address. Backend
database and JWT settings are injected at runtime; `.dockerignore` excludes
environment files from the build context. Set `APP_ORIGIN` to the exact
frontend origin for both local development and deployment; `COOKIE_SECURE`
defaults to `true`.

GitHub Actions runs the 44-test SQL Server-backed backend suite and frontend
lint and build checks; the final PR #5 head `62cefa5` passed these checks in
run `49900581665`. PR #6 contains documentation/workflow changes, not
application implementation or test evidence. A build-only image job has been
added under BL-CI-03. For PR #15 commit
`ef849483cae6d5bd61c47f9fcb541d0aba116b1d`, the PR-triggered
[frontend lint/build](https://github.com/suedaculfa/FoodLoop/actions/runs/52743618709/job/163242742685),
[SQL Server backend tests](https://github.com/suedaculfa/FoodLoop/actions/runs/52743618709/job/163242742659),
and [Docker image build](https://github.com/suedaculfa/FoodLoop/actions/runs/52743618709/job/163242742356)
all passed. The frontend job did not run Vitest. CI does not publish the image
or deploy. A main-based isolated worktree at base `713ef56` with the BL-CI-03
changes built locally without `backend/public`, and the image contains
`/app/public/index.html`; runtime behavior was not verified. Local Compose
reads its SQL Server password from an untracked environment file under
BL-SEC-04. Azure SQL deployment credentials must use the separate DR-19
Container Apps secret.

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
| Azure SQL authentication | SQL login; store its password as a Container Apps secret (DR-19) |
| Migrations and Admin seed | Run as a one-off Container Apps Job before the new revision receives traffic (DR-20) |
| Excluded services | AKS, Redis, Azure Container Registry, and Azure Static Web Apps |

Do not silently add other Azure services or use production-oriented
infrastructure under this development approval. The previous TDD topology is
historical context. No Azure resource or service-level result is claimed.

## Approved deployment sequence

The accepted [ADR-001](./adr/ADR-001-dev-deployment-topology.md) records the
following sequence. **Decision Required:** The proposed BL-CORE-01 local-work
exception is not stated in ADR-001 and is not approved; see the
[backlog](./backlog.md). BL-CORE-02 retains BL-DEV-DEPLOY-01.

1. Establish backend/frontend tests and CI checks.
2. Build one Docker image containing FastAPI and the React production build.
3. Configure the development Container App, Azure SQL free offer, GHCR
   publishing, secret injection, health checks, and one-origin security.
4. Fix and test approved business-rule behavior.
5. Add and test the Admin distribution-statistics endpoint and UI.
6. Integrate the Recipient AI interface only after DR-14's notice,
   no-prompt-logging, and provider-retention conditions are met.

For development, Container Apps uses minimum replicas 0 and maximum replicas
one. The existing lifecycle worker runs every 60 seconds inside the FastAPI
process. When the app scales to zero, that worker is not running. Therefore
the 60-second cadence is not guaranteed during idle periods; validate this
behavior and retain API-level deadline checks. This development choice does
not define production lifecycle scheduling.

## Secret and origin handling

* Never commit passwords, tokens, connection strings, or other secrets.
* Local Compose reads its SQL Server password from an environment-supplied
  value; do not reuse it for Azure SQL or deployment. The development Azure
  SQL login password must be stored as a Container Apps secret under DR-19.
* Supply the development Admin password as a strong, unique deployment
  secret. Do not copy its value into this document, the backlog, or logs.
  Run `python seed_admin.py` in the one-off Container Apps Job with
  `ADMIN_PASSWORD` injected as a secret. The seeder requires at least 16
  characters and does not print the password.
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
* Migration gate: the Container Apps Job runs migrations and Admin seed before
  the new application version receives traffic; a failed migration blocks
  rollout.
* Lifecycle gate: the scale-to-zero effect on the in-process worker is
  documented and tested; no fixed background-processing latency is claimed
  while replicas are zero.
* AI release gate: AI is disabled by default; no personal data reaches the
  provider; Turkish responses, eligible/open listings, and clear no-result
  or error fallback are implemented; user notice is visible, prompts are not
  logged, and provider data-retention conditions are verified before
  Recipient AI is enabled under DR-14 and DR-36.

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
