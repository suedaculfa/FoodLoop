---
title: FoodLoop Functional Requirements
description: Draft functional requirements, implementation status, acceptance outcomes, and approved FoodLoop policies
ms.date: 2026-12-17
---

## Document control

> **Status: DRAFT. Decisions DR-01 through DR-18 are approved; implementation evidence is tracked separately.**

This draft uses the existing requirement identifiers from the working
Functional Requirements Specification (FRS) where available. It records
observed code separately from approval and test verification. The historical
BRD and Technical Design are combined in the
[archived design document](<./archive/FoodLoop – Food Waste Redistribution Platform (1).docx>).
The historical [FRS](<./archive/FoodLoop_Functional_Requirements_Specification.docx>)
is preserved in the archive; see its [supersession note](./archive/README.md).

The terms below describe implementation evidence, not release readiness:

| Status | Meaning |
|---|---|
| Implemented | Matching behavior was observed in source code. No test result is implied. |
| Partially implemented | Some code exists, but behavior is incomplete, inconsistent, or awaits an implementation or deployment gate. |
| Missing | No matching implementation was found in the repository. |
| Approved, not implemented | The requirement is approved, but no matching implementation was found. |
| Deferred | The requirement is explicitly outside the current MVP implementation scope. |
| Proposed | The FRS identifies a future capability that has not been approved. |

The latest recorded SQL Server-backed suite contains 44 tests from the merged
PR #5 baseline, but covers only a subset of these requirements. PR #5 contains
the lifecycle implementation and test evidence; PR #6 contains documentation
changes. Test evidence and remaining verification gaps are recorded in
[requirements traceability](./requirements-traceability.md).

## Authentication and user access

| ID | Requirement and acceptance outcome | Status |
|---|---|---|
| FR-AUTH-01 | Register a Donor or Recipient organization with its initial user; both records are created together. | Implemented |
| FR-AUTH-02 | Assign every newly registered organization `PENDING`; protected organization operations remain unavailable until approval. | Implemented |
| FR-AUTH-03 | Create one initial user account per new organization for the MVP. | Implemented |
| FR-AUTH-04 | Validate, trim, and lowercase registration email before storing it. | Implemented |
| FR-AUTH-05 | Require a valid organization name and address for Donor registration. | Implemented |
| FR-AUTH-06 | Authenticate with email and password; invalid credentials receive an authentication failure. | Implemented |
| FR-AUTH-07 | Deny login and protected operations to inactive users. | Implemented |
| FR-AUTH-08 | Deliver the JWT access token in an HttpOnly cookie and enforce its configured expiry. | Partially implemented: secure-cookie and cross-site behavior require deployment configuration and DR-11 |
| FR-AUTH-09 | An authenticated user can log out and subsequent protected requests reject the cleared session. | Implemented |
| FR-AUTH-10 | Return the current user's identity, role, active state, and organization details to the client. | Implemented |
| FR-AUTH-11 | Restrict protected operations to authorized roles and organization ownership. | Implemented |
| FR-AUTH-12 | Permit organization-specific operations only for active users of an `APPROVED` organization. | Implemented |
| FR-AUTH-13 | Route authenticated users to the dashboard for their role and unauthenticated users to login. | Implemented |
| FR-AUTH-14 | Reject registration passwords shorter than eight characters. | Implemented |
| FR-AUTH-15 | Reject registration full names shorter than two characters. | Implemented |
| FR-AUTH-16 | Reject a registration email already in use. | Implemented |
| FR-AUTH-17 | Use the user's full name as the organization name when a Recipient omits one. | Implemented |
| FR-AUTH-18 | Use the login email as organization contact email when no contact email is provided. | Implemented |

## Donor functions

| ID | Requirement and acceptance outcome | Status |
|---|---|---|
| FR-DON-01 | An approved Donor creates a listing with title, optional description, category, portions, pickup location, and future deadline. | Implemented |
| FR-DON-02 | A Donor updates only its own `OPEN` listing before its deadline; other states and owners are rejected. | Implemented |
| FR-DON-03 | A Donor cancels only its own eligible listing and retains its record. Reject cancellation while any active `RESERVED` reservation exists. | Implemented; PR #5 SQL Server-backed lifecycle tests verify active-reservation rejection |
| FR-DON-04 | Require a listing title of 2 to 200 characters. | Implemented |
| FR-DON-05 | Reject a portion-count reduction below portions already reserved or completed. | Implemented |
| FR-DON-06 | Retrieve the Donor organization's listings with status filtering and pagination. | Implemented in API; dashboard requests only the first 50 records |
| FR-DON-07 | View details for a listing owned by the Donor organization. | Implemented |
| FR-DON-08 | The owning Donor confirms a `RESERVED` reservation. | Implemented |
| FR-DON-09 | The owning Donor marks an eligible reservation `COMPLETED`. | Implemented; SQL Server-backed lifecycle tests cover Donor completion and stock-derived listing completion, including rejection of a non-owning Donor. A Recipient-role rejection is not specifically verified |
| FR-DON-10 | The owning Donor retrieves pending no-show disputes for its listings. | Implemented in source; automated test evidence is absent |
| FR-DON-11 | The owning Donor resolves a pending dispute. If the Recipient received the food and portions remain allocable, mark the dispute accepted and reservation `COMPLETED`; otherwise reject it and leave the reservation `NO_SHOW`. | Implemented; SQL Server-backed tests cover accepted and rejected dispute resolution. The 24-hour dispute-window boundary remains unverified |
| FR-DON-12 | Require a food category of 2 to 100 characters. | Implemented |
| FR-DON-13 | Require a pickup location of 2 to 500 characters. | Implemented |
| FR-DON-14 | Require a positive portion count. | Implemented |
| FR-DON-15 | Require a timezone-aware future pickup deadline and normalize it to UTC. | Implemented |

## Recipient functions

| ID | Requirement and acceptance outcome | Status |
|---|---|---|
| FR-REC-01 | Approved Recipients browse `OPEN` listings whose deadlines are in the future. | Implemented in API; dashboard has a fixed first-page limit |
| FR-REC-02 | An approved Recipient reserves a positive number of portions and selects a valid pickup time. Multiple partial reservations are allowed; total reserved plus completed portions must not exceed listing stock. | Implemented; separate-session SQL Server concurrency test evidence exists |
| FR-REC-03 | A Recipient cancels only its own active reservation and inventory is recalculated without reopening a `CANCELLED` listing. | Implemented; terminal-state SQL Server-backed test evidence exists |
| FR-REC-04 | Filter available listings by category and location with consistent results in API and UI. | Partially implemented; API category matching and UI category matching differ |
| FR-REC-05 | View an available listing or a listing on which the Recipient organization has a reservation. | Implemented |
| FR-REC-06 | Listing responses report total, available, reserved, and completed portions accurately. | Implemented in code; not covered by automated tests |
| FR-REC-07 | Reject reservations for nonexistent, non-`OPEN`, or expired listings. | Implemented |
| FR-REC-08 | Reject a Recipient reservation against its own organization's listing. | Implemented |
| FR-REC-09 | Reject requests for more portions than are available, including concurrent attempts, while permitting partial reservations. | Implemented; a SQL Server-backed separate-session concurrency test verifies partial allocations do not exceed stock |
| FR-REC-10 | Reject a scheduled pickup that is not in the future or is later than the listing deadline. | Implemented |
| FR-REC-11 | Retrieve organization reservations with status filtering and pagination. | Implemented in API; dashboard requests only the first 50 records |
| FR-REC-12 | Edit the portion count of the organization's active reservation before the listing deadline without changing a terminal `CANCELLED` listing. | Implemented in source; tests cover stock-safe reservation edits and terminal-state preservation in cancellation and lifecycle paths. Editing against a `CANCELLED` listing is not specifically tested |
| FR-REC-13 | Retrieve the organization's reservation restriction end time, or null when unrestricted. Three countable no-shows within a rolling 30-day window cause a three-day block; each later qualifying no-show restarts the block through three days after that occurrence. | Implemented in source; a SQL Server-backed test confirms a restriction after a rejected dispute. Rolling-window, restart, and API response cases remain incompletely verified |
| FR-REC-14 | Dispute the organization's `NO_SHOW` outcome within 24 hours of `no_show_at`; a pending dispute is not countable, an accepted dispute completes the reservation, and a rejected dispute remains countable. | Implemented; SQL Server-backed tests cover opening a dispute and accepted/rejected resolution. The 24-hour boundary and pending-dispute penalty behavior remain unverified |
| FR-REC-15 | Change the scheduled pickup time of the organization's active reservation before the listing deadline. | Implemented |

## Administrator functions

| ID | Requirement and acceptance outcome | Status |
|---|---|---|
| FR-ADMIN-01 | Approve a `PENDING` organization and record the reviewer and time. | Implemented |
| FR-ADMIN-02 | Reject a `PENDING` organization and record the reviewer and time. | Implemented |
| FR-ADMIN-03 | List organizations, optionally filtered by verification status. | Implemented |
| FR-ADMIN-04 | Suspend an `APPROVED` organization. | Implemented |
| FR-ADMIN-05 | On Donor suspension, cancel its active listings and related `RESERVED` reservations. | Implemented |
| FR-ADMIN-06 | On Recipient suspension, cancel its active reservations and release or expire affected listings without reopening a `CANCELLED` listing. | Implemented; SQL Server-backed suspension tests preserve `CANCELLED` listings |
| FR-ADMIN-07 | Reinstate a `SUSPENDED` organization to `APPROVED`. | Implemented |
| FR-ADMIN-08 | Block a user account so protected operations are denied. | Implemented at the API; the Admin UI cannot identify the user ID to submit, and the submitted reason is not stored (BL-ADMIN-02, BL-CORE-04) |
| FR-ADMIN-09 | Prevent an Admin from blocking their own account. | Implemented |
| FR-ADMIN-10 | Unblock a user without changing the organization's verification state. | Implemented at the API; the Admin UI cannot identify the user ID to submit (BL-ADMIN-02) |
| FR-ADMIN-11 | View the total portions distributed, calculated as the sum of `reserved_portions` for `COMPLETED` reservations. | Approved for MVP; missing from source under DR-05 |
| FR-ADMIN-12 | Trigger a lifecycle sweep manually and receive sweep counts. | Implemented |

## System lifecycle and operations

| ID | Requirement and acceptance outcome | Status |
|---|---|---|
| FR-SYS-01 | Change an `OPEN` listing to `EXPIRED` after its pickup deadline. | Implemented in the lifecycle sweep; dev worker cadence is 60 seconds while a replica is active |
| FR-SYS-02 | Enforce deadline eligibility in API requests independently of scheduled processing. | Implemented |
| FR-SYS-03 | Mark a still-`RESERVED` reservation `NO_SHOW` 15 minutes after its scheduled pickup time; if that time is absent, use the listing deadline. A completion before the cutoff remains allowed. | Implemented; PR #5 SQL Server-backed exact-cutoff test evidence exists |
| FR-SYS-04 | Recalculate listing status from total, reserved, completed portions, and deadline while preserving terminal `CANCELLED`. | Implemented; PR #5 SQL Server-backed terminal-state and stock tests exist |
| FR-SYS-05 | Run lifecycle processing using the existing 60-second in-process worker in the development Container App, configured with minimum replicas 0 and maximum replicas 1. | Partially implemented; deployment configuration is not present. Scale-to-zero can pause the worker until a replica starts |
| FR-SYS-06 | Prevent concurrent over-allocation while permitting partial reservations. | Implemented; separate-session SQL Server concurrency test evidence exists |
| FR-SYS-07 | Block new Recipient reservations for three days after three countable no-shows within any rolling 30-day span. Pending disputes do not count; accepted disputes become `COMPLETED`; rejected disputes remain countable; each later qualifying no-show restarts the block through three days after that occurrence. | Implemented in source; tests confirm the blocked-until helper returns a restriction after rejected no-shows. Rolling-window, restart, and pending-dispute boundaries remain incompletely verified |
| FR-SYS-08 | Expose liveness at `GET /health/live`. | Implemented |
| FR-SYS-09 | Expose readiness at `GET /health/ready`; return HTTP 200 when the database is reachable and HTTP 503 otherwise. | Implemented; SQL Server-backed reachable and unavailable database tests exist under BL-OPS-01 |

## Proposed AI extensions

Recipient recommendations are approved for MVP under DR-16, subject to the
DR-14 release gate. Donor AI drafting is deferred under DR-15 and DR-17. The
rows distinguish observed backend pieces from user-facing implementation.

| ID | Proposed outcome | Status |
|---|---|---|
| FR-AI-REC-01 | Interpret Recipient food requests in Turkish or English without requiring platform category labels. | Partially implemented: backend interpretation exists, prompt specifies English output, and no UI exists; MVP approved |
| FR-AI-REC-02 | Rank eligible listings by stated preferences without guessing unstated criteria. | Partially implemented: backend Gemini ranking and keyword fallback exist; no UI exists |
| FR-AI-REC-03 | Return only actual database listings and Donor-provided listing values. | Partially implemented: candidate IDs are constrained to database records; no UI exists |
| FR-AI-REC-04 | Apply eligibility before ranking and do not return inaccessible listings. | Partially implemented: endpoint gates to approved Recipients and matches open listings; candidate selection is capped |
| FR-AI-REC-05 | Explain matches only using food information written by the Donor; never infer allergens. | Approved, not implemented; DR-09 |
| FR-AI-REC-06 | Show an explicit no-results state and optional search refinement. | Approved, not implemented; no AI results UI exists |
| FR-AI-REC-07 | Use the normal reservation flow when a recommendation is selected. | Approved, not implemented; no recommendation UI exists |
| FR-AI-REC-08 | Keep manual browsing usable when AI is unavailable. | Approved, not implemented in the UI; backend AI errors do not replace manual browsing |
| FR-AI-REC-09 | Send only the request and eligible listing data required for recommendation. Do not log prompts. | Partially implemented: bounded fields are sent; notice, prompt-log verification, and provider-retention gate remain before release |
| FR-AI-REC-10 | Notify the user before AI processing and do not publish AI until provider data-retention conditions are verified and accepted. | Approved, not implemented; release is blocked under DR-14 |
| FR-AI-DON-01 | Create a listing draft from a Donor's natural-language description. | Deferred under DR-17 |
| FR-AI-DON-02 | Let Donors edit or discard drafts before publishing. | Deferred under DR-17 |
| FR-AI-DON-03 | Populate draft fields only from supported input and flag missing information. | Deferred under DR-17 |
| FR-AI-DON-04 | Create no listing until the Donor explicitly submits the reviewed form. | Deferred under DR-17 |
| FR-AI-DON-05 | Publish an approved draft through normal listing validation. | Deferred under DR-17 |
| FR-AI-DON-06 | Use only Donor-written information and never infer allergens or food-safety claims. | Deferred under DR-17; policy applies if the feature is reopened |
| FR-AI-DON-07 | Preserve manual listing creation if AI is unavailable. | Deferred under DR-17; manual listing creation remains implemented |
| FR-AI-DON-08 | Accept and respond to Donor descriptions in an approved language scope. | Deferred under DR-15 and DR-17 |
| FR-AI-DON-09 | Ask for missing information rather than inventing values. | Deferred under DR-17 |

## Approval boundary

These requirements are a draft baseline. Human-approved decisions are recorded
in [decisions](./decisions.md); approval does not mean implementation or
acceptance testing is complete. The implementation order and remaining work
are recorded in the [backlog](./backlog.md) and
[development plan](./development-plan.md).

## Confirmed requirement gap

The Admin UI submits an optional moderation reason for account blocking, but
the current backend does not persist or expose a documented moderation-reason
requirement. This is not currently represented by an existing FR or approved
DR. The implementation and test gap is tracked as BL-CORE-04; it must not be
treated as a completed requirement until persistence, authorization, and test
evidence exist.
