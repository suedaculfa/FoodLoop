---
title: FoodLoop Database Diagram
description: Mermaid ER diagram of the currently modeled SQL Server entities and relationships
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. The diagram shows current ORM models; approved schema changes remain unimplemented.**

## Current entity relationship diagram

This diagram summarizes the ORM models and migrations. DR-03 approves several
partial reservations per listing, bounded by total stock. No additional
per-Recipient uniqueness rule is introduced.

```mermaid
erDiagram
    ORGANIZATIONS {
        bigint organization_id PK
        nvarchar name
        varchar organization_type
        varchar verification_status
        nvarchar address
        nvarchar contact_email
        bigint reviewed_by_user_id FK
        datetimeoffset reviewed_at
        datetimeoffset created_at
    }

    USERS {
        bigint user_id PK
        bigint organization_id FK
        nvarchar full_name
        nvarchar email UK
        nvarchar password_hash
        varchar role
        bit is_active
        datetimeoffset created_at
    }

    FOOD_LISTINGS {
        bigint listing_id PK
        bigint donor_organization_id FK
        bigint created_by_user_id FK
        nvarchar title
        nvarchar description
        nvarchar food_category
        int portion_count
        nvarchar pickup_location
        datetimeoffset pickup_deadline
        varchar status
        datetimeoffset created_at
        datetimeoffset updated_at
    }

    RESERVATIONS {
        bigint reservation_id PK
        bigint listing_id FK
        bigint recipient_organization_id FK
        bigint reserved_by_user_id FK
        int reserved_portions
        datetimeoffset scheduled_pickup_at
        varchar status
        bit is_confirmed
        datetimeoffset confirmed_at
        datetimeoffset reserved_at
        datetimeoffset completed_at
        datetimeoffset cancelled_at
        datetimeoffset no_show_at
        varchar dispute_status
        datetimeoffset disputed_at
    }

    ORGANIZATIONS o|--o{ USERS : has
    USERS o|--o{ ORGANIZATIONS : reviews
    ORGANIZATIONS ||--o{ FOOD_LISTINGS : donates
    USERS ||--o{ FOOD_LISTINGS : creates
    FOOD_LISTINGS ||--o{ RESERVATIONS : receives
    ORGANIZATIONS ||--o{ RESERVATIONS : receives
    USERS ||--o{ RESERVATIONS : creates
```

The cardinality in the diagram reflects foreign-key relationships and
historical reservation records. Application logic must enforce total stock,
preserve `CANCELLED` as terminal, and reject Donor listing cancellation while
active reservations exist. Food safety and allergen data remain Donor-written
text, not structured or AI-inferred facts. See
[database design](../database-design.md) and [decisions](../decisions.md).

Approved future schema changes not yet represented here are `token_version`
on Users (DR-35), `penalty_exempt` on Reservations (DR-23), optional no-show
and dispute reason codes (DR-30), and user-block reason, acting Admin, and
action time (DR-33). DR-21's fixed category list also requires server-side
validation. These are implementation gaps, not existing columns or constraints.
