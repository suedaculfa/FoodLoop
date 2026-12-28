---
title: FoodLoop Functional Requirements
description: Draft functional requirements with scope, approval, implementation, acceptance, and evidence
ms.date: 2026-12-17
---

## Document control and approval boundary

> **Status: DRAFT for human review.** BL-FR-01 authorizes refinement of this
> specification; it does not approve the requirements or their acceptance
> criteria. DR-01 through DR-18, DR-22, and DR-23 remain approved only as
> recorded in [decisions](./decisions.md). DR-19 through DR-21 remain OPEN.
> BL-DEC-22 and BL-DEC-23 authorize documentation of the approved
> insufficient-stock decision and its amendment.

This specification preserves the 88 existing requirement IDs and adds
FR-ADMIN-13 for DR-22 and FR-ADMIN-14 and FR-SYS-10 for DR-23. It proposes
82 MVP requirements and retains nine Donor AI requirements as Deferred under
DR-15 and DR-17. MVP scope is a proposal except where an approved decision expressly
establishes it. Recipient AI recommendations are in MVP under
DR-16. **AI publication remains blocked** until the notice, no-prompt-logging,
and provider-retention conditions of DR-14 are verified and the provider
conditions accepted.

The historical [FRS](<./archive/FoodLoop_Functional_Requirements_Specification.docx>)
and [BRD/TDD](<./archive/FoodLoop – Food Waste Redistribution Platform (1).docx>)
remain archived; see the [supersession note](./archive/README.md).

### Reading the requirement tables

* **Approval: Draft** means no approval of the complete outcome is recorded.
* **Approval: Partial** identifies an approved decision's exact portion;
  other statements and criteria remain draft.
* **Approval: Approved** applies only to the explicitly identified decision
  outcome, not to additional proposed criteria.
* **Approval: Deferred** records an approved scope exclusion, not approval of
  the deferred feature's behavior.
* **Implementation: Observed** means behavior was observed in source, not
  that it is accepted or fully verified. Partial and Missing identify known
  gaps. Deferred does not claim that every related code fragment is absent.
* **PA** means Pending Approval. All criteria marked PA are proposals for human
  review, including examples of how approved decision outcomes could be tested.
  An approved decision itself is not made pending by this label.
* **Decision Required** identifies unresolved questions. `RQ-*` labels are
  proposed discussion identifiers from the research decision register, not
  approved or replacement decision records.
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
| FR-AUTH-01 | Register a Donor or Recipient organization with its initial user; create both records together. | Prospective user | MVP | Draft | Observed | PA: valid registration creates both records; a failed registration creates neither. | RQ-01, RQ-18 | NFR-DATA-01, NFR-SEC-02 | Recipient registration test exists; atomic failure and Donor cases need evidence. |
| FR-AUTH-02 | Assign new organizations `PENDING`; protected organization operations remain unavailable until approval. | Prospective user | MVP | Draft | Observed | PA: a new organization is pending and its protected operations are denied before approval. | RQ-01, RQ-16 | NFR-SEC-01 | Registration test exists; organization-status access matrix is unverified; AS-11. |
| FR-AUTH-03 | Create one initial user account per new organization for MVP. | Prospective user | MVP | Draft | Observed | PA: registration creates one initial account; clarify whether subsequent user creation is in scope. | RQ-01 | NFR-DATA-01 | Recipient registration test exists; one-account boundary needs evidence. |
| FR-AUTH-04 | Validate, trim, and lowercase registration email before storage. | Prospective user | MVP | Draft | Observed | PA: verify invalid, mixed-case, and surrounding-whitespace inputs and stored values. | RQ-01 | NFR-DATA-01 | Registration test exists; normalization boundaries remain unverified. |
| FR-AUTH-05 | Require a valid organization name and address for Donor registration. | Prospective Donor | MVP | Draft | Observed | PA: accept valid details and reject missing or invalid values; define validity boundaries. | RQ-01, RQ-16 | NFR-DATA-01 | Donor field boundaries need evidence. |
| FR-AUTH-06 | Authenticate with email and password; invalid credentials receive an authentication failure. | User | MVP | Draft | Observed | PA: valid credentials authenticate; incorrect credentials are rejected. | RQ-01 | NFR-SEC-01, NFR-SEC-02 | Login and incorrect-password tests exist. |
| FR-AUTH-07 | Deny login and protected operations to inactive users. | User | MVP | Draft | Observed | PA: an inactive account cannot log in or perform protected operations. | RQ-01, RQ-16 | NFR-SEC-01 | Inactive-account authorization tests are missing. |
| FR-AUTH-08 | Deliver the JWT access token in an HttpOnly cookie and enforce its configured expiry. | User | MVP | Partial: DR-11 development cookie and origin policy | Partial; deployment settings remain to verify | PA: inspect cookie attributes and reject an expired token; verify DR-11 in development. | DR-11, RQ-01 | NFR-SEC-01, NFR-SEC-04 | Cookie tests exist; deployed behavior and expiry evidence remain incomplete; AS-12. |
| FR-AUTH-09 | Allow an authenticated user to log out; reject subsequent protected requests using the cleared session. | User | MVP | Draft | Observed cookie clearing | PA: after logout, a request without the cleared cookie is denied; decide copied-token behavior. | RQ-01, RQ-17 | NFR-SEC-01, NFR-SEC-04 | Logout and copied-token revocation evidence is absent; Decision Required: RQ-17. |
| FR-AUTH-10 | Return the current user's identity, role, active state, and organization details. | User | MVP | Draft | Observed | PA: an authenticated user receives the documented fields; unauthenticated access is denied. | RQ-01 | NFR-SEC-01, NFR-API-01 | Current-user and unauthenticated tests exist; full field matrix needs evidence. |
| FR-AUTH-11 | Restrict protected operations to authorized roles and organization ownership. | User | MVP | Draft | Observed | PA: approve and test an operation-by-role and ownership denial matrix. | RQ-01, RQ-16 | NFR-SEC-01 | Basic unauthorized tests exist; full role and ownership matrix is missing. |
| FR-AUTH-12 | Permit organization-specific operations only for active users of an `APPROVED` organization. | Organization user | MVP | Draft | Observed | PA: pending, rejected, and suspended organizations are denied; approved active users are eligible. | RQ-01, RQ-16 | NFR-SEC-01 | AS-11 is not verified. |
| FR-AUTH-13 | Route authenticated users to their role dashboard and unauthenticated users to login. | User | MVP | Draft | Observed | PA: cover each role, unauthenticated access, and loading state. | RQ-01 | NFR-SEC-01 | Frontend role-routing tests are absent. |
| FR-AUTH-14 | Reject registration passwords shorter than eight characters. | Prospective user | MVP | Draft | Observed | PA: reject seven characters and accept eight when other validation succeeds. | RQ-01 | NFR-SEC-02 | Registration boundary tests are absent. |
| FR-AUTH-15 | Reject registration full names shorter than two characters. | Prospective user | MVP | Draft | Observed | PA: test one- and two-character names and clarify whitespace handling. | RQ-01 | NFR-DATA-01 | Name boundary tests are absent. |
| FR-AUTH-16 | Reject a registration email already in use. | Prospective user | MVP | Draft | Observed | PA: normalized duplicates are rejected without creating records. | RQ-01 | NFR-DATA-01 | Duplicate and normalization tests are absent. |
| FR-AUTH-17 | Use the user's full name as the organization name when a Recipient omits one. | Prospective Recipient | MVP | Draft | Observed | PA: test omitted, blank, and supplied names; clarify blank handling. | RQ-01 | NFR-DATA-01 | Default and boundary tests are absent. |
| FR-AUTH-18 | Use the login email as organization contact email when none is provided. | Prospective organization user | MVP | Draft | Observed | PA: test omitted and supplied contact email values. | RQ-01 | NFR-DATA-01 | Contact-email default tests are absent. |

## Donor listing management

DR-23 amends the dispute resolution described in FR-DON-11: the owning Donor
may also accept after escalation when portions are allocable; see FR-ADMIN-14
and AS-14.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-DON-01 | An approved Donor creates a listing with title, optional description, category, portions, pickup location, and future deadline. | Donor | MVP | Draft | Observed | PA: a valid listing is created; invalid required fields are rejected. | RQ-01, DR-21 | NFR-SEC-01, NFR-DATA-01, NFR-TIME-01 | Listing validation and authorization matrix needs evidence. |
| FR-DON-02 | A Donor updates only its own `OPEN` listing before its deadline; other states and owners are rejected. | Donor | MVP | Draft | Observed | PA: cover owned and non-owned listings, state and deadline; decide effects on existing pickup times. | RQ-01, RQ-04 | NFR-SEC-01, NFR-DATA-01, NFR-TIME-01 | Ownership and deadline-change boundaries need evidence; Decision Required: RQ-04. |
| FR-DON-03 | A Donor cancels only its own eligible listing and retains its record. Reject cancellation while an active `RESERVED` reservation exists. | Donor | MVP | Partial: DR-13 active-reservation guard | Observed | PA: reject cancellation with an active reservation without changing either record; test remaining eligibility conditions. | DR-13, RQ-01 | NFR-DATA-01, NFR-SEC-01 | AS-08 verified by `test_donor_cancellation_requires_no_active_reservations`; broader matrix remains open. |
| FR-DON-04 | Require a listing title of 2 to 200 characters. | Donor | MVP | Draft | Observed | PA: test lengths below, at, and above both limits and clarify whitespace. | RQ-01 | NFR-DATA-01 | Input-boundary tests are absent. |
| FR-DON-05 | Reject a portion-count reduction below portions already reserved or completed. | Donor | MVP | Partial: DR-03 stock limit | Observed | PA: test reductions below and equal to committed portions without overselling. | DR-03, RQ-01 | NFR-DATA-01 | Committed-stock edit boundaries need evidence. |
| FR-DON-06 | Retrieve the Donor organization's listings with status filtering and pagination. | Donor | MVP | Draft | API observed; dashboard requests first 50 | PA: test status filters and access beyond the first page under the selected UI policy. | RQ-01, RQ-08 | NFR-SEC-01, NFR-API-01 | Pagination and frontend interaction tests are absent; Decision Required: RQ-08. |
| FR-DON-07 | View details for a listing owned by the Donor organization. | Donor | MVP | Draft | Observed | PA: owned listing is returned; missing and non-owned listings are rejected. | RQ-01 | NFR-SEC-01, NFR-API-01 | Ownership and missing-record tests are absent. |
| FR-DON-08 | The owning Donor confirms a `RESERVED` reservation. | Donor | MVP | Draft; DR-07 approves the current API contract only | Observed | PA: define and test confirmation, repeated confirmation, and effects on later actions. | DR-07, RQ-01, RQ-20 | NFR-SEC-01, NFR-API-01 | Dedicated confirmation coverage is not established; Decision Required: RQ-20. |
| FR-DON-09 | The owning Donor marks an eligible reservation `COMPLETED`. | Donor | MVP | Partial: DR-01 owning Donor completes | Observed | PA: cover completion and rejection of Recipient and non-owning Donor actions. | DR-01, RQ-01, RQ-20 | NFR-SEC-01, NFR-DATA-01 | AS-03 partially verified: completion and non-owner covered; Recipient rejection unverified. |
| FR-DON-10 | The owning Donor retrieves pending no-show disputes for its listings. | Donor | MVP | Partial: DR-08 assigns resolution to owning Donor | Observed | PA: test ownership, pending filtering, and an empty result. | DR-08, RQ-01, RQ-07 | NFR-SEC-01, NFR-API-01 | Dedicated dispute-list test evidence is absent; AS-07 covers transitions, not listing. |
| FR-DON-11 | The owning Donor resolves normal disputes under DR-08. When the Donor confirms handover and portions are not allocable, return a clear conflict and leave the dispute `PENDING`, reservation state and stock unchanged, without accepting or automatically rejecting it. | Donor | MVP | Partial: DR-08 normal outcomes and DR-22 insufficient-stock policy | Partial: insufficient stock returns 409 and stays pending; escalation is missing | PA: verify insufficient and sufficient stock, unchanged state, ownership, and concurrent allocation; see AS-13. | DR-03, DR-08, DR-22, RQ-02, RQ-07 | NFR-DATA-01, NFR-SEC-01 | AS-07 partially verified by `test_completion_and_dispute_resolution`; insufficient-stock and AS-13 coverage not established. |
| FR-DON-12 | Require a food category of 2 to 100 characters. | Donor | MVP | Draft | Observed | PA: test length boundaries after category ownership and validation are decided. | DR-21, RQ-01 | NFR-DATA-01 | Boundary tests are absent; Decision Required: DR-21. |
| FR-DON-13 | Require a pickup location of 2 to 500 characters. | Donor | MVP | Draft | Observed | PA: test lengths below, at, and above both limits and clarify whitespace. | RQ-01 | NFR-DATA-01 | Input-boundary tests are absent. |
| FR-DON-14 | Require a positive portion count. | Donor | MVP | Draft | Observed | PA: accept a positive count and reject zero and negative counts. | RQ-01 | NFR-DATA-01 | Input-boundary tests are absent. |
| FR-DON-15 | Require a timezone-aware future pickup deadline and normalize it to UTC. | Donor | MVP | Draft | Observed | PA: test naive, past, boundary, and timezone-aware future timestamps. | RQ-01 | NFR-TIME-01 | Automated timezone and deadline boundary tests are absent. |

## Recipient discovery and reservations

DR-23 adds the non-countable rejection exception in FR-SYS-10 to the general
rejection rule in FR-REC-14; the original requirement remains unchanged.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-REC-01 | Approved Recipients browse `OPEN` listings whose deadlines are in the future. | Recipient | MVP | Draft; DR-07 approves the current API contract only | API observed; dashboard has a fixed first-page limit | PA: test eligibility at deadline boundaries and access beyond the first page under the selected policy. | DR-07, RQ-01, RQ-08 | NFR-SEC-01, NFR-TIME-01, NFR-API-01 | Browse and pagination interaction evidence is absent; Decision Required: RQ-08. |
| FR-REC-02 | An approved Recipient reserves positive portions and selects a valid pickup time. Multiple partial reservations are allowed; reserved plus completed portions must not exceed stock. | Recipient | MVP | Partial: DR-03 partial reservations and stock limit | Observed | PA: exercise partial allocations, stock limit, valid pickup, and selected same-Recipient experience. | DR-03, RQ-01, RQ-09 | NFR-DATA-01, NFR-TIME-01 | AS-01 partially verified by separate-session concurrency test; exact 4+6 sequence unverified. |
| FR-REC-03 | A Recipient cancels only its own active reservation and inventory is recalculated without reopening a `CANCELLED` listing. | Recipient | MVP | Partial: DR-12 terminal listing state | Observed | PA: test ownership, cancellation, inventory, and terminal listing preservation. | DR-03, DR-12, RQ-01 | NFR-DATA-01, NFR-SEC-01 | Cancellation and terminal-state tests exist; AS-09 remains partial. |
| FR-REC-04 | Filter available listings by category and location with consistent API and UI results. | Recipient | MVP | Draft | Partial: API and UI category matching differ | PA: test category, location, and paginated results after category policy is chosen. | DR-21, RQ-01, RQ-08 | NFR-API-01 | Filter consistency and frontend tests are absent; Decision Required: DR-21 and RQ-08. |
| FR-REC-05 | View an available listing or a listing on which the Recipient organization has a reservation. | Recipient | MVP | Draft | Observed | PA: test eligible, reserved, inaccessible, and missing listings. | DR-07, RQ-01 | NFR-SEC-01, NFR-API-01 | Detail-access matrix needs evidence. |
| FR-REC-06 | Listing responses report total, available, reserved, and completed portions accurately. | Recipient | MVP | Partial: DR-03 allocation limit | Observed | PA: compare all four quantities with known mixed reservation states. | DR-03, DR-07, RQ-01 | NFR-DATA-01, NFR-API-01 | Stock enrichment is not covered by automated tests. |
| FR-REC-07 | Reject reservations for nonexistent, non-`OPEN`, or expired listings. | Recipient | MVP | Draft | Observed | PA: test each rejection and unchanged inventory. | DR-07, RQ-01 | NFR-DATA-01, NFR-TIME-01 | Eligibility rejection matrix needs evidence. |
| FR-REC-08 | Reject a Recipient reservation against its own organization's listing. | Recipient | MVP | Draft | Observed | PA: reject same-organization requests without changing inventory. | DR-07, RQ-01 | NFR-SEC-01, NFR-DATA-01 | Ownership rejection evidence is incomplete. |
| FR-REC-09 | Reject requests exceeding available portions, including concurrent attempts, while permitting partial reservations. | Recipient | MVP | Partial: DR-03 stock limit and partial reservations | Observed | PA: test stock boundary, concurrent requests, and same-Recipient behavior under the selected UI policy. | DR-03, RQ-01, RQ-09 | NFR-DATA-01 | AS-02 stock integrity verified by separate-session test; same-Recipient UI is unresolved. |
| FR-REC-10 | Reject a scheduled pickup that is not in the future or is later than the listing deadline. | Recipient | MVP | Draft | Observed | PA: test time boundaries and decide how a changed listing deadline affects existing pickups. | DR-07, RQ-01, RQ-04, RQ-10 | NFR-TIME-01, NFR-DATA-01 | Pickup boundary and changed-deadline tests are absent; Decision Required: RQ-04. |
| FR-REC-11 | Retrieve organization reservations with status filtering and pagination. | Recipient | MVP | Draft | API observed; dashboard requests first 50 | PA: test status filters and access beyond the first page under the selected UI policy. | DR-07, RQ-01, RQ-08 | NFR-SEC-01, NFR-API-01 | Frontend pagination and filtering tests are absent. |
| FR-REC-12 | Edit portions of the organization's active reservation before the listing deadline without changing a terminal `CANCELLED` listing. | Recipient | MVP | Partial: DR-12 terminal listing state | Observed | PA: test stock limits, ownership, deadlines, and editing against a cancelled listing. | DR-12, RQ-01 | NFR-DATA-01, NFR-TIME-01 | Stock-safe edits and terminal cancellation paths have tests; cancelled-listing edit is unverified; AS-09. |
| FR-REC-13 | Return the organization's reservation restriction end time, or null when unrestricted. Three countable no-shows in a rolling 30-day window cause a three-day block; later qualifying no-shows restart it. | Recipient | MVP | Partial: DR-08 restriction policy | Observed | PA: test restricted, unrestricted, lookup-failure, window, and restart cases. | DR-08, RQ-01, RQ-05, RQ-19 | NFR-DATA-01, NFR-API-01 | AS-06 partially verified after rejected no-shows; rolling boundaries, API response, and failure UX remain open. |
| FR-REC-14 | Dispute the organization's `NO_SHOW` within 24 hours of `no_show_at`; pending does not count, accepted completes, and rejected remains countable. For the DR-22 insufficient-stock case, show a clear "Under review" status while the dispute remains pending, including after escalation. | Recipient | MVP | Partial: DR-08 policy and DR-22 insufficient-stock visibility | Partial: dispute transitions exist; insufficient-stock review status is missing | PA: test the chosen window boundary, penalty treatment, accepted/rejected outcomes, and DR-22 status visibility. | DR-08, DR-22, RQ-01, RQ-02, RQ-05, RQ-06, RQ-07 | NFR-DATA-01, NFR-TIME-01 | AS-07 partially verified for transitions; exact boundary, pending penalty, and AS-13 visibility unverified. |
| FR-REC-15 | Change the scheduled pickup time of the organization's active reservation before the listing deadline. | Recipient | MVP | Draft | Observed; UI date reconstruction has a known gap | PA: test unchanged date on portion edit and explicit date selection under the chosen policy. | DR-07, RQ-01, RQ-04, RQ-10 | NFR-TIME-01, NFR-DATA-01 | Frontend date-edit interaction is unverified; Decision Required: RQ-10. |

## Administration and organization management

DR-23 amends FR-ADMIN-13: an owning Donor can also accept after escalation
when portions are allocable. The earlier platform-operator open item in that
row is superseded; Admin means the existing Admin role. FR-ADMIN-14 records
the amended resolution outcomes.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-ADMIN-01 | Approve a `PENDING` organization and record the reviewer and time. | Admin | MVP | Draft | Observed | PA: approve a pending organization, record reviewer and time, and reject invalid states. | RQ-01 | NFR-SEC-01, NFR-TIME-01 | Approval transition and authorization tests are absent. |
| FR-ADMIN-02 | Reject a `PENDING` organization and record the reviewer and time. | Admin | MVP | Draft | Observed | PA: test rejection, reviewer and time, invalid states, and selected reapplication scope. | RQ-01, RQ-18 | NFR-SEC-01, NFR-TIME-01 | Rejection and reapplication tests are absent; Decision Required: RQ-18. |
| FR-ADMIN-03 | List organizations, optionally filtered by verification status. | Admin | MVP | Draft | Observed | PA: test Admin access, each supported filter, and empty results. | RQ-01 | NFR-SEC-01, NFR-API-01 | Organization-list authorization and filter tests are absent. |
| FR-ADMIN-04 | Suspend an `APPROVED` organization. | Admin | MVP | Draft | Observed | PA: suspend an approved organization; test invalid states and denied subsequent access. | RQ-01 | NFR-SEC-01, NFR-DATA-01 | Suspension transition has partial lifecycle coverage; full access matrix is absent. |
| FR-ADMIN-05 | On Donor suspension, cancel its active listings and related `RESERVED` reservations. | Admin | MVP | Draft | Observed | PA: verify the related changes and no-show/penalty treatment on suspension. | DR-08, RQ-01 | NFR-DATA-01 | AS-10 partially verified; direct no-penalty assertion is absent. |
| FR-ADMIN-06 | On Recipient suspension, cancel active reservations and release or expire affected listings without reopening a `CANCELLED` listing. | Admin | MVP | Partial: DR-12 terminal listing state | Observed | PA: verify cancellation, inventory, terminal preservation, and no penalty. | DR-08, DR-12, RQ-01 | NFR-DATA-01 | AS-10 partially verified by suspension test; direct no-penalty assertion is absent. |
| FR-ADMIN-07 | Reinstate a `SUSPENDED` organization to `APPROVED`. | Admin | MVP | Draft | Observed | PA: test reinstatement, invalid source states, and restored access. | RQ-01 | NFR-SEC-01 | Reinstatement and authorization tests are absent. |
| FR-ADMIN-08 | Block a user account so protected operations are denied. | Admin | MVP | Draft | API observed; UI cannot identify user ID; submitted reason is not stored | PA: identify the intended user, block it, and deny protected operations; decide reason policy separately. | RQ-01, RQ-11, RQ-12 | NFR-SEC-01 | User-identification and block tests are absent; Decision Required: RQ-11/12. |
| FR-ADMIN-09 | Prevent an Admin from blocking their own account. | Admin | MVP | Draft | Observed | PA: reject self-block without changing account state. | RQ-01 | NFR-SEC-01 | Self-block regression test is absent. |
| FR-ADMIN-10 | Unblock a user without changing organization verification state. | Admin | MVP | Draft | API observed; UI cannot identify user ID | PA: unblock the intended user without reinstating a suspended organization. | RQ-01, RQ-11 | NFR-SEC-01 | AS-11 is unverified; Decision Required: RQ-11. |
| FR-ADMIN-11 | View total portions distributed as the sum of `reserved_portions` in `COMPLETED` reservations. | Admin | MVP | Approved: DR-05 completed-portions statistic | Missing | PA: test the Admin-only aggregate, empty total, and accepted disputes. | DR-05, RQ-01 | NFR-SEC-01, NFR-DATA-01 | No implementation or test found; BL-ADMIN-01. |
| FR-ADMIN-12 | Trigger a lifecycle sweep manually and receive sweep counts. | Admin | MVP | Draft | Observed | PA: test authorization, counts, and failure response. | RQ-01 | NFR-SEC-01, NFR-OBS-02 | Manual sweep authorization and result tests are absent. |
| FR-ADMIN-13 | Escalate an unresolved insufficient-stock dispute to Admin after 48 hours from the first failed Donor acceptance attempt due to insufficient stock. It remains `PENDING`, is not automatically closed or rejected, and remains excluded from penalties until an Admin resolves it. An Admin resolves escalated cases; non-Admin users cannot perform that Admin resolution. | System; Admin | MVP | Approved: DR-22 insufficient-stock escalation and Admin resolution | Missing | PA: verify the 48-hour escalation, continued pending state and penalty exclusion, Admin resolution, and non-Admin denial; see AS-13. | DR-03, DR-08, DR-22, RQ-02, RQ-07 | NFR-SEC-01, NFR-DATA-01, NFR-TIME-01 | No escalation or Admin-resolution implementation or tests found; platform operator role and permissions require human review. |
| FR-ADMIN-14 | For an escalated insufficient-stock dispute, an Admin may accept when portions are allocable, completing the reservation without exceeding stock, or reject without penalty when portions are not allocable, closing the dispute without completing the reservation. After escalation, the owning Donor may still accept when portions are allocable. The first valid Donor or Admin resolution closes the dispute; later attempts return a conflict. Non-Admins cannot perform Admin resolution. | Admin; owning Donor | MVP | Approved: DR-23 amendment to FR-ADMIN-13 | Missing | PA: verify both Admin outcomes, Donor acceptance, non-Admin denial, and conflict after the first valid resolution; see AS-14. | DR-03, DR-08, DR-22, DR-23, RQ-02, RQ-07 | NFR-SEC-01, NFR-DATA-01 | No DR-23 resolution or concurrency tests found; AS-14 is unverified. |

## Reservation lifecycle, no-shows, and system operations

FR-SYS-10 records the DR-23 exception to the general countable-rejection
wording in FR-SYS-07 and FR-REC-14. DR-23 also permits the owning Donor to
accept after escalation as specified in FR-ADMIN-14.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-SYS-01 | Change an `OPEN` listing to `EXPIRED` after its pickup deadline. | System | MVP | Partial: DR-04 development worker policy | Observed in lifecycle sweep | PA: test deadline boundary and delayed processing. | DR-04, RQ-01 | NFR-TIME-01, NFR-OBS-02 | Deadline-expiry lifecycle coverage exists; deployed worker behavior is unverified. |
| FR-SYS-02 | Enforce deadline eligibility in API requests independently of scheduled processing. | System | MVP | Draft | Observed | PA: identify affected operations and test eligibility before and after the deadline without a worker sweep. | RQ-01 | NFR-TIME-01, NFR-API-01 | Complete API deadline-enforcement matrix is absent. |
| FR-SYS-03 | Mark a still-`RESERVED` reservation `NO_SHOW` 15 minutes after its scheduled pickup time; if absent, use the listing deadline. Completion before the cutoff remains allowed. | System | MVP | Partial: DR-02 cutoff, fallback, and listing outcomes | Observed | PA: test before, at, and after cutoff, fallback, inventory, and the selected event timestamp. | DR-02, RQ-01, RQ-05 | NFR-DATA-01, NFR-TIME-01 | AS-04 partially verified at 14m59s/15m/15m01s; `no_show_at` not asserted. AS-05 fallback verified. |
| FR-SYS-04 | Recalculate listing status from total, reserved, completed portions, and deadline while preserving terminal `CANCELLED`. | System | MVP | Partial: DR-12 terminal state and DR-02 no-show outcomes | Observed | PA: test stock/status matrix and terminal behavior on each changing path. | DR-02, DR-12, RQ-01, RQ-20 | NFR-DATA-01 | AS-09 partially verified; direct recalculation guard, cancelled edit, and dispute-resolution paths lack direct regression evidence. |
| FR-SYS-05 | Run the existing 60-second in-process lifecycle worker in the development Container App with minimum replicas 0 and maximum replicas 1. | System operator | MVP | Approved: DR-04 development worker policy | Partial; deployment configuration absent | PA: verify worker behavior with one replica and while scaled to zero. | DR-04, DR-18, DR-19, DR-20 | NFR-OBS-02, NFR-DEP-01 | Development deployment and scale-to-zero behavior are unverified; DR-19/20 remain open deployment decisions. |
| FR-SYS-06 | Prevent concurrent over-allocation while permitting partial reservations. | System | MVP | Approved: DR-03 partial reservations within stock | Observed | PA: test separate-session requests and the exact scenario selected for acceptance. | DR-03, RQ-01, RQ-02 | NFR-DATA-01 | AS-02 stock integrity verified by `test_concurrent_partial_reservations_never_exceed_stock`; AS-01 exact sequence remains unverified. |
| FR-SYS-07 | Block new Recipient reservations for three days after three countable no-shows in any rolling 30-day span. Pending disputes do not count; accepted disputes become `COMPLETED`; rejected disputes remain countable; later qualifying no-shows restart the block. The DR-22 insufficient-stock dispute remains pending and excluded from penalties after its 48-hour escalation until an Admin resolves it. | System | MVP | Approved: DR-08 stated policy and DR-22 pending exclusion after escalation | Partial: DR-08 penalty calculation observed; DR-22 escalation missing | PA: test rolling boundaries, pending/accepted/rejected disputes, restart, occurrence-time semantics, and exclusion after DR-22 escalation. | DR-08, DR-22, RQ-01, RQ-02, RQ-05, RQ-07 | NFR-DATA-01, NFR-TIME-01 | AS-06 partially verified after rejected no-shows; rolling, pending, restart, and AS-13 escalation boundaries are unverified. |
| FR-SYS-08 | Expose liveness at `GET /health/live`. | System operator | MVP | Draft; DR-06 approves readiness, not this entire outcome | Observed | PA: verify liveness response locally and in the development deployment. | DR-06, RQ-01 | NFR-OBS-01, NFR-DEP-01 | Health test exists; deployed behavior is unverified; AS-12. |
| FR-SYS-09 | Expose `GET /health/ready`; return HTTP 200 when the database is reachable and HTTP 503 otherwise. | System operator | MVP | Approved: DR-06 readiness behavior | Observed | PA: verify reachable and unavailable database cases locally and in the development deployment. | DR-06, DR-19, DR-20 | NFR-OBS-01, NFR-DEP-01 | SQL Server-backed reachable/unavailable tests exist; deployed behavior remains unverified; AS-12. |
| FR-SYS-10 | When an Admin rejects an escalated insufficient-stock dispute because portions are not allocable, the closed dispute's no-show does not count toward penalties. This is an exception to the general rejection policy in FR-SYS-07 and FR-REC-14. | System; Admin | MVP | Approved: DR-23 exception to DR-08 | Missing | PA: verify the exception is excluded from penalty calculations and ordinary rejected no-shows remain countable; see AS-14. | DR-08, DR-22, DR-23, RQ-02, RQ-07 | NFR-DATA-01 | Existing penalty logic counts rejected no-shows; no DR-23 exception test found. |

## Recipient AI recommendations

DR-16 approves Recipient AI MVP scope, not every detailed behavior below.
DR-09 prohibits unsupported ingredient, cuisine, allergen, and food-safety
claims. DR-14 blocks publication until its conditions are satisfied.

| ID | Requirement statement | Actor | Scope | Approval | Implementation | Acceptance criteria | Related DR/RQ | Related NFRs | Test evidence and gaps |
|---|---|---|---|---|---|---|---|---|---|
| FR-AI-REC-01 | Interpret Recipient food requests in Turkish or English without requiring platform category labels. | Recipient | MVP | Partial: DR-16 MVP scope | Partial: backend interpretation exists; no UI; prompt specifies English output | PA: review representative Turkish and English requests and category-independent examples. | DR-16, DR-21, RQ-01, RQ-13 | NFR-PRIV-01, NFR-API-01 | No matching automated test or Recipient AI UI; Decision Required: DR-21 and RQ-13. |
| FR-AI-REC-02 | Rank eligible listings by stated preferences without guessing unstated criteria. | Recipient | MVP | Partial: DR-16 MVP scope | Partial: backend ranking and keyword fallback; no UI | PA: review relevance, unstated preferences, eligibility, and documented candidate limits. | DR-16, DR-21, RQ-01, RQ-13 | NFR-PRIV-01, NFR-API-01 | No matching automated test or Recipient AI UI. |
| FR-AI-REC-03 | Return only actual database listings and Donor-provided listing values. | Recipient | MVP | Partial: DR-09 food facts and DR-16 scope | Partial: candidate IDs constrained to database records; no UI | PA: test invalid IDs, stored values, and stale or inaccessible candidates. | DR-09, DR-16, DR-21, RQ-01, RQ-13 | NFR-DATA-01, NFR-PRIV-01 | No matching automated test or Recipient AI UI. |
| FR-AI-REC-04 | Apply eligibility before ranking and do not return inaccessible listings. | Recipient | MVP | Partial: DR-16 MVP scope | Partial: endpoint gates to approved Recipients and matches open listings; candidate selection is capped | PA: test inaccessible, expired, unavailable, and capped candidate cases. | DR-16, DR-21, RQ-01, RQ-13 | NFR-SEC-01, NFR-PRIV-01 | No matching automated test or Recipient AI UI. |
| FR-AI-REC-05 | Explain matches using Donor-written food information; do not infer allergens or make unsupported ingredient, cuisine, or food-safety claims. | Recipient | MVP | Partial: DR-09 food-fact restriction; explanation behavior draft | Missing user-facing feature | PA: test explanations against Donor text and reject unsupported food claims. | DR-09, DR-16, RQ-01, RQ-13 | NFR-PRIV-01 | No explanation UI or matching automated tests. |
| FR-AI-REC-06 | Show an explicit no-results state and optional search refinement. | Recipient | MVP | Partial: DR-16 MVP scope | Missing AI results UI | PA: test no results and the separately reviewed refinement interaction. | DR-16, RQ-01, RQ-14 | NFR-PRIV-01 | No AI results UI or matching automated tests. |
| FR-AI-REC-07 | Use the normal reservation flow when a recommendation is selected. | Recipient | MVP | Partial: DR-16 MVP scope | Missing recommendation UI | PA: test selection, normal reservation validation, and stock changes after recommendation. | DR-03, DR-16, RQ-01, RQ-14 | NFR-DATA-01, NFR-SEC-01 | No recommendation UI or matching automated tests. |
| FR-AI-REC-08 | Keep manual browsing usable when AI is unavailable. | Recipient | MVP | Partial: DR-16 MVP scope | Partial: manual backend browsing exists; AI failure UI missing | PA: test AI failure and timeout, user feedback, and continued manual browsing. | DR-16, RQ-01, RQ-14 | NFR-PRIV-01, NFR-API-01 | No AI failure UI or matching automated tests. |
| FR-AI-REC-09 | Send only the request and eligible listing data required for recommendation. Do not log prompts. | System | MVP | Partial: DR-14 prohibits prompt logging | Partial: bounded fields sent; prompt-log verification absent | PA: review outbound fields and verify application, CI, and deployment logs exclude prompts. | DR-14, DR-16, RQ-01, RQ-03, RQ-15 | NFR-PRIV-01, NFR-SEC-05, NFR-OBS-01 | No retained prompt-log or outbound-data verification; AI publication remains blocked. |
| FR-AI-REC-10 | Notify the user before AI processing; do not publish AI until provider data-retention conditions are verified and accepted. | Recipient; release owner | MVP | Approved: DR-14 notice and release gate | Missing notice and provider acceptance evidence | PA: demonstrate notice before processing, no prompt logging, accepted provider terms, and an enforceable unpublished boundary. | DR-14, DR-16, RQ-01, RQ-03, RQ-15 | NFR-PRIV-01, NFR-SEC-05 | No notice or provider-retention evidence; AI publication remains blocked. |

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
| RQ-01 | Review the scope and approval of each draft outcome and its criteria. |
| RQ-02 | RESOLVED by DR-22: insufficient-stock handover disputes remain pending with a conflict response and Admin escalation. |
| RQ-03 | Choose how to enforce the DR-14 AI publication boundary. |
| RQ-04 | Decide how changing a listing deadline affects existing scheduled pickups. |
| RQ-05 | Clarify no-show occurrence and `no_show_at` timing when processing is delayed. |
| RQ-06 | Clarify the exact 24-hour dispute-window boundary. |
| RQ-07 | RESOLVED for the DR-22 insufficient-stock case: escalate after 48 hours from the first failed acceptance attempt; remain pending until Admin resolution. Duration and escalation for other pending disputes remain Decision Required. |
| RQ-08 | Decide frontend pagination and filtering behavior beyond the first page. |
| RQ-09 | Decide the frontend experience for additional partial reservations by the same Recipient without assuming a new uniqueness rule. |
| RQ-10 | Decide pickup date editing behavior and preservation of existing dates. |
| RQ-11 | Decide how an Admin identifies the user to block or unblock. |
| RQ-12 | Decide whether moderation reasons and audit history are in scope and, if so, their policy. |
| RQ-13 | Define Recipient AI language, relevance, eligibility, and quality acceptance. |
| RQ-14 | Define Recipient AI no-result, failure, and recovery interactions. |
| RQ-15 | Define AI data handling, provider evidence, and operational limits while preserving DR-14. |
| RQ-16 | Clarify Donor registration boundaries, authorization matrix, and organization-status messaging. |
| RQ-17 | Decide whether logout requires only cookie clearing or also server-side token revocation. |
| RQ-18 | Decide whether reapplication after rejection is in scope. |
| RQ-19 | Decide how the UI represents a failed penalty lookup. |
| RQ-20 | Clarify confirmation effects and exceptional terminal-state handling. |
| DR-19 | OPEN: development Azure SQL authentication; deployment blocker, not a choice made here. |
| DR-20 | OPEN: development migration and Admin seed execution; deployment blocker, not a choice made here. |
| DR-21 | OPEN: category ownership and validation, affecting listing, filtering, and AI matching. |

DR-23 amends the RQ-07 insufficient-stock outcome above: after escalation,
the dispute also ends if the owning Donor validly accepts it.

## Evidence and remaining approval work

BL-FR-01 inventory validation on 2026-12-17 recorded 88 original IDs, no
additions, removals, or duplicates, and a 79 MVP / 9 Deferred split at that
time. BL-DEC-22 subsequently adds FR-ADMIN-13; BL-DEC-23 adds FR-ADMIN-14
and FR-SYS-10. The following comparison checks the current working-tree
baseline of 88 original IDs plus those three new IDs, 82 proposed MVP /
9 Deferred, not approval or behavioral acceptance.
Reproduce the comparison before committing:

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
does not persist it. Neither the UI nor BL-CORE-04 alone approves a reason
policy; RQ-12 remains Decision Required. The traceability row for
FR-DON-08 through FR-DON-11 says no evidence was found, while AS-03 and AS-07
record completion and dispute-transition tests. The qualified scenario
evidence above preserves that distinction; the conflicting traceability row
has not been edited in this task.

For implementation of DR-23, determine whether a new dispute or reservation
state is needed to distinguish a non-countable rejection from an ordinary
countable rejection. This data-model item remains open; no schema is selected.

Human review must decide the draft outcomes, proposed criteria, and
Decision Required items before dependent implementation. Existing source,
backlog status, and historical test results do not constitute approval.
