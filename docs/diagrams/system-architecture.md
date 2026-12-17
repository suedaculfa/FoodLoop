---
title: FoodLoop System Architecture Diagrams
description: Mermaid views of the observed current architecture and approved development Azure topology
ms.date: 2026-12-15
---

## Document control

> **Status: DRAFT. The development topology is approved; no cloud resources are deployed.**

## Current architecture

The diagram reflects tracked implementation. Docker Compose currently runs
only SQL Server; the root Dockerfile provides a combined application image,
but Docker Compose does not start the app container and no Azure deployment
exists. The diagram's app components are source-code components.

```mermaid
flowchart LR
    BrowserDev[Browser - local development]
    Vite[Vite development server]
    BrowserImage[Browser - combined image]
    Image[Combined Docker image: FastAPI and React build]
    API[FastAPI modular monolith]
    Health[GET /health/live and GET /health/ready]
    Auth[Auth and organization checks]
    Listings[Listings and reservations]
    Admin[Admin operations]
    AI[Gemini recommendation service]
    DB[(SQL Server)]
    Gemini[Google Gemini API]
    Worker[In-process lifecycle worker]

    BrowserDev --> Vite
    Vite -->|relative /api and /health; proxy defaults to 127.0.0.1:8000| API
    BrowserImage -->|same-origin relative API paths| Image
    Dockerfile[Multi-stage Dockerfile] -->|builds| Image
    Image --> API
    API --> Health
    API --> Auth
    API --> Listings
    API --> Admin
    API --> AI
    Auth --> DB
    Listings --> DB
    Admin --> DB
    Worker --> DB
    AI --> DB
    AI --> Gemini
```

`frontend/src/api/client.ts` defaults `VITE_API_BASE_URL` to an empty string,
so API requests are relative to the browser's current origin. The Vite proxy
target defaults to `http://127.0.0.1:8000` and is configurable with
`FOODLOOP_API_PROXY_TARGET`. FastAPI implements both health routes; readiness
returns 200 when its database query succeeds and 503 on a SQLAlchemy error.

## Approved development target architecture

The target shows the approved development topology from DR-18. It is not a
production architecture. The current worker runs only while the Container
Apps replica is active.

```mermaid
flowchart LR
    User[Recipient, Donor, Admin]
    GHCR[GitHub Container Registry]
    App[One container: FastAPI plus React build]
    ACA[Azure Container Apps<br/>min 0, max 1]
    SQL[(Azure SQL free offer)]
    Worker[In-process lifecycle worker<br/>60 seconds while active]
    Gemini[Google Gemini API<br/>DR-14 release gate]
    Budget[Azure for Students<br/>USD 100 credit]

    User -->|one HTTPS origin| ACA
    GHCR -->|application image| ACA
    ACA --> App
    App --> SQL
    App --> Worker
    Worker --> SQL
    App -->|after user notice and provider checks| Gemini
    Budget -. funds approved dev resources .-> ACA
    Budget -. funds approved dev resources .-> SQL
```

AKS, Redis, ACR, and Static Web Apps are excluded from this development
topology. Scale-to-zero pauses the in-process worker. See
[system architecture](../system-architecture.md),
[deployment architecture](../deployment-architecture.md), and
[decisions](../decisions.md).
