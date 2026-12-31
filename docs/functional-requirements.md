---
title: FoodLoop Functional Requirements
description: Approved functional requirements with scope, implementation, acceptance, and evidence
ms.date: 2026-12-31
---

## Document control and approval boundary

> **Status: DRAFT.** Status totals: 80 Approved, 1 Decided (owner)
> (FR-AUTH-11), and 1 Partial (FR-AI-REC-07).
> DR-16 approves Recipient AI MVP scope but not the normal-reservation handoff
> detail. DR-34 records the owner decision on the Donor permission matrix;
> the mentor will be informed and may override it. The nine Donor AI
> requirements remain Deferred. Approval does not mean implementation or
> acceptance verification is complete.

This specification contains 91 unique requirement IDs: 82 MVP and nine
Deferred. It preserves the 88 original IDs and the three later additions
FR-ADMIN-13, FR-ADMIN-14, and FR-SYS-10. DR-25 approves only current
code-observed behavior in bulk; the decisions below it add or amend behavior
within their explicit scope. Recipient AI remains gated by DR-14 and DR-36;
its default is disabled.

The historical [FRS](<./archive/FoodLoop_Functional_Requirements_Specification.docx>)
and [BRD/TDD](<./archive/FoodLoop – Food Waste Redistribution Platform (1).docx>)
remain archived; see the [supersession note](./archive/README.md).

### Reading the requirement tables

* **Approval: Approved** applies only to the linked decision scope. DR-25
  approves the current code-observed behavior, not additional or unimplemented
  behavior.
* **Approval: Deferred** records an approved scope exclusion, not approval of
  the deferred feature's behavior.
* **Implementation: Observed** means behavior was observed in source, not
  that it is accepted or fully verified. Partial and Missing identify known
  gaps. Deferred does not claim that every related code fragment is absent.
* **PA** marks acceptance criteria outside the approved decision scope; it
  does not make an explicitly approved requirement outcome pending.
* FR-AI-REC-07 remains partially approved: the normal reservation handoff is
  not explicit in DR-16 or the 2026-12-28 decisions, so it is not inferred.
* RQ-16 is resolved by DR-34 (owner decision); the mentor will be informed and
  may override the accepted code-derived Donor permission matrix.
* **Decision Required** identifies unresolved questions. The register below
  records each RQ's resolution; `RQ-*` labels do not replace decision records.
* NFR links identify related draft quality requirements; NFR-TEST-01 applies
  to evidence for every approved requirement. A relation does not approve an
  NFR or claim it has been met.

Evidence and implementation descriptions retain the prior source audit and
historical results; they are not new test runs. PR #5 final head `62cefa5`
recorded 44 SQL Server-backed backend tests passing locally and in Actions run
`49900581665`. Those tests cover only a subset of requirements. PR #6 contains
documentation changes, not the lifecycle implementation evidence. See
[traceability](./requirements-traceability.md), the
[acceptance scenarios](./acceptance-scenarios.md), and the
[non-functional requirements](./non-functional-requirements.md). AS-01
through AS-12 are draft scenarios; their recorded verification is qualified
below. AS-13 records the approved DR-22 scenario, and AS-14 records its
DR-23 amendment; neither is verified. Planned `T-*` references in traceability
are not test results.

## Authentication and authorization

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-AUTH-01 | Register a Donor or Recipient organization with its initial user; create both records together. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: valid registration creates both records; a failed registration creates neither. | RQ-01, DR-25 | NFR-DATA-01, NFR-SEC-02 | Recipient registration test exists; atomic failure and Donor cases need evidence. |
| FR-AUTH-02 | Assign new organizations `PENDING`; protected organization operations remain unavailable until approval. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: a new organization is pending and its protected operations are denied before approval. | RQ-01, RQ-16, DR-25 | NFR-SEC-01 | Registration test exists; organization-status access matrix is unverified; AS-11. |
| FR-AUTH-03 | Create one initial user account per new organization for MVP. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify current behavior for initial and subsequent organization user creation; record observed limits without inferring an additional restriction. | RQ-01, DR-25 | NFR-DATA-01 | Recipient registration test exists; one-account boundary needs evidence. |
| FR-AUTH-04 | Validate, trim, and lowercase registration email before storage. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify invalid, mixed-case, and surrounding-whitespace inputs and stored values. | RQ-01, DR-25 | NFR-DATA-01 | Registration test exists; normalization boundaries remain unverified. |
| FR-AUTH-05 | Require a valid organization name and address for Donor registration. | Prospective Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify current server behavior for accepted and rejected organization names and addresses; record observed validity boundaries without adding new policy. | RQ-01, RQ-16, DR-25 | NFR-DATA-01 | Donor field boundaries need evidence. |
| FR-AUTH-06 | Authenticate with email and password; invalid credentials receive an authentication failure. | User | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: valid credentials authenticate; incorrect credentials are rejected. | RQ-01, DR-25 | NFR-SEC-01, NFR-SEC-02 | Login and incorrect-password tests exist. |
| FR-AUTH-07 | Deny login and protected operations to inactive users. | User | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: an inactive account cannot log in or perform protected operations. | RQ-01, RQ-16, DR-25 | NFR-SEC-01 | Inactive-account authorization tests are missing. |
| FR-AUTH-08 | Deliver the JWT access token in an HttpOnly cookie and enforce its configured expiry. | User | MVP | Approved: DR-25 (current behavior only) | Partial; deployment settings remain to verify | Verify: inspect cookie attributes and reject an expired token; verify DR-11 in development. | DR-11, RQ-01, DR-25 | NFR-SEC-01, NFR-SEC-04 | Cookie tests exist; deployed behavior and expiry evidence remain incomplete; AS-12. |
| FR-AUTH-09 | Allow an authenticated user to log out; reject subsequent protected requests using the cleared session. DR-35 also invalidates copied sessions server-side by incrementing `token_version` on logout. | User | MVP | Approved: DR-25 current behavior; DR-35 session invalidation | Partial: cookie clearing exists; server-side token invalidation is missing | Verify logout, token-version increment, and rejection of previously issued tokens on protected requests. | DR-35, RQ-01, RQ-17 | NFR-SEC-01, NFR-SEC-04 | Logout clears the cookie; copied-token revocation is not implemented. |
| FR-AUTH-10 | Return the current user's identity, role, active state, and organization details. | User | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: an authenticated user receives the documented fields; unauthenticated access is denied. | RQ-01, DR-25 | NFR-SEC-01, NFR-API-01 | Current-user and unauthenticated tests exist; full field matrix needs evidence. |
| FR-AUTH-11 | Restrict protected operations to authorized roles and organization ownership. | User | MVP | Decided: DR-34 (owner) | Observed | Verify the code-derived Donor permission matrix against operation-by-role and ownership cases, and record any verification gaps. | RQ-01, RQ-16, DR-25, DR-34 | NFR-SEC-01 | Basic unauthorized tests exist; full role and ownership matrix is missing. |
| FR-AUTH-12 | Permit organization-specific operations only for active users of an `APPROVED` organization. | Organization user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: pending, rejected, and suspended organizations are denied; approved active users are eligible. | RQ-01, RQ-16, DR-25 | NFR-SEC-01 | AS-11 is not verified. |
| FR-AUTH-13 | Route authenticated users to their role dashboard and unauthenticated users to login. | User | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: cover each role, unauthenticated access, and loading state. | RQ-01, DR-25 | NFR-SEC-01 | Frontend role-routing tests are absent. |
| FR-AUTH-14 | Reject registration passwords shorter than eight characters. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: reject seven characters and accept eight when other validation succeeds. | RQ-01, DR-25 | NFR-SEC-02 | Registration boundary tests are absent. |
| FR-AUTH-15 | Reject registration full names shorter than two characters. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify one- and two-character names and record the current code's whitespace handling. | RQ-01, DR-25 | NFR-DATA-01 | Name boundary tests are absent. |
| FR-AUTH-16 | Reject a registration email already in use. | Prospective user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: normalized duplicates are rejected without creating records. | RQ-01, DR-25 | NFR-DATA-01 | Duplicate and normalization tests are absent. |
| FR-AUTH-17 | Use the user's full name as the organization name when a Recipient omits one. | Prospective Recipient | MVP | Approved: DR-25 (current behavior only) | Observed | Verify omitted, blank, and supplied names and record the current code's blank handling. | RQ-01, DR-25 | NFR-DATA-01 | Default and boundary tests are absent. |
| FR-AUTH-18 | Use the login email as organization contact email when none is provided. | Prospective organization user | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test omitted and supplied contact email values. | RQ-01, DR-25 | NFR-DATA-01 | Contact-email default tests are absent. |

## Donor listing management

DR-23 amends the dispute resolution described in FR-DON-11: the owning Donor
may also accept after escalation when portions are allocable; see FR-ADMIN-14
and AS-14.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-DON-01 | An approved Donor creates a listing with title, optional description, category, portions, pickup location, and future deadline. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: a valid listing is created; invalid required fields are rejected. | RQ-01, DR-21, DR-25 | NFR-SEC-01, NFR-DATA-01, NFR-TIME-01 | Listing validation and authorization matrix needs evidence. |
| FR-DON-02 | A Donor updates only its own `OPEN` listing before its deadline; other states and owners are rejected. A deadline may be extended but not moved before an existing scheduled pickup. Affected Recipients are notified and may cancel without penalty after a listing-time change. | Donor | MVP | Approved: DR-25 current behavior; DR-26 deadline-change rule | Partial: listing edits observed; pickup-time guard and Recipient notification are missing | Verify ownership/state checks, the deadline constraint, notification, and penalty-free cancellation after a change. | DR-26, DR-13, RQ-01, RQ-04 | NFR-SEC-01, NFR-DATA-01, NFR-TIME-01 | Deadline update exists; the DR-26 constraint and notification are not implemented. |
| FR-DON-03 | A Donor cancels only its own eligible listing and retains its record. Reject cancellation while an active `RESERVED` reservation exists. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: reject cancellation with an active reservation without changing either record; test remaining eligibility conditions. | DR-13, RQ-01, DR-25 | NFR-DATA-01, NFR-SEC-01 | AS-08 verified by `test_donor_cancellation_requires_no_active_reservations`; broader matrix remains open. |
| FR-DON-04 | Require a listing title of 2 to 200 characters. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify lengths below, at, and above both limits and record the current code's whitespace handling. | RQ-01, DR-25 | NFR-DATA-01 | Input-boundary tests are absent. |
| FR-DON-05 | Reject a portion-count reduction below portions already reserved or completed. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test reductions below and equal to committed portions without overselling. | DR-03, RQ-01, DR-25 | NFR-DATA-01 | Committed-stock edit boundaries need evidence. |
| FR-DON-06 | Retrieve the Donor organization's listings with status filtering and pagination; continue beyond the first page with "Load more". | Donor | MVP | Approved: DR-25 current behavior; DR-31 pagination | Partial: API pagination exists; dashboard requests only the first page | Verify status filtering and successive "Load more" requests. | DR-25, DR-31, RQ-01, RQ-08 | NFR-SEC-01, NFR-API-01 | API pagination exists; dashboard continuation is not implemented. |
| FR-DON-07 | View details for a listing owned by the Donor organization. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: owned listing is returned; missing and non-owned listings are rejected. | RQ-01, DR-25 | NFR-SEC-01, NFR-API-01 | Ownership and missing-record tests are absent. |
| FR-DON-08 | The owning Donor confirms a `RESERVED` reservation. Confirmation is informational and idempotent; it does not change stock or replace completion. | Donor | MVP | Approved: DR-25 current behavior; DR-30 confirmation behavior | Partial: confirmation exists; repeated confirmation is not proven idempotent | Verify ownership, informational effects, and unchanged state on repeated confirmation. | DR-07, DR-30, RQ-01, RQ-20 | NFR-SEC-01, NFR-API-01 | Confirmation exists; idempotency and informational behavior lack direct tests. |
| FR-DON-09 | The owning Donor marks an eligible reservation `COMPLETED`. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: cover completion and rejection of Recipient and non-owning Donor actions. | DR-01, RQ-01, DR-25 | NFR-SEC-01, NFR-DATA-01 | AS-03 partially verified: completion and non-owner covered; Recipient rejection unverified. |
| FR-DON-10 | The owning Donor retrieves pending no-show disputes for its listings. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test ownership, pending filtering, and an empty result. | DR-08, RQ-01, RQ-07, DR-25 | NFR-SEC-01, NFR-API-01 | Dedicated dispute-list test evidence is absent; AS-07 covers transitions, not listing. |
| FR-DON-11 | The owning Donor resolves normal disputes under DR-08. A dispute that remains pending for 48 hours after it was opened is escalated to Admin. For the DR-22 insufficient-stock case, preserve its separate 48-hour clock from the first failed Donor acceptance attempt. | Donor; System; Admin | MVP | Approved: DR-25 current behavior; DR-22, DR-23, and DR-39 dispute outcomes | Partial: normal resolution exists; both escalation paths are missing | Verify each escalation clock, pending status, Admin visibility, and authorized resolution; see AS-13 and AS-14. | DR-03, DR-08, DR-22, DR-23, DR-39, RQ-02, RQ-07 | NFR-DATA-01, NFR-SEC-01, NFR-TIME-01 | General dispute transitions are partially tested; the escalation paths are not implemented or verified. |
| FR-DON-12 | Require a food category from the fixed server-side list: Meat, Bakery, Produce, Non-perishable, Dairy, or Prepared meals. | Donor | MVP | Approved: DR-21 category ownership and list | Partial: category is free text and the server list is absent | Validate create and update against the approved list and address existing category values. | DR-21, RQ-01 | NFR-DATA-01 | Server-side category validation is not implemented. |
| FR-DON-13 | Require a pickup location of 2 to 500 characters. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify lengths below, at, and above both limits and record the current code's whitespace handling. | RQ-01, DR-25 | NFR-DATA-01 | Input-boundary tests are absent. |
| FR-DON-14 | Require a positive portion count. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: accept a positive count and reject zero and negative counts. | RQ-01, DR-25 | NFR-DATA-01 | Input-boundary tests are absent. |
| FR-DON-15 | Require a timezone-aware future pickup deadline and normalize it to UTC. | Donor | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test naive, past, boundary, and timezone-aware future timestamps. | RQ-01, DR-25 | NFR-TIME-01 | Automated timezone and deadline boundary tests are absent. |

## Recipient discovery and reservations

DR-23 adds the non-countable rejection exception in FR-SYS-10 to the general
rejection rule in FR-REC-14; the original requirement remains unchanged.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-REC-01 | Approved Recipients browse eligible `OPEN` listings whose deadlines are in the future and continue after the first page with "Load more". | Recipient | MVP | Approved: DR-25 current behavior; DR-31 pagination | Partial: API filters and paginates; Recipient dashboard supports continuation | Verify eligibility and successive "Load more" requests. | DR-07, DR-25, DR-31, RQ-01, RQ-08 | NFR-SEC-01, NFR-TIME-01, NFR-API-01 | Mocked UI tests cover continuation; real API and browser acceptance remain outstanding. |
| FR-REC-02 | An approved Recipient reserves positive portions and selects a valid pickup time. Multiple partial reservations across Recipients are allowed; reserved plus completed portions must not exceed stock. A Recipient organization may have at most one active (`RESERVED`) reservation for a listing. A repeat attempt routes to editing that reservation. The Recipient organization may create at most 3 reservations per Europe/Istanbul calendar day, counted by original creation time regardless of later status; failed attempts do not count. | Recipient | MVP | Approved: DR-25 current behavior; DR-03, DR-28 as amended by DR-41; DR-41 reservation limits | Implemented and regression-tested under BL-FR-05 | Verify partial allocation, stock bounds, one active reservation per Recipient organization/listing, the 3-per-day limit including later terminal statuses, Europe/Istanbul midnight boundaries, and repeat-attempt editing. | DR-03, DR-28, DR-41, RQ-01, RQ-09 | NFR-DATA-01, NFR-TIME-01 | See BL-FR-05 and traceability for regression evidence. No numeric portion cap beyond stock availability is approved. |
| FR-REC-03 | A Recipient may cancel only its own active reservation until 30 minutes before its scheduled pickup time, or 30 minutes before the listing deadline when no pickup time is scheduled. After the cutoff, the API rejects cancellation and the UI hides the action. Inventory is recalculated without reopening a `CANCELLED` listing. Affected Recipients may cancel without penalty after a Donor time change under DR-26. | Recipient | MVP | Approved: DR-24 cancellation cutoff; DR-25 current behavior; DR-26 time-change exception | Partial: ordinary cancellation exists; cutoff, UI control, and penalty-free time-change path are missing | Verify both cutoff calculations, API rejection and hidden action after cutoff, inventory, terminal listing preservation, and penalty exclusion after an eligible time change. | DR-03, DR-12, DR-24, DR-26, RQ-01, RQ-04 | NFR-DATA-01, NFR-SEC-01, NFR-TIME-01 | Existing cancellation and terminal-state tests do not cover the DR-24 or DR-26 behavior. |
| FR-REC-04 | Filter available listings by one of the fixed server-side categories and location, with consistent API and UI results. | Recipient | MVP | Approved: DR-21 category list; DR-25 current behavior | Partial: Recipient pagination sends API filters; server list is missing | Verify category validation and consistent category/location filtering across paginated results. | DR-21, DR-25, RQ-01, RQ-08 | NFR-API-01 | Mocked UI tests cover filter parameters. Server-side category validation and legacy category alignment remain open under BL-FE-01. |
| FR-REC-05 | View an available listing or a listing on which the Recipient organization has a reservation. | Recipient | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test eligible, reserved, inaccessible, and missing listings. | DR-07, RQ-01, DR-25 | NFR-SEC-01, NFR-API-01 | Detail-access matrix needs evidence. |
| FR-REC-06 | Listing responses report total, available, reserved, and completed portions accurately. | Recipient | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: compare all four quantities with known mixed reservation states. | DR-03, DR-07, RQ-01, DR-25 | NFR-DATA-01, NFR-API-01 | Stock enrichment is not covered by automated tests. |
| FR-REC-07 | Reject reservations for nonexistent, non-`OPEN`, or expired listings. | Recipient | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test each rejection and unchanged inventory. | DR-07, RQ-01, DR-25 | NFR-DATA-01, NFR-TIME-01 | Eligibility rejection matrix needs evidence. |
| FR-REC-08 | Reject a Recipient reservation against its own organization's listing. | Recipient | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: reject same-organization requests without changing inventory. | DR-07, RQ-01, DR-25 | NFR-SEC-01, NFR-DATA-01 | Ownership rejection evidence is incomplete. |
| FR-REC-09 | Reject requests exceeding available portions, including concurrent attempts, while permitting partial reservations. Enforce at most one active reservation per Recipient organization/listing and at most 3 successfully created reservations per Europe/Istanbul calendar day, regardless of later status. Use the existing stock-availability bound only; no additional numeric portion cap is set. | Recipient | MVP | Approved: DR-25 current behavior; DR-03 and DR-41 (which amends DR-28) | Stock allocation and DR-41 limits verified under BL-FR-05; broader ownership and state coverage remains separately tracked | Verify stock limits and concurrency, same-listing and daily limit rejections, day-boundary counting, and editing the existing reservation from the UI. | DR-03, DR-28, DR-41, RQ-01, RQ-09 | NFR-DATA-01 | See BL-FR-05 and traceability. |
| FR-REC-10 | Reject a scheduled pickup that is not in the future or is later than the listing deadline. A Donor may not move the listing deadline earlier than any existing scheduled pickup; affected Recipients are notified and may cancel without penalty after a listing-time change. | Recipient; Donor | MVP | Approved: DR-25 current behavior; DR-26 deadline-change rule | Partial: pickup validation and inline UI errors exist; deadline guard, notification, and penalty-free cancellation are missing | Verify pickup and deadline boundaries, notifications, and cancellation eligibility after a time change. | DR-07, DR-26, RQ-01, RQ-04, RQ-10 | NFR-TIME-01, NFR-DATA-01 | Mocked UI tests cover pickup boundaries; real API/browser acceptance and DR-26 behavior remain open. |
| FR-REC-11 | Retrieve organization reservations with status filtering and pagination; continue beyond the first page with "Load more". | Recipient | MVP | Approved: DR-25 current behavior; DR-31 pagination | Partial: API and dashboard support status filtering and pagination | Verify status filtering and successive "Load more" requests. | DR-07, DR-31, RQ-01, RQ-08 | NFR-SEC-01, NFR-API-01 | Mocked UI tests cover filtering and continuation; real API/browser acceptance remains open. |
| FR-REC-12 | Edit portions of the organization's active reservation before the listing deadline without changing a terminal `CANCELLED` listing. | Recipient | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test stock limits, ownership, deadlines, and editing against a cancelled listing. | DR-12, RQ-01, DR-25 | NFR-DATA-01, NFR-TIME-01 | Stock-safe edits and terminal cancellation paths have tests; cancelled-listing edit is unverified; AS-09. |
| FR-REC-13 | Return the organization's reservation restriction end time, or null when unrestricted. Three countable no-shows in a rolling 30-day window cause a three-day block; later qualifying no-shows restart it. If the penalty lookup fails, show a warning and disable Reserve. | Recipient | MVP | Approved: DR-08 penalty policy; DR-25 current behavior; DR-29 lookup-failure behavior | Partial: penalty calculation and fail-closed Recipient UI exist | Verify rolling-window behavior, response, warning, and Reserve disabled until lookup succeeds. | DR-08, DR-29, RQ-01, RQ-19 | NFR-DATA-01, NFR-API-01 | Mocked UI tests cover restriction, lookup failure and recovery; real API and browser acceptance remain outstanding. |
| FR-REC-14 | Dispute the organization's `NO_SHOW` no later than 24 hours after `no_show_at`, including exactly 24 hours. An optional reason code may be recorded. Pending disputes do not count; accepted disputes complete; rejected disputes remain countable except for DR-23's insufficient-stock exception. Other pending disputes escalate to Admin after 48 hours; the DR-22 insufficient-stock case keeps its separate clock. Show "Under review" while an insufficient-stock dispute remains pending. | Recipient; Admin | MVP | Approved: DR-08, DR-22, DR-23, DR-30, DR-38, and DR-39 | Partial: ordinary dispute transitions exist; reason code, general escalation, and insufficient-stock status are missing | Verify inclusive boundary, reason code, penalties, both escalation cases, and pending status. | DR-08, DR-22, DR-23, DR-30, DR-38, DR-39, RQ-01, RQ-02, RQ-06, RQ-07, RQ-20 | NFR-DATA-01, NFR-TIME-01 | Existing code accepts the exact 24-hour boundary; no direct boundary test exists. Other listed behavior is not implemented or verified. |
| FR-REC-15 | Change the scheduled pickup time of the organization's active reservation before the listing deadline. Retain the existing pickup date unless the Recipient explicitly changes it. | Recipient | MVP | Approved: DR-25 current behavior; DR-27 pickup-date behavior | Partial: API supports an omitted pickup time; UI retains the existing date unless changed | Verify date retention on edits and explicit date changes. | DR-07, DR-27, RQ-01, RQ-10 | NFR-TIME-01, NFR-DATA-01 | Mocked UI tests cover unchanged and explicitly changed pickup dates; real API/browser acceptance remains open. |

## Administration and organization management

DR-23 amends FR-ADMIN-13: an owning Donor can also accept after escalation
when portions are allocable. The earlier platform-operator open item in that
row is superseded; Admin means the existing Admin role. FR-ADMIN-14 records
the amended resolution outcomes.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-ADMIN-01 | Approve a `PENDING` organization and record the reviewer and time. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: approve a pending organization, record reviewer and time, and reject invalid states. | RQ-01, DR-25 | NFR-SEC-01, NFR-TIME-01 | Approval transition and authorization tests are absent. |
| FR-ADMIN-02 | Reject a `PENDING` organization and record the reviewer and time. Re-application by a rejected organization is Deferred to Post-MVP. | Admin | MVP | Approved: DR-25 current rejection behavior; DR-40 re-application deferral | Observed; re-application is outside MVP | Verify rejection, reviewer and time, and invalid states. Re-application is not an MVP acceptance criterion. | DR-25, DR-40, RQ-01, RQ-18 | NFR-SEC-01, NFR-TIME-01 | Rejection is observed; Post-MVP re-application is not implemented or required for MVP. |
| FR-ADMIN-03 | List organizations, optionally filtered by verification status. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test Admin access, each supported filter, and empty results. | RQ-01, DR-25 | NFR-SEC-01, NFR-API-01 | Organization-list authorization and filter tests are absent. |
| FR-ADMIN-04 | Suspend an `APPROVED` organization. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: suspend an approved organization; test invalid states and denied subsequent access. | RQ-01, DR-25 | NFR-SEC-01, NFR-DATA-01 | Suspension transition has partial lifecycle coverage; full access matrix is absent. |
| FR-ADMIN-05 | On Donor suspension, cancel its active listings and related `RESERVED` reservations. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: verify the related changes and no-show/penalty treatment on suspension. | DR-08, RQ-01, DR-25 | NFR-DATA-01 | AS-10 partially verified; direct no-penalty assertion is absent. |
| FR-ADMIN-06 | On Recipient suspension, cancel active reservations and release or expire affected listings without reopening a `CANCELLED` listing. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: verify cancellation, inventory, terminal preservation, and no penalty. | DR-08, DR-12, RQ-01, DR-25 | NFR-DATA-01 | AS-10 partially verified by suspension test; direct no-penalty assertion is absent. |
| FR-ADMIN-07 | Reinstate a `SUSPENDED` organization to `APPROVED`. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test reinstatement, invalid source states, and restored access. | RQ-01, DR-25 | NFR-SEC-01 | Reinstatement and authorization tests are absent. |
| FR-ADMIN-08 | On an organization detail page, show its users by name and email and let an Admin block or unblock them. Persist the block reason, acting Admin, and action time; blocking also invalidates existing sessions under DR-35. | Admin | MVP | Approved: DR-25 current API behavior; DR-32, DR-33, and DR-35 | Partial: block API exists; UI identification, reason persistence, actor/time, and token invalidation are missing | Verify user list, block/unblock ownership, reason and audit fields, self-block rejection, and invalidation of copied sessions. | DR-32, DR-33, DR-35, RQ-01, RQ-11, RQ-12, RQ-17 | NFR-SEC-01 | Current UI asks for a numeric ID; the backend does not persist the submitted reason or invalidate copied tokens. |
| FR-ADMIN-09 | Prevent an Admin from blocking their own account. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: reject self-block without changing account state. | RQ-01, DR-25 | NFR-SEC-01 | Self-block regression test is absent. |
| FR-ADMIN-10 | From the user list on an organization detail page, unblock the selected user without changing organization verification state. | Admin | MVP | Approved: DR-25 current behavior; DR-32 user-list interaction | Partial: API exists; organization-detail user list is missing | Verify selected-user behavior and that unblocking does not reinstate a suspended organization. | DR-25, DR-32, RQ-01, RQ-11 | NFR-SEC-01 | UI cannot currently identify users by name and email on the organization detail page. |
| FR-ADMIN-11 | View total portions distributed as the sum of `reserved_portions` in `COMPLETED` reservations. | Admin | MVP | Approved: DR-05 completed-portions statistic | Missing | Verify: test the Admin-only aggregate, empty total, and accepted disputes. | DR-05, RQ-01 | NFR-SEC-01, NFR-DATA-01 | No implementation or test found; BL-ADMIN-01. |
| FR-ADMIN-12 | Trigger a lifecycle sweep manually and receive sweep counts. | Admin | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test authorization, counts, and failure response. | RQ-01, DR-25 | NFR-SEC-01, NFR-OBS-02 | Manual sweep authorization and result tests are absent. |
| FR-ADMIN-13 | Escalate an unresolved insufficient-stock dispute to Admin after 48 hours from the first failed Donor acceptance attempt due to insufficient stock. It remains `PENDING`, is not automatically closed or rejected, and remains excluded from penalties until resolved. An Admin may resolve it; the owning Donor may accept if portions later become allocable. | System; Admin; owning Donor | MVP | Approved: DR-22 and DR-23 insufficient-stock outcomes | Missing | Verify the 48-hour escalation, pending state and penalty exclusion, authorized Admin resolution, owning Donor acceptance when allocable, and non-Admin denial; see AS-13 and AS-14. | DR-03, DR-08, DR-22, DR-23, RQ-02, RQ-07 | NFR-SEC-01, NFR-DATA-01, NFR-TIME-01 | No escalation or Admin-resolution implementation or tests found. |
| FR-ADMIN-14 | For an escalated insufficient-stock dispute, an Admin may accept when portions are allocable, completing the reservation without exceeding stock, or reject without penalty when portions are not allocable, closing the dispute without completing the reservation. After escalation, the owning Donor may still accept when portions are allocable. The first valid Donor or Admin resolution closes the dispute; later attempts return a conflict. Non-Admins cannot perform Admin resolution. | Admin; owning Donor | MVP | Approved: DR-23 amendment to FR-ADMIN-13 | Missing | Verify: verify both Admin outcomes, Donor acceptance, non-Admin denial, and conflict after the first valid resolution; see AS-14. | DR-03, DR-08, DR-22, DR-23, RQ-02, RQ-07 | NFR-SEC-01, NFR-DATA-01 | No DR-23 resolution or concurrency tests found; AS-14 is unverified. |

## Reservation lifecycle, no-shows, and system operations

FR-SYS-10 records the DR-23 exception to the general countable-rejection
wording in FR-SYS-07 and FR-REC-14. DR-23 also permits the owning Donor to
accept after escalation as specified in FR-ADMIN-14.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-SYS-01 | Change an `OPEN` listing to `EXPIRED` after its pickup deadline. | System | MVP | Approved: DR-25 (current behavior only) | Observed in lifecycle sweep | Verify: test deadline boundary and delayed processing. | DR-04, RQ-01, DR-25 | NFR-TIME-01, NFR-OBS-02 | Deadline-expiry lifecycle coverage exists; deployed worker behavior is unverified. |
| FR-SYS-02 | Enforce deadline eligibility in API requests independently of scheduled processing. | System | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: identify affected operations and test eligibility before and after the deadline without a worker sweep. | RQ-01, DR-25 | NFR-TIME-01, NFR-API-01 | Complete API deadline-enforcement matrix is absent. |
| FR-SYS-03 | Mark a still-`RESERVED` reservation `NO_SHOW` at the DR-02 cutoff. Set `no_show_at` to scheduled pickup plus 15 minutes, independent of when processing runs; if no pickup time exists, use the listing-deadline fallback. Completion before the cutoff remains allowed. | System | MVP | Approved: DR-02 and DR-37 no-show timing | Partial: state transition uses the cutoff; `no_show_at` records job execution time | Verify the occurrence timestamp and status before, at, and after the cutoff, including delayed processing and fallback. | DR-02, DR-30, DR-37, RQ-01, RQ-05, RQ-20 | NFR-DATA-01, NFR-TIME-01 | Existing tests cover transition boundaries but do not assert occurrence-time `no_show_at`. |
| FR-SYS-04 | Recalculate listing status from total, reserved, completed portions, and deadline while preserving terminal `CANCELLED`. | System | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: test stock/status matrix and terminal behavior on each changing path. | DR-02, DR-12, RQ-01, DR-25 | NFR-DATA-01 | AS-09 partially verified; direct recalculation guard, cancelled edit, and dispute-resolution paths lack direct regression evidence. |
| FR-SYS-05 | Run the existing 60-second in-process lifecycle worker in the development Container App with minimum replicas 0 and maximum replicas 1. Use SQL login credentials from a Container Apps secret, and run migrations and Admin seed in a one-off Container Apps Job before traffic. | System operator | MVP | Approved: DR-04, DR-18, DR-19, and DR-20 | Partial; deployment configuration absent | Verify the selected SQL login secret and pre-traffic migration/seed Job; verify scale-to-zero behavior. | DR-04, DR-18, DR-19, DR-20 | NFR-OBS-02, NFR-DEP-01 | Deployment and scale-to-zero behavior are unverified; the approved mechanism is documented, not implemented. |
| FR-SYS-06 | Prevent concurrent over-allocation while permitting partial reservations. | System | MVP | Approved: DR-03 partial reservations within stock | Observed | Verify: test separate-session requests and the exact scenario selected for acceptance. | DR-03, RQ-01, RQ-02 | NFR-DATA-01 | AS-02 stock integrity verified by `test_concurrent_partial_reservations_never_exceed_stock`; AS-01 exact sequence remains unverified. |
| FR-SYS-07 | Block new Recipient reservations for three days after three countable no-shows in any rolling 30-day span. Pending disputes do not count; accepted disputes become `COMPLETED`; rejected disputes remain countable except when DR-23 applies. Later qualifying no-shows restart the block. The 48-hour general-dispute and DR-22 insufficient-stock escalation paths remain pending and excluded until resolution. | System | MVP | Approved: DR-08, DR-22, DR-23, DR-37, and DR-39 | Partial: base penalty calculation exists; escalation and `penalty_exempt` model are missing | Verify rolling boundaries, occurrence-time semantics, both escalations, and the DR-23 exception. | DR-08, DR-22, DR-23, DR-37, DR-39, RQ-01, RQ-02, RQ-05, RQ-07 | NFR-DATA-01, NFR-TIME-01 | Base penalty calculation is observed; escalation paths and exception are not implemented. |
| FR-SYS-08 | Expose liveness at `GET /health/live`. | System operator | MVP | Approved: DR-25 (current behavior only) | Observed | Verify: verify liveness response locally and in the development deployment. | DR-06, RQ-01, DR-25 | NFR-OBS-01, NFR-DEP-01 | Health test exists; deployed behavior is unverified; AS-12. |
| FR-SYS-09 | Expose `GET /health/ready`; return HTTP 200 when the database is reachable and HTTP 503 otherwise. | System operator | MVP | Approved: DR-06 readiness behavior | Observed | Verify: verify reachable and unavailable database cases locally and in the development deployment. | DR-06, DR-19, DR-20 | NFR-OBS-01, NFR-DEP-01 | SQL Server-backed reachable/unavailable tests exist; deployed behavior remains unverified; AS-12. |
| FR-SYS-10 | When an Admin rejects an escalated insufficient-stock dispute because portions are not allocable, the closed dispute's no-show does not count toward penalties. This is an exception to the general rejection policy in FR-SYS-07 and FR-REC-14. | System; Admin | MVP | Approved: DR-23 exception to DR-08 | Missing | Verify: verify the exception is excluded from penalty calculations and ordinary rejected no-shows remain countable; see AS-14. | DR-08, DR-22, DR-23, RQ-02, RQ-07 | NFR-DATA-01 | Existing penalty logic counts rejected no-shows; no DR-23 exception test found. |

## Recipient AI recommendations

DR-16 approves Recipient AI MVP scope, not every detailed behavior below.
DR-09 prohibits unsupported ingredient, cuisine, allergen, and food-safety
claims. DR-14 blocks publication until its conditions are satisfied.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-AI-REC-01 | Interpret Recipient food requests and return responses in Turkish. | Recipient | MVP | Approved: DR-16 and DR-36 | Partial: backend interpretation exists; prompts require English output; no UI | Verify Turkish queries and responses with the approved category list. | DR-16, DR-21, DR-36, RQ-01, RQ-13 | NFR-PRIV-01, NFR-API-01 | Turkish output and Recipient AI UI are not implemented or tested. |
| FR-AI-REC-02 | Recommend only eligible, open listings that match the Recipient's stated preferences, without guessing unstated criteria. | Recipient | MVP | Approved: DR-16 and DR-36 | Partial: backend ranking exists; no UI or full acceptance coverage | Verify eligibility, relevance, and the absence of unsupported inference. | DR-16, DR-21, DR-36, RQ-01, RQ-13 | NFR-PRIV-01, NFR-API-01 | Endpoint filters open listings and positive stock; end-to-end behavior is untested. |
| FR-AI-REC-03 | Return only actual eligible database listings and Donor-provided listing values; do not send personal data to the provider. | Recipient | MVP | Approved: DR-09, DR-16, and DR-36 | Partial: candidate IDs are constrained; original query may contain personal data; no UI | Verify returned values and that provider-bound data contains no personal data. | DR-09, DR-16, DR-36, RQ-01, RQ-13, RQ-15 | NFR-DATA-01, NFR-PRIV-01 | Candidate IDs are constrained; personal-data exclusion is not enforced or tested. |
| FR-AI-REC-04 | Apply eligibility before ranking and return only open, available listings whose deadlines have not passed. | Recipient | MVP | Approved: DR-16 and DR-36 | Partial: backend filters open listings and positive stock; no UI or matching tests | Verify approved-Recipient access, open state, deadline, and available stock. | DR-16, DR-21, DR-36, RQ-01, RQ-13 | NFR-SEC-01, NFR-PRIV-01 | Backend filters are observed; acceptance tests and UI are absent. |
| FR-AI-REC-05 | Explain matches using Donor-written food information; do not infer allergens or make unsupported ingredient, cuisine, or food-safety claims. | Recipient | MVP | Approved: DR-09, DR-16, and DR-36 | Missing user-facing feature | Verify explanations against Donor text and reject unsupported food claims. | DR-09, DR-16, DR-36, RQ-01, RQ-13 | NFR-PRIV-01 | No explanation UI or matching automated tests. |
| FR-AI-REC-06 | When there are no eligible results, show a clear message and return the user to the normal listing view. | Recipient | MVP | Approved: DR-16 and DR-36 | Missing AI results UI | Verify the no-result message and normal-list fallback. | DR-16, DR-36, RQ-01, RQ-14 | NFR-PRIV-01 | No AI results UI or matching automated tests. |
| FR-AI-REC-07 | Use the normal reservation flow when a recommendation is selected. | Recipient | MVP | Partial: DR-16 MVP scope | Missing recommendation UI | PA: test selection, normal reservation validation, and stock changes after recommendation. | DR-03, DR-16, RQ-01, RQ-14 | NFR-DATA-01, NFR-SEC-01 | No recommendation UI or matching automated tests. |
| FR-AI-REC-08 | Keep manual browsing usable when AI fails or returns no results; show a clear message and return to the normal listing view. | Recipient | MVP | Approved: DR-16 and DR-36 | Partial: manual browsing exists; AI fallback UI is missing | Verify service-error and no-result messages and continued manual browsing. | DR-16, DR-36, RQ-01, RQ-14 | NFR-PRIV-01, NFR-API-01 | No AI failure UI or matching automated tests. |
| FR-AI-REC-09 | Send no personal data to the provider and do not log prompts. | System | MVP | Approved: DR-14 and DR-36 | Partial: bounded listing fields are sent; free-text query may contain personal data; prompt-log verification absent | Verify provider-bound fields and application, CI, and deployment logs. | DR-14, DR-16, DR-36, RQ-01, RQ-03, RQ-15 | NFR-PRIV-01, NFR-SEC-05, NFR-OBS-01 | Personal-data exclusion and prompt-log controls are not verified; AI remains disabled. |
| FR-AI-REC-10 | Notify the user before AI processing; keep AI disabled by default and do not publish listings through AI. Enable only after DR-14 provider-retention conditions are verified and accepted. | Recipient; release owner | MVP | Approved: DR-14, DR-16, and DR-36 | Missing notice, feature flag, and provider acceptance evidence | Verify notice before processing, default-off behavior, no listing publication, no prompt logging, and accepted provider terms. | DR-14, DR-16, DR-36, RQ-01, RQ-03, RQ-15 | NFR-PRIV-01, NFR-SEC-05 | AI_ENABLED and release gates are not implemented; AI remains disabled by policy. |

## Deferred Donor AI drafting

DR-17 excludes Donor AI drafting from the current MVP implementation
sequence. DR-15 defers its language scope. The draft outcomes below are not
approved for implementation; DR-09 still applies if the capability is
reopened through human approval.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-AI-DON-01 | Create a listing draft from a Donor's natural-language description. | Donor | Deferred | Deferred: DR-17 | Deferred; no draft endpoint or service found | PA: if reopened, define and test creation from supported input. | DR-17 | NFR-PRIV-01 | Schemas exist; no feature implementation test found. |
| FR-AI-DON-02 | Let Donors edit or discard drafts before publishing. | Donor | Deferred | Deferred: DR-17 | Deferred | PA: if reopened, test edits and discard without publishing. | DR-17 | NFR-DATA-01 | No feature implementation test found. |
| FR-AI-DON-03 | Populate draft fields only from supported input and flag missing information. | Donor | Deferred | Deferred: DR-17 | Deferred | PA: if reopened, review supported inputs and missing-field cases. | DR-09, DR-17 | NFR-DATA-01, NFR-PRIV-01 | No feature implementation test found. |
| FR-AI-DON-04 | Create no listing until the Donor explicitly submits the reviewed form. | Donor | Deferred | Deferred: DR-17 | Deferred | PA: if reopened, test that review and discard alone create no listing. | DR-17 | NFR-DATA-01 | No feature implementation test found. |
| FR-AI-DON-05 | Publish an approved draft through normal listing validation. | Donor | Deferred | Deferred: DR-17 | Deferred | PA: if reopened, test valid submission and normal validation failures. | DR-17 | NFR-DATA-01, NFR-TIME-01 | No feature implementation test found. |
| FR-AI-DON-06 | Use only Donor-written food information and never infer allergens or make unsupported ingredient, cuisine, or food-safety claims. | Donor | Deferred | Deferred: DR-17; DR-09 restriction remains approved | Deferred | PA: if reopened, test output against Donor input and the DR-09 restrictions. | DR-09, DR-17 | NFR-PRIV-01 | No feature implementation test found. |
| FR-AI-DON-07 | Preserve manual listing creation if AI is unavailable. | Donor | Deferred | Deferred: DR-17 | Manual listing creation observed; AI draft feature deferred | PA: if reopened, test failure and continued manual creation. | DR-17 | NFR-API-01 | No Donor AI failure-path test found. |
| FR-AI-DON-08 | Accept and respond to Donor descriptions in an approved language scope. | Donor | Deferred | Deferred: DR-15 and DR-17 | Deferred | PA: if reopened, decide languages and test representative inputs. | DR-15, DR-17 | NFR-PRIV-01 | Language scope and feature tests are deferred. |
| FR-AI-DON-09 | Ask for missing information rather than inventing values. | Donor | Deferred | Deferred: DR-17 | Deferred | PA: if reopened, define missing-information interactions and test unsupported input. | DR-09, DR-17 | NFR-DATA-01 | No feature implementation test found. |

## Decision Required register

These are proposed questions for human review, not decision records. Resolved
items link to the approved decision and state any remaining open scope.

| ID | Decision Required |
|---|---|
| RQ-01 | RESOLVED by DR-25: approve current code-observed functional behavior in bulk only; specific decisions apply on top. |
| RQ-02 | RESOLVED by DR-22 and DR-23 for insufficient-stock handover disputes. |
| RQ-03 | RESOLVED by DR-36: `AI_ENABLED` defaults off; AI never publishes listings. |
| RQ-04 | RESOLVED by DR-26: do not move a deadline before existing pickup times; notify affected Recipients and allow penalty-free cancellation. |
| RQ-05 | RESOLVED by DR-37: `no_show_at` is the cutoff, independent of job execution time. |
| RQ-06 | RESOLVED by DR-38: the 24-hour boundary is inclusive. |
| RQ-07 | RESOLVED by DR-22/23 for insufficient-stock disputes and DR-39 for other pending disputes after 48 hours. |
| RQ-08 | RESOLVED by DR-31: continue after the first page with "Load more". |
| RQ-09 | RESOLVED by DR-28 as amended by DR-41: route repeat reservations to editing, enforce at most one active reservation per Recipient organization/listing, and apply the 3-per-Europe/Istanbul-day creation limit. |
| RQ-10 | RESOLVED by DR-27: retain the existing pickup date unless explicitly changed. |
| RQ-11 | RESOLVED by DR-32: show users by name and email on the organization detail page. |
| RQ-12 | RESOLVED by DR-33: store block reason, acting Admin, and action time (option A). |
| RQ-13 | RESOLVED by DR-36: Turkish response and only eligible, open listings. |
| RQ-14 | RESOLVED by DR-36: clear no-result/error message and fallback to the normal listing view. |
| RQ-15 | RESOLVED by DR-14 and DR-36: no personal data to the provider; preserve notice, no-prompt-logging, and retention gates. |
| RQ-16 | RESOLVED by DR-34 (owner decision): accept the code-derived Donor permission matrix as written; inform the mentor, who may override it. |
| RQ-17 | RESOLVED by DR-35: invalidate copied sessions with `token_version` on logout and Admin block. |
| RQ-18 | RESOLVED by DR-40: re-application by rejected organizations is Post-MVP/Deferred. |
| RQ-19 | RESOLVED by DR-29: warn and disable Reserve if penalty lookup fails. |
| RQ-20 | RESOLVED by DR-30: pickup confirmation is informational/idempotent; reason codes are optional. |

DR-23 amends the DR-22 insufficient-stock outcome: after escalation, the
dispute also ends if the owning Donor validly accepts it. DR-39 applies a
separate 48-hour escalation clock to all other pending disputes.

## Evidence and approval record

BL-FR-01 inventory validation on 2026-12-17 recorded 88 original IDs and a
79 MVP / 9 Deferred split. BL-DEC-22 subsequently added FR-ADMIN-13;
BL-DEC-23 added FR-ADMIN-14 and FR-SYS-10. The 2026-12-28 mentor approval
recorded 91 unique IDs: 82 MVP and 9 Deferred. The comparison below checks
that the 88 original IDs and three later additions are preserved and counts
the current scope; it does not prove implementation or behavioral acceptance.

```powershell
$pattern = 'FR-[A-Z-]+-\d{2}'
$diff = git diff --unified=0 -- docs\functional-requirements.md
$old = @($diff | Where-Object { $_ -cmatch "^-\| ($pattern) \|" } | ForEach-Object { [regex]::Match($_, $pattern).Value })
$rows = @(Get-Content docs\functional-requirements.md | Where-Object { $_ -cmatch "^\| ($pattern) \|" })
$new = @($rows | ForEach-Object { [regex]::Match($_, $pattern).Value })
$added = @('FR-ADMIN-13', 'FR-ADMIN-14', 'FR-SYS-10')
$changes = @(Compare-Object ($old | Sort-Object) ($new | Where-Object { $_ -notin $added } | Sort-Object))
$mvp = @($rows | Where-Object { $_ -match '\| MVP \|' }).Count
$deferred = @($rows | Where-Object { $_ -match '\| Deferred \|' }).Count
"Original=$($old.Count); current=$($new.Count); unique=$(@($new | Select-Object -Unique).Count); differences=$($changes.Count); MVP=$mvp; Deferred=$deferred"
if ($old.Count -ne 88 -or $new.Count -ne 91 -or @($new | Select-Object -Unique).Count -ne 91 -or $changes.Count -ne 0 -or @($new | Where-Object { $_ -in $added }).Count -ne 3 -or $mvp -ne 82 -or $deferred -ne 9) { exit 1 }
```

The existing Admin UI submits an optional moderation reason, but the backend
does not persist it. DR-33 approves recording the reason, acting Admin, and
action time; BL-FR-10 and BL-CORE-04 remain implementation work. The
requirement and traceability evidence distinguish observed code behavior from
acceptance tests.

DR-23 selects option B, a `penalty_exempt` field; implementation and migration
work remain outstanding. This updates the historical data-model question
without changing the original DR-23 behavior.

RQ-01 through RQ-20 are resolved in the register above, including the
existing DR-22/DR-23 resolution of RQ-02 and the owner decision for RQ-16.
RQ-18 is explicitly Post-MVP.
Acceptance evidence is still required for approved behavior; source
inspection and historical test results do not constitute new acceptance
evidence.
