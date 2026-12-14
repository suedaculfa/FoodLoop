---
title: FoodLoop AI Recommendation Sequence
description: Mermaid sequence diagram for approved Recipient AI recommendations and the DR-14 release gates
ms.date: 2026-12-14
---

## Document control

> **Status: DRAFT. Recipient AI is approved for MVP subject to DR-14 release gates; the frontend is not implemented.**

## Approved Recipient recommendation sequence

The backend route exists, but the approved Recipient interface and DR-14
release controls are not implemented. Do not enable the user flow until
provider data-retention conditions have been verified and accepted.

```mermaid
sequenceDiagram
    actor Recipient
    participant UI as Recipient AI UI
    participant API as FastAPI AI Route
    participant Auth as Approved Recipient Check
    participant Intent as Recommendation Service
    participant Gemini as Google Gemini API
    participant Match as Listing Match Service
    participant DB as SQL Server

    Recipient->>UI: Start AI recommendation
    UI-->>Recipient: Show AI processing notice
    Recipient->>UI: Submit query after notice
    UI->>API: POST /api/v1/ai/recommendations
    API->>Auth: Validate cookie, role, active user, approved organization
    Auth-->>API: Authorized
    API->>Intent: Analyze request text
    Intent->>Gemini: Extract criteria (English output requested)
    Gemini-->>Intent: Structured criteria
    Intent-->>API: Validated intent
    API->>DB: Select open, unexpired candidates
    DB-->>API: Bounded candidate set
    API->>DB: Calculate committed portions
    DB-->>API: Reservation totals
    API->>Match: Rank eligible candidates
    Match->>Gemini: Query and listing candidate fields
    Gemini-->>Match: Candidate listing IDs
    Match-->>API: IDs constrained to candidate records
    API-->>UI: Interpreted criteria and recommendation records
    UI-->>Recipient: Show eligible results or no-results state
    Recipient->>UI: Select a recommended listing
    UI->>API: Use normal reservation endpoint
    API->>DB: Revalidate stock, status, and pickup deadline
    DB-->>API: Reservation outcome
    API-->>UI: Reservation response
    Note over UI,Gemini: Do not log prompts; enable only after provider retention conditions are verified
```

If Gemini ranking fails, the current backend attempts a keyword fallback. If
request interpretation fails, the route returns an error. The user-facing
fallback and automated acceptance tests remain outstanding. Donor-written
information is the only permitted food evidence; allergen inference is
prohibited. Donor AI drafting is deferred. See [security design](../security-design.md),
[functional requirements](../functional-requirements.md), and
[decisions](../decisions.md).
