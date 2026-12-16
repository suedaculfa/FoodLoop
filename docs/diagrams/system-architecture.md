---
title: FoodLoop System Architecture Diagrams
description: Mermaid views of the observed current architecture and approved development Azure topology
ms.date: 2026-12-14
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
    Browser[Browser]
    UI[React and TypeScript SPA]
    API[FastAPI modular monolith]
    Auth[Auth and organization checks]
    Listings[Listings and reservations]
    Admin[Admin operations]
    AI[Gemini recommendation service]
    DB[(SQL Server)]
    Gemini[Google Gemini API]
    Worker[In-process lifecycle worker]

    Browser --> UI
    UI -->|HTTP localhost API client| API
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
