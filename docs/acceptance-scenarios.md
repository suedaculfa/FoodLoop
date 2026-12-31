---
title: FoodLoop Acceptance Scenarios
description: Business acceptance scenarios derived from approved decisions and the current functional requirements
ms.date: 2026-12-31
---

## Document control

> **Status: DRAFT. These scenarios restate approved decisions; automated coverage is recorded per scenario and does not imply deployment acceptance.**

The archived BRD section 6 scenarios that conflict with approved decisions are
superseded by this document (see the [archive note](./archive/README.md)).
A scenario is verified only when it links to an automated test or a documented
manual check with a retained result (NFR-TEST-01). HTTP status codes are not
specified here; follow the current FastAPI behavior approved in DR-07.

## Reservations and stock

### AS-01 Partial reservations share one listing

* **Source:** DR-03; FR-REC-02, FR-REC-09, FR-SYS-06
* **Given** an `OPEN` listing with 10 available portions and two approved
  Recipients.
* **When** the first Recipient reserves 4 portions and the second reserves 6.
* **Then** both reservations succeed, no portions remain available, the
  listing is `RESERVED`, and a further request for any portion is rejected.
* **Verification:** partially verified by `test_concurrent_partial_reservations_never_exceed_stock`, which exercises separate-session partial allocations. The exact two-Recipient 4+6 sequence is not directly tested; BL-TEST-02.

### AS-02 Concurrent requests never oversell

* **Source:** DR-03; FR-REC-09, FR-SYS-06; NFR-DATA-01
* **Given** an `OPEN` listing with 5 available portions.
* **When** two Recipients simultaneously request 3 portions each.
* **Then** exactly one request succeeds, the other is rejected, and reserved
  plus completed portions never exceed the listing total.
* **Verification:** verified at the stock-integrity level by `test_concurrent_partial_reservations_never_exceed_stock`, which uses separate database sessions and asserts allocated portions do not exceed stock; BL-TEST-02.

### AS-18 A Recipient has one active reservation per listing

* **Source:** DR-03, DR-28 as amended by DR-41; FR-REC-02, FR-REC-09, FR-REC-12; BL-FR-05.
* **Given** a Recipient organization with an active `RESERVED` reservation for
  a listing that still has available stock.
* **When** that organization attempts another reservation for the same listing.
* **Then** the backend rejects the duplicate and the UI routes the Recipient
  to edit the existing reservation instead.
* **And** after the reservation is no longer `RESERVED`, a new reservation may
  be created if the listing and stock rules allow it.
* **Verification:** verified by SQL Server test `test_recipient_can_have_only_one_active_reservation_per_listing` and the passing mocked UI repeat-attempt editor regression in `npm test`; BL-FR-05.

### AS-19 Three reservations per Europe/Istanbul calendar day

* **Source:** DR-41; FR-REC-02, FR-REC-09; BL-FR-05.
* **Given** a Recipient organization that has created fewer than 3
  reservations since 00:00 Europe/Istanbul time.
* **When** it successfully creates reservations across any listings.
* **Then** the first 3 creations succeed, and a further creation is rejected
  until the next Europe/Istanbul calendar day begins.
* **And** every successful creation counts regardless of whether its current
  status is `RESERVED`, `CANCELLED`, `COMPLETED`, or `NO_SHOW`.
* **And** a failed attempt does not count; cancelling or completing a
  reservation does not restore the allowance.
* **Verification:** verified by SQL Server tests `test_daily_reservation_limit_uses_istanbul_midnight_and_all_statuses`, `test_daily_reservation_limit_serializes_concurrent_cross_listing_requests`, `test_daily_limit_stays_serialized_when_overdue_cleanup_runs`, and `test_reservation_waiting_across_istanbul_midnight_uses_creation_time`; all passed in the full 49-test backend suite; BL-FR-05.

The portion maximum remains the listing's available stock under DR-03; DR-41
does not define or approve an additional numeric cap.

## Pickup, no-show, and penalties

### AS-03 The owning Donor completes a pickup

* **Source:** DR-01, DR-30; FR-DON-08, FR-DON-09
* **Given** a `RESERVED` reservation before its no-show cutoff.
* **When** the owning Donor confirms pickup more than once.
* **Then** confirmation is informational and idempotent; reservation state
  and stock are unchanged.
* **When** the owning Donor marks it complete.
* **Then** the reservation becomes `COMPLETED`; the listing becomes
  `COMPLETED` only when all of its portions are completed.
* **And** a Recipient or a Donor that does not own the listing is rejected and
  the reservation is unchanged.
* **Verification:** partially verified by SQL Server-backed tests for Donor completion, stock-derived listing completion, and rejection of a non-owning Donor. Recipient-role rejection is not specifically covered; BL-CORE-03.

### AS-04 No-show 15 minutes after the scheduled pickup

* **Source:** DR-02, DR-37; FR-SYS-03, FR-SYS-04
* **Given** a `RESERVED` reservation with scheduled pickup time T.
* **When** the lifecycle check runs before T + 15 minutes.
* **Then** the reservation is still `RESERVED`.
* **When** it runs at or after T + 15 minutes.
* **Then** the reservation becomes `NO_SHOW` with `no_show_at` set to T + 15
  minutes, not the time the lifecycle job ran. Its
  portions return to `OPEN` inventory if the listing deadline is still in the
  future; otherwise the listing becomes `EXPIRED`.
* **Verification:** partially verified by `test_scheduled_pickup_no_show_boundaries` at 14m59s, 15m, and 15m01s, including released portions and listing status. The test does not assert `no_show_at`; BL-CORE-02, BL-TEST-02.

### AS-05 Fallback when no pickup time exists

* **Source:** DR-02, DR-37; FR-SYS-03
* **Given** a `RESERVED` reservation without a scheduled pickup time.
* **When** the listing deadline passes.
* **Then** the reservation becomes `NO_SHOW` with `no_show_at` set to the
  listing-deadline cutoff, regardless of when the lifecycle job ran.
* **Verification:** verified by `test_no_show_listing_deadline_and_missing_scheduled_pickup_fallback`, which checks the missing-time deadline fallback and `EXPIRED` listing outcome; BL-CORE-02.

### AS-06 Three no-shows block new reservations

* **Source:** DR-08; FR-SYS-07, FR-REC-13
* **Given** a Recipient with two countable no-shows in the last 30 days.
* **When** a third countable no-show occurs.
* **Then** new reservations by that organization are rejected for three days
  after the third occurrence, and the restriction end time is reported.
* **When** a later qualifying no-show occurs.
* **Then** the block restarts through three days after that occurrence.
* **And** a pending dispute does not count toward the total.
* **Verification:** partially verified: the lifecycle suite checks a restriction after rejected no-shows. It does not cover the full rolling-window, restart, pending-dispute, or API response boundaries; BL-CORE-02.

### AS-07 Dispute of a no-show

* **Source:** DR-08, DR-30, DR-38, DR-39; FR-REC-14, FR-DON-10, FR-DON-11
* **Given** a `NO_SHOW` reservation.
* **When** the Recipient disputes it within 24 hours of `no_show_at`.
* **Then** the dispute is pending and does not count toward the penalty.
* **And** a dispute submitted exactly 24 hours after `no_show_at` is accepted.
* **When** the owning Donor accepts and portions remain allocable.
* **Then** the reservation becomes `COMPLETED`.
* **When** the owning Donor rejects it.
* **Then** the reservation stays `NO_SHOW` and counts.
* **And** a dispute after the 24-hour window is rejected.
* **And** a no-show or dispute reason code may be omitted.
* **Verification:** partially verified by `test_completion_and_dispute_resolution` for pending, accepted, and rejected dispute transitions. The 24-hour boundary and pending-dispute penalty behavior are not fully tested; BL-CORE-02, BL-TEST-02.
* **Related:** AS-13 covers the insufficient-stock escalation case.

## Listing cancellation and suspension

### AS-08 A Donor cannot cancel a listing with active reservations

* **Source:** DR-13; FR-DON-03; historical finding C15, fixed in PR #5
* **Given** a listing that is only partially reserved (status `OPEN`) with an
  active `RESERVED` reservation.
* **When** the owning Donor cancels the listing.
* **Then** the request is rejected, the listing stays `OPEN`, and the
  reservation is unchanged and does not become `NO_SHOW` because of the
  attempt.
* **Verification:** PR #5 test `test_donor_cancellation_requires_no_active_reservations` confirms rejection and preserves the listing and reservation states. The C15 defect is fixed; BL-CORE-01 remains In progress for the broader acceptance matrix.

### AS-09 `CANCELLED` is terminal

* **Source:** DR-12; FR-SYS-04, FR-REC-03, FR-REC-12
* **Given** a `CANCELLED` listing.
* **When** a reservation is cancelled or edited, a dispute is resolved, an
  organization is suspended, or the lifecycle check runs.
* **Then** the listing remains `CANCELLED`.
* **Verification:** partially verified by tests for terminal cancellation, no-show integrity, and suspension paths. Reservation-edit and dispute-resolution behavior for a `CANCELLED` listing are not each covered; BL-CORE-01.

### AS-10 Suspension cancels reservations without penalty

* **Source:** FR-ADMIN-05, FR-ADMIN-06; DR-08
* **Given** an approved Donor with active listings and reservations, and an
  approved Recipient with active reservations.
* **When** an Admin suspends the Donor.
* **Then** its active listings and their `RESERVED` reservations are
  `CANCELLED`.
* **When** an Admin suspends the Recipient.
* **Then** its reservations become `CANCELLED`, not `NO_SHOW`, no penalty is
  recorded, and affected listings reopen or expire without reopening a
  `CANCELLED` listing.
* **Verification:** partially verified by `test_suspension_cancels_reservations_and_preserves_cancelled_listings` for cancellation and terminal-listing preservation. A direct no-penalty assertion is not present; BL-TEST-02.

## Access and deployment

### AS-11 Organization status gates access

* **Source:** FR-AUTH-12, FR-ADMIN-10
* **Given** users of `PENDING`, `REJECTED`, or `SUSPENDED` organizations.
* **When** they attempt organization-specific operations.
* **Then** the operations are denied.
* **And** unblocking a user does not change the organization's verification
  state, so a user of a `SUSPENDED` organization stays denied.
* **Verification:** not verified; BL-TEST-02.

### AS-12 Development deployment behaves as approved

* **Source:** DR-06, DR-11, DR-18, DR-19, DR-20; NFR-DEP-01; FR-SYS-08, FR-SYS-09
* **Given** the published image deployed to Azure Container Apps with Azure
  SQL in the development environment.
* **When** a user opens the application over HTTPS.
* **Then** the UI and API are served from one origin; `/health/live` returns
  200; `/health/ready` returns 200 when the database is reachable and 503
  otherwise; a SQL login uses a Container Apps secret; the one-off Container
  Apps Job completes migrations and Admin seed before traffic is enabled; the
  authentication cookie is `Secure`; a state-changing request with a missing or
  untrusted Origin is rejected.
* **Scope:** development only. This replaces the archived BRD success metric
  that names AKS; it does not approve production.
* **Verification:** not verified; BL-INFRA-01, BL-DEV-DEPLOY-01.

## Insufficient-stock dispute escalation

### AS-13 Confirmed handover with insufficient allocable stock

* **Source:** DR-03, DR-08, DR-22; FR-DON-11, FR-REC-14, FR-SYS-07,
  FR-ADMIN-13; BL-DEC-22.
* **Given** a pending no-show dispute whose portions are no longer allocable.
* **When** the owning Donor confirms handover.
* **Then** the API returns a clear conflict; the dispute remains `PENDING`;
  reservation state and stock are unchanged; and the no-show is excluded
  from penalties.
* **When** the Donor accepts a dispute whose portions are allocable.
* **Then** the reservation becomes `COMPLETED` without exceeding listing stock.
* **And** concurrent allocation and dispute resolution never exceed stock.
* **And** a non-owning Donor cannot resolve the dispute.
* **When** 48 hours pass without resolution, measured from the first Donor
  acceptance attempt that fails due to insufficient stock.
* **Then** the dispute is escalated to Admin and remains `PENDING`, is not
  automatically closed or rejected, and remains excluded from penalties.
* **And** an Admin can resolve the escalated dispute; non-Admin users cannot
  perform that Admin resolution.
* **And** the Recipient sees a clear "Under review" status while this case is
  pending, including after escalation.
* **Verification:** not verified for this scenario. Existing tests partially
  cover accepted and rejected dispute transitions and stock integrity, but
  do not establish the insufficient-stock escalation, authorization, timer,
  Recipient status, or their combined concurrency behavior.

### AS-14 Resolution of an escalated insufficient-stock dispute

* **Source:** DR-03, DR-08, DR-22, DR-23; FR-ADMIN-13, FR-ADMIN-14,
  FR-REC-14, FR-SYS-07, FR-SYS-10; BL-DEC-23.
* **Relationship:** DR-23 amends AS-13: the existing Admin role can resolve
  the escalated case, and the owning Donor can also accept when portions
  become allocable. There is no separate platform operator role.
* **Given** an escalated insufficient-stock dispute that is still `PENDING`.
* **When** portions are allocable and an Admin accepts.
* **Then** the dispute closes and the reservation becomes `COMPLETED`
  without exceeding listing stock.
* **When** portions are not allocable and an Admin rejects.
* **Then** the dispute closes, the reservation is not `COMPLETED`, and the
  no-show does not count toward penalties.
* **When** portions become allocable and the owning Donor accepts after
  escalation.
* **Then** the dispute closes and the reservation becomes `COMPLETED`
  without exceeding listing stock.
* **And** the first valid Donor or Admin resolution closes the dispute;
  later resolution attempts return a conflict, including concurrent attempts.
* **And** non-Admin users cannot perform Admin resolution. The owning Donor's
  separate acceptance action remains allowed under DR-23.
* **And** an ordinary rejected no-show outside this exception remains
  countable under DR-08.
* **Verification:** not verified. Admin resolution, the non-countable
  rejection exception, post-escalation Donor acceptance, and first-resolution
  conflict behavior need implementation and retained test evidence.

### AS-15 Recipient cancellation cutoff

* **Source:** DR-02, DR-08, DR-24; FR-REC-03, FR-SYS-03, FR-SYS-07.
* **Given** a Recipient's active reservation with a scheduled pickup at T.
* **When** the Recipient cancels at or before T minus 30 minutes.
* **Then** cancellation is allowed.
* **When** the Recipient attempts cancellation after that cutoff.
* **Then** the API rejects it and the UI does not offer the cancel action.
* **And** no-show processing remains tied to T plus 15 minutes, not the
  cancellation cutoff.
* **And** three countable no-shows in a rolling 30-day window still trigger
  the DR-08 three-day reservation block.
* **When** no pickup time is scheduled, apply the same cancellation rule at
  30 minutes before the listing deadline.
* **Verification:** not verified; BL-FR-02.

### AS-16 Other pending disputes escalate after 48 hours

* **Source:** DR-08, DR-22, DR-23, DR-39; FR-DON-10, FR-DON-11, FR-REC-14,
  FR-ADMIN-13, FR-SYS-07.
* **Given** a pending dispute other than the DR-22 insufficient-stock case.
* **When** it remains unresolved for 48 hours after it was opened.
* **Then** it is escalated to Admin and remains pending until resolved.
* **And** a pending dispute remains excluded from the no-show penalty.
* **Verification:** not verified; BL-FR-13.

### AS-17 Donor listing-time change protects existing reservations

* **Source:** DR-13, DR-26; FR-DON-02, FR-REC-03, FR-REC-10.
* **Given** an open listing with an existing reservation and scheduled pickup.
* **When** the Donor attempts to move the listing deadline before that pickup.
* **Then** the update is rejected without changing the listing or reservation.
* **When** the Donor changes a listing time without violating that constraint.
* **Then** the affected Recipient is notified and may cancel without penalty.
* **And** the Donor still cannot cancel a listing while an active reservation
  exists.
* **Verification:** not verified; BL-FR-03.
