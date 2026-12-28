---
title: FoodLoop Database Design
description: Draft current SQL Server schema, migration history, integrity constraints, and approved data rules
ms.date: 2026-12-16
---

## Document control

> **Status: DRAFT. Database decisions DR-03, DR-08, DR-12, and DR-13 are approved; schema and behavior remain unverified.**

## Current database technology

The models use SQLAlchemy with Microsoft SQL Server types, and the Alembic
configuration is driven by `DATABASE_URL`. Local Compose defines SQL Server
2022. DR-18 approves Azure SQL free offer for development; it is not configured
in the repository. See [backend/app/core/database.py](../backend/app/core/database.py),
[backend/app/core/config.py](../backend/app/core/config.py),
[backend/alembic/env.py](../backend/alembic/env.py), and
[docker-compose.yml](../docker-compose.yml).

## Current entities

### Organizations

`Organizations` stores `organization_id`, name, organization type,
verification status, optional address, contact email, optional reviewer user
ID and review timestamp, and creation timestamp. Organization type is
constrained to `DONOR` or `RECIPIENT`; verification status is constrained to
`PENDING`, `APPROVED`, `REJECTED`, or `SUSPENDED`.

### Users

`Users` stores `user_id`, optional organization ID, full name, unique email,
password hash, role, active flag, and creation timestamp. Role is constrained
to `DONOR`, `RECIPIENT`, or `ADMIN`.

### FoodListings

`FoodListings` stores `listing_id`, donor organization ID, creator user ID,
title, optional description, food category, total portion count, pickup
location, pickup deadline, status, and created/updated timestamps. The schema
requires a positive portion count and constrains status to `OPEN`, `RESERVED`,
`COMPLETED`, `EXPIRED`, or `CANCELLED`.

### Reservations

`Reservations` stores `reservation_id`, listing ID, recipient organization
ID, reserving user ID, reserved portion count, optional scheduled pickup time,
status, confirmation flag and timestamp, reservation/completion/cancellation/
no-show timestamps, and optional dispute status and timestamp. The schema
requires positive reserved portions, constrains reservation status, and
constrains non-null dispute status to `PENDING`, `ACCEPTED`, or `REJECTED`.

Model evidence: [auth/models.py](../backend/app/modules/auth/models.py),
[organizations/models.py](../backend/app/modules/organizations/models.py),
[listings/models.py](../backend/app/modules/listings/models.py), and
[reservations/models.py](../backend/app/modules/reservations/models.py).

## Relationships and indexes

* Each user can reference one organization; organization registration creates
  one initial user in the current flow.
* Each listing references its donor organization and creating user.
* Each reservation references a listing, recipient organization, and user.
* Organization review records reference the reviewing user.
* Current indexes cover organization reviewer, user organization, listing
  status/deadline and ownership, and reservation listing, recipient/time, and
  reserving user.
* The initial migration creates a filtered unique index allowing one active
  reservation per listing. Migration `d4b2a8c1e5f3` drops it to allow partial
  reservations. DR-03 approves partial reservations, bounded by total stock.
  This approval does not add a per-Recipient uniqueness constraint; the current
  route can create separate reservation records while stock remains available.

See the Mermaid [database diagram](./diagrams/database-design.md).

## Migration history

| Revision | Change |
|---|---|
| `b2ed8e227101` | Initial Organizations, Users, FoodListings, and Reservations schema |
| `c3a1f0d9b7e2` | Reservation portions, scheduled pickup and confirmation columns |
| `d4b2a8c1e5f3` | Remove the single-active-reservation filtered unique index |
| `e5c9d7a3f1b6` | Add no-show dispute status and timestamp |

Migration files are under [backend/alembic/versions](../backend/alembic/versions).
No automated migration test or Azure migration job was found.

## Approved data rules and remaining technical gaps

* Stock is calculated from total listing portions minus `RESERVED` and
  `COMPLETED` reservation portions in application code. A cross-row database
  constraint does not enforce this total.
* `lock_listing` applies SQL Server update/row-lock hints in reservation and
  listing flows. Concurrency behavior has no automated test evidence.
* DR-12 makes `CANCELLED` terminal for ordinary reservation and lifecycle
  operations. Source recalculation paths must be corrected and tested so they
  cannot reopen a cancelled listing.
* Under DR-13, a Donor cannot cancel a listing while any active `RESERVED`
  reservation exists. Donor suspension remains a separate administrative
  flow that cancels affected reservations.
* DR-08 approves the existing no-show and dispute policy; reservation
  timestamps and dispute status fields already represent its current data.
  Automated policy verification remains outstanding.
* No structured ingredient, cuisine, allergen, food-safety, or dietary fields
  are present. Under DR-09, AI may use only Donor-written information and
  must not infer allergens or food-safety facts.
* Retention, deletion, audit-history, backup, RPO, and RTO requirements are
  not specified sufficiently for a final production data policy.

## Proposed design boundary

DR-01 through DR-18 do not by themselves require a new column. Changes to
listing cancellation, terminal-state behavior, and aggregate statistics should
be implemented and tested against the existing schema first.

Open backlog work can require schema changes, each needing a design,
migration tests (BL-DB-01), a rollback or recovery approach, and human
approval before implementation:

* BL-CORE-04 persists the Admin moderation reason; the organization and user
  tables have no column for it.
* BL-AUDIT-01 records an Admin audit trail; this needs new storage, and event
  detail and retention need human approval.
* BL-PERF-02 may propose an index on reservation status after measurement.
* DR-21, if a constrained category list is chosen, may need a column or data
  migration for legacy category values.

No migration is approved or implied by this section.
