---
title: FoodLoop API Design
description: Draft current FastAPI contract, authorization boundaries, request patterns, and documented API discrepancies
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. DR-01, DR-07, DR-19 through DR-33, and DR-35 through DR-40 approve applicable route behavior; DR-34 is an owner decision recording the code-derived Donor permissions. Implementation verification remains outstanding.**

## Contract source

The current routes, methods, schemas, and FastAPI error behavior in source are
the approved API baseline under DR-07. The older TDD endpoint table is not
the canonical contract. FastAPI's generated OpenAPI schema must be captured
and tested before the contract is considered verified.

## Current endpoints

All `/api/v1` routes use the FastAPI application in
[backend/app/main.py](../backend/app/main.py). Protected operations use the
cookie-based current-user dependency and role/organization checks described
in [security design](./security-design.md).

| Method | Path | Access | Observed purpose |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | Create organization and initial user |
| POST | `/api/v1/auth/login` | Public | Validate credentials and set access cookie |
| POST | `/api/v1/auth/logout` | Authenticated | Clear access cookie |
| GET | `/api/v1/users/me` | Authenticated | Return user and organization profile |
| POST | `/api/v1/listings` | Approved Donor | Create listing |
| GET | `/api/v1/listings` | Approved Recipient | Browse active listings with pagination and category/location filters |
| GET | `/api/v1/listings/me` | Approved Donor | List own organization's listings with pagination and optional status |
| GET | `/api/v1/listings/{listing_id}` | Approved organization user | View an owned listing or an available/listed reservation detail |
| PATCH | `/api/v1/listings/{listing_id}` | Approved owning Donor | Update an eligible listing |
| DELETE | `/api/v1/listings/{listing_id}` | Approved owning Donor | Soft-cancel an eligible listing |
| POST | `/api/v1/reservations` | Approved Recipient | Reserve portions and schedule pickup |
| GET | `/api/v1/reservations/me` | Approved Recipient | List own organization's reservations with pagination and optional status |
| PATCH | `/api/v1/reservations/{reservation_id}` | Approved Recipient | Edit own active reservation |
| POST | `/api/v1/reservations/{reservation_id}/confirm` | Approved owning Donor | Confirm reservation |
| POST | `/api/v1/reservations/{reservation_id}/cancel` | Approved owning Recipient | Cancel reservation |
| POST | `/api/v1/reservations/{reservation_id}/complete` | Approved owning Donor | Mark pickup complete under DR-01 |
| GET | `/api/v1/reservations/me/penalty` | Approved Recipient | Return reservation restriction end |
| GET | `/api/v1/reservations/disputes` | Approved Donor | List pending disputes for own listings |
| POST | `/api/v1/reservations/{reservation_id}/dispute` | Approved owning Recipient | Open no-show dispute |
| POST | `/api/v1/reservations/{reservation_id}/dispute/resolve` | Approved owning Donor | Resolve pending dispute |
| GET | `/api/v1/admin/organizations` | Admin | List organizations with optional status filter |
| PATCH | `/api/v1/admin/organizations/{organization_id}/approve` | Admin | Approve pending organization |
| PATCH | `/api/v1/admin/organizations/{organization_id}/reject` | Admin | Reject pending organization |
| PATCH | `/api/v1/admin/organizations/{organization_id}/suspend` | Admin | Suspend approved organization and update active records |
| PATCH | `/api/v1/admin/organizations/{organization_id}/reinstate` | Admin | Reinstate suspended organization |
| PATCH | `/api/v1/admin/users/{user_id}/block` | Admin | Block user |
| PATCH | `/api/v1/admin/users/{user_id}/unblock` | Admin | Unblock user |
| POST | `/api/v1/admin/maintenance/sweep` | Admin | Run lifecycle sweep and return counts |
| GET | `/api/v1/admin/statistics` | Admin | Planned MVP endpoint; total portions in `COMPLETED` reservations |
| GET | `/health/live` | Public | Report process liveness |
| GET | `/health/ready` | Public | Implemented database readiness check; HTTP 200 reachable, HTTP 503 unavailable |
| POST | `/api/v1/ai/recommendations` | Approved Recipient | Interpret request and return ranked database candidates |

Route evidence: [auth/router.py](../backend/app/modules/auth/router.py),
[listings/router.py](../backend/app/modules/listings/router.py),
[reservations/router.py](../backend/app/modules/reservations/router.py),
[admin/router.py](../backend/app/modules/admin/router.py),
[ai/router.py](../backend/app/modules/ai/router.py), and
[main.py](../backend/app/main.py).

## Request and response conventions

* JSON bodies are validated with Pydantic schemas.
* Listing deadlines and scheduled pickup timestamps must include timezone
  information and are normalized to UTC.
* Listing and reservation list responses include `data`, `page`, `page_size`,
  and `total_records`.
* DR-24 requires the reservation cancellation endpoint to reject requests
  after the approved cutoff. DR-29 requires the UI to disable Reserve if the
  penalty lookup fails; this is a client behavior, not a new route.
* DR-21 requires server validation of food categories against the approved
  fixed list.
* DR-30 makes confirmation informational and idempotent and adds optional
  no-show/dispute reason codes. DR-35 requires server-side invalidation of
  older JWT sessions after logout or Admin block.
* DR-36 keeps Recipient AI disabled by default, excludes personal data from
  provider requests, and limits results to eligible open listings. Turkish
  responses and clear no-result/error fallback are required before enabling
  the endpoint.
* Common failures use current FastAPI HTTP errors and validation responses.
  DR-07 does not introduce the TDD's proposed uniform
  `{error: {code, message, details, request_id}}` envelope.
* `/api/v1/admin/statistics` is an approved requirement but is not implemented
  yet.
* `/health/ready` is implemented and covered by SQL Server-backed database
  success and failure tests.
* Under DR-13, deleting an eligible Donor listing must return a conflict when
  the listing has any active `RESERVED` reservation.

## Contract alignment and implementation gaps

* The TDD describes `GET /api/v1/reservations`; the approved contract is
  `GET /api/v1/reservations/me`.
* The TDD describes PATCH cancellation/completion routes; the approved
  contract uses POST action routes.
* The source adds reservation edit, confirmation, dispute, penalty, and
  manual-sweep routes not represented in the original TDD endpoint overview.
* The current completion route requires the owning Donor, as approved by
  DR-01.
* The API must implement the approved DR-13 active-reservation cancellation
  guard and the planned statistics endpoint.

## Verification

The current SQL Server-backed suite contains 44 tests. PR #5's final head
`62cefa5` passed the backend and frontend checks in Actions run `49900581665`.
The suite includes auth, health/readiness, SPA-serving, Admin-seed, and
reservation-lifecycle cases. API-wide OpenAPI contract tests, the full
role/organization authorization matrix, and other business-transition tests
remain open under [the backlog](./backlog.md). The suite count does not mean
every documented route or requirement has been acceptance-tested.
