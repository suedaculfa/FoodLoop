---
title: FoodLoop Deployment Diagram
description: Mermaid diagram of the approved development-only Azure deployment topology
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. DR-18 through DR-20 approve the development topology, SQL authentication, and migration/seed Job; deployment is not implemented.**

## Approved development deployment

The diagram reflects the development-only target. It does not show production
services and is not implemented. The repository has a combined Dockerfile,
GitHub Actions, and local Docker/SQL Server evidence, but no GHCR publication
or Azure deployment configuration. Azure for Students credit and Azure SQL
free-offer availability must be verified before provisioning.

```mermaid
flowchart TB
    Source[GitHub source]
    CI[GitHub Actions<br/>backend tests, frontend lint and build]
    Release[Planned release workflow<br/>not in current CI]
    Image[One image<br/>FastAPI and React build]
    GHCR[GHCR]
    ACA[Azure Container Apps<br/>min replicas 0, max 1]
    SQL[(Azure SQL free offer<br/>SQL login)]
    Secrets[Container Apps secrets<br/>SQL password and ADMIN_PASSWORD]
    Job[One-off Container Apps Job<br/>migrations and Admin seed]
    User[Browser users]
    Worker[In-process worker<br/>60 seconds while active]
    Gemini[Google Gemini API<br/>AI disabled by default; enable after DR-14 and DR-36 gates]
    Credit[Azure for Students<br/>USD 100 credit]

    Source --> CI
    CI -->|checks pass| Release
    Release -->|build image| Image
    Image -->|publish| GHCR
    GHCR -->|deploy after migration gate| ACA
    Secrets --> ACA
    Secrets --> Job
    Job -->|complete before traffic| SQL
    Job -. migration/seed gate .-> ACA
    User -->|one HTTPS origin| ACA
    ACA --> SQL
    ACA --> Worker
    Worker --> SQL
    ACA -->|after notice and provider verification| Gemini
    Credit -. dev budget .-> ACA
    Credit -. dev budget .-> SQL
```

The worker pauses when the app is scaled to zero. AKS, Redis, ACR, and Static
Web Apps are excluded from the approved development topology. Approval and
implementation gates are described in
[deployment architecture](../deployment-architecture.md).

The current GitHub Actions workflow runs backend tests and frontend lint/build
only. Docker image build, GHCR publication, Container Apps deployment, and
health-probe configuration remain planned. FastAPI already implements
`/health/live` and database-backed `/health/ready`; deployment probe wiring
has not been verified.
