---
title: FoodLoop Decision Register
description: FoodLoop decision records with approval status, implementation gates, and backlog references
ms.date: 2026-12-31
---

## Document control

> **Status: DRAFT. DR-01 through DR-18 have human approval recorded on
> 2026-12-14; DR-22 and DR-23 were approved on 2026-12-17. DR-19 through
> DR-21, DR-24 through DR-33, and DR-35 through DR-40 were approved on
> 2026-12-28. DR-34 is an owner decision recorded on 2026-12-28; the mentor
> will be informed and may override it. DR-41 was approved at the mentor
> meeting on 2026-12-31.**

The first 15 records preserve the identifiers in the current working FRS.
DR-16 to DR-18 record additional scope and deployment decisions. Approval
does not mean implementation or verification is complete. Requirements,
architecture, tests, and backlog items must reflect each decision before
dependent work is marked done.

## Decision records

| ID | Decision record | Status | Affected requirements | Backlog |
|---|---|---|---|---|
| DR-01 | The owning Donor marks pickup completion. | Approved | FR-DON-09 | BL-DEC-01 |
| DR-02 | A reservation becomes `NO_SHOW` 15 minutes after its scheduled pickup time. If no scheduled time exists, retain the current fallback to the listing deadline. Released portions return to `OPEN` inventory while the listing deadline is still in the future; otherwise the listing becomes `EXPIRED`. | Approved | FR-SYS-03, FR-SYS-04 | BL-DEC-02 |
| DR-03 | Keep partial reservations. Multiple reservations may allocate portions of one listing, subject to the total stock limit. No additional per-Recipient uniqueness rule is introduced by this decision. | Approved | FR-REC-02, FR-REC-03, FR-REC-09, FR-SYS-06 | BL-DEC-03 |
| DR-04 | For development, run one Container Apps replica at most, with minimum replicas 0 and maximum replicas 1, using the existing 60-second in-process lifecycle worker. This is not the production lifecycle design. | Approved | FR-SYS-01, FR-SYS-05, NFR-OBS-02 | BL-DEC-04 |
| DR-05 | Admin distribution statistics are in MVP. The total is the sum of portions in `COMPLETED` reservations. | Approved | FR-ADMIN-11 | BL-DEC-05 |
| DR-06 | Add `GET /health/ready`; return HTTP 200 when the database is reachable and HTTP 503 otherwise. | Approved | FR-SYS-08, FR-SYS-09, NFR-OBS-01 | BL-DEC-06 |
| DR-07 | The routes, methods, and schemas currently implemented in the repository are the canonical API baseline. Keep the existing FastAPI error behavior; do not introduce a uniform error envelope as part of this decision. | Approved | FR-REC-*, FR-DON-08 to FR-DON-11, NFR-API-01 | BL-DEC-07 |
| DR-08 | Keep the current no-show policy: three countable no-shows in a rolling 30-day window start a three-day reservation block. Each later qualifying no-show restarts the block through three days after that occurrence. A pending dispute does not count; an accepted dispute changes the reservation to `COMPLETED`; a rejected dispute remains countable. A Recipient may dispute within 24 hours of `no_show_at`; the owning Donor resolves it. | Approved | FR-SYS-07, FR-REC-13, FR-REC-14, FR-DON-10, FR-DON-11 | BL-DEC-08 |
| DR-09 | AI may use only food information written by the Donor. It must not infer allergens or make unsupported ingredient, cuisine, or food-safety claims. | Approved | FR-AI-REC-05, FR-AI-DON-06 | BL-DEC-09 |
| DR-10 | Login throttling is mandatory before production. It is not part of the development deployment baseline; the implementation and shared-counter technology must be selected before production. | Approved | NFR-SEC-03 | BL-DEC-10 |
| DR-11 | Development uses one origin, a `Secure` cookie, and Origin validation. A CSRF token is mandatory before production. Production cookie and cross-origin details must be reviewed before a production deployment. | Approved | FR-AUTH-08, NFR-SEC-04, NFR-SEC-05 | BL-DEC-11 |
| DR-12 | `CANCELLED` is a terminal listing state for ordinary reservation and lifecycle operations. | Approved | FR-SYS-04, FR-REC-03, FR-REC-12, FR-ADMIN-06 | BL-DEC-12 |
| DR-13 | A Donor cannot cancel a listing while it has an active `RESERVED` reservation. | Approved | FR-DON-03 | BL-DEC-13 |
| DR-14 | Show users a notice before AI processing. Do not log prompts. Do not publish AI until the provider's data-retention conditions have been verified and accepted. | Approved | FR-AI-REC-09, FR-AI-REC-10, NFR-SEC-05 | BL-DEC-14 |
| DR-15 | Donor AI drafting and its language scope are deferred with DR-17. Reconsider language support only if the feature is reopened. | Approved | FR-AI-DON-08 | BL-DEC-15 |
| DR-16 | Recipient AI recommendations are in MVP, subject to the DR-14 notice, prompt-logging, and provider-retention release conditions. | Approved | FR-AI-REC-01 to FR-AI-REC-10 | BL-DEC-16 |
| DR-17 | Donor AI drafting is deferred and excluded from the current MVP implementation sequence. | Approved | FR-AI-DON-01 to FR-AI-DON-09 | BL-DEC-17 |
| DR-18 | Development only: use Azure for Students with USD 100 credit, one container containing FastAPI and the React build, Azure Container Apps, the Azure SQL free offer, and GHCR. Do not use AKS, Redis, ACR, or Static Web Apps. See [ADR-001](./adr/ADR-001-dev-deployment-topology.md). | Approved | NFR-REC-01, NFR-DEP-01 | BL-DEC-18 |
| DR-19 | For development Azure SQL authentication, choose option A: use a SQL login and store its password as an Azure Container Apps secret. Approved 2026-12-28 by Olcay Unver. | Approved | NFR-SEC-05, NFR-DEP-01 | BL-DEC-19 |
| DR-20 | Run database migrations and the development Admin seed as a one-off Azure Container Apps Job before the new revision receives traffic (option A). Supply `ADMIN_PASSWORD` through a secret. Approved 2026-12-28 by Olcay Unver. | Approved | NFR-DEP-01, NFR-SEC-05 | BL-DEC-20 |
| DR-21 | Food categories are a fixed server-side list shared by API and UI (option A), validated on listing create/update. Initial values: Meat, Bakery, Produce, Non-perishable, Dairy, Prepared meals. Approved 2026-12-28 by Olcay Unver. | Approved | FR-DON-01, FR-DON-12, FR-REC-04, FR-AI-REC-01 to FR-AI-REC-04 | BL-DEC-21 |
| DR-22 | For RQ-02, when the owning Donor confirms handover but the reservation portions are no longer allocable, return a clear conflict; leave the dispute `PENDING`, reservation state and stock unchanged, and do not accept or automatically reject it. Preserve the stock limit in DR-03 and the DR-08 exclusion of pending disputes from penalties. An Admin resolves disputes stuck for insufficient stock; the owning Donor remains responsible for normal dispute resolution under DR-08. If unresolved after 48 hours from the first Donor acceptance attempt that fails for insufficient stock, escalate to Admin. The dispute remains `PENDING`, is not automatically closed or rejected, and remains excluded from penalties until resolved by an Admin. Show the Recipient a clear status such as "Under review". This resolves RQ-02 and RQ-07 for this insufficient-stock case only. At the time DR-22 was recorded, the "Admin / platform operator" label had no defined operator role; DR-23 subsequently resolves this by specifying the existing Admin role and superseding the operator ambiguity. | Approved | FR-DON-11, FR-REC-14, FR-SYS-07, FR-ADMIN-13 | BL-DEC-22 |
| DR-23 | Amends DR-22. "Admin" means the existing Admin role; there is no separate platform operator role. For an escalated insufficient-stock dispute, an Admin may accept if portions are allocable; the reservation becomes `COMPLETED` without exceeding listing stock under DR-03. If portions are not allocable, an Admin may reject without penalty: close the dispute, do not mark the reservation `COMPLETED`, and do not count the no-show toward penalties. This non-countable rejection is an exception to DR-08 for this case only. After escalation the owning Donor may still accept if portions become allocable. The first valid Donor or Admin resolution closes the dispute; later attempts return a conflict. DR-22's earlier operator-role open item and its statement that only an Admin resolves the pending case are superseded to this extent. The approved data-model choice is option B: a `penalty_exempt` field. The 2026-12-28 data-model selection was approved by Olcay Unver. | Approved | FR-DON-11, FR-ADMIN-13, FR-ADMIN-14, FR-REC-14, FR-SYS-07, FR-SYS-10 | BL-DEC-23 |
| DR-24 | A Recipient may cancel its own reservation until 30 minutes before its scheduled pickup time, or, when no pickup time is scheduled, until 30 minutes before the listing deadline. After that cutoff, the API rejects cancellation and the UI hides the cancel action. No-show processing remains governed by DR-02: 15 minutes after scheduled pickup, with the existing listing-deadline fallback when no pickup time exists. Penalties remain governed by DR-08: three countable no-shows in a rolling 30 days start a three-day reservation block. Approved 2026-12-28 by Olcay Unver. | Approved | FR-REC-03, FR-SYS-03, FR-SYS-07 | BL-FR-02 |
| DR-25 | Draft functional requirements describing current code-observed behavior are approved in bulk only for that behavior; this does not approve unimplemented or additional proposed behavior, change implementation/evidence status, or approve the nine deferred Donor AI requirements. The approved decisions DR-24, DR-26 through DR-33, and DR-35 through DR-40 govern their stated changes and exceptions. DR-34 records a separate owner decision on the Donor permission matrix and is outside this bulk approval. Approved 2026-12-28 by Olcay Unver. | Approved | Current-behavior portions of MVP functional requirements | BL-FR-01 |
| DR-26 | A Donor may extend a listing deadline but may not move it earlier than any existing reservation's scheduled pickup time. When a listing time changes, notify each affected Recipient; that Recipient may cancel without penalty. Donor cancellation remains governed by DR-13 and FR-DON-03. Approved 2026-12-28 by Olcay Unver. | Approved | FR-DON-02, FR-REC-03, FR-REC-10 | BL-FR-03 |
| DR-27 | When editing a reservation, retain its existing pickup date unless the Recipient explicitly changes that date. Approved 2026-12-28 by Olcay Unver. | Approved | FR-REC-15 | BL-FR-04 |
| DR-28 | If a Recipient attempts to reserve the same listing again, route the UI to edit that Recipient's existing reservation; do not add a per-Recipient/listing uniqueness constraint. Approved 2026-12-28 by Olcay Unver. | Approved | FR-REC-02, FR-REC-09, FR-REC-12 | BL-FR-05 |
| DR-29 | If the Recipient penalty lookup fails, show a warning and disable the Reserve action until the lookup succeeds. Approved 2026-12-28 by Olcay Unver. | Approved | FR-REC-13 | BL-FR-06 |
| DR-30 | Pickup confirmation is informational and idempotent. Add an optional reason code to no-show and dispute records. Approved 2026-12-28 by Olcay Unver. | Approved | FR-DON-08, FR-REC-14, FR-SYS-03 | BL-FR-07 |
| DR-31 | After the first page, listing and reservation screens continue through a user-initiated "Load more" action. Approved 2026-12-28 by Olcay Unver. | Approved | FR-DON-06, FR-REC-01, FR-REC-11 | BL-FR-08 |
| DR-32 | Admins block and unblock users from a user list showing name and email on the organization detail page. Approved 2026-12-28 by Olcay Unver. | Approved | FR-ADMIN-08, FR-ADMIN-10 | BL-FR-09 |
| DR-33 | Persist the user-block reason, acting Admin, and time of the action (option A). Approved 2026-12-28 by Olcay Unver. | Approved | FR-ADMIN-08 | BL-FR-10 |
| DR-34 | Donor permission matrix for RQ-16, derived from current code: an approved Donor may create and manage its own listings, view its own listings and their reservations, confirm and complete reservations for its own listings, and list and resolve disputes for its own listings. These operations remain subject to the existing ownership, state, stock, and organization-approval checks; Admin-only organization and user governance is not granted to Donors. The matrix records code-observed behavior and does not claim that every route is acceptance-tested. Decided 2026-12-28 by Ayse Sueda Culfa (owner decision; mentor informed, not mentor-approved). This replaces the mentor-approval step originally set for RQ-16. | Decided (owner) | FR-AUTH-02, FR-AUTH-05, FR-AUTH-07, FR-AUTH-11, FR-AUTH-12, FR-DON-01 to FR-DON-15 | BL-DEC-34 |
| DR-35 | Invalidate copied sessions server-side on logout and Admin block by storing `token_version` on the user and incrementing it on each event. Protected requests reject tokens with an older version. Approved 2026-12-28 by Olcay Unver. | Approved | FR-AUTH-09, FR-ADMIN-08 | BL-FR-11 |
| DR-36 | Gate Recipient AI with `AI_ENABLED`, default off; AI never publishes listings. Responses are in Turkish and include only eligible, open listings. When there are no results or the AI service fails, show a clear message and fall back to the normal listing view. Do not send personal data to the provider. Preserve DR-09 and DR-14, including the no-prompt-logging and provider-retention release conditions. Approved 2026-12-28 by Olcay Unver. | Approved | FR-AI-REC-01 to FR-AI-REC-10, NFR-PRIV-01 | BL-AI-01, BL-AI-05 |
| DR-37 | Set `no_show_at` to the occurrence cutoff, not the time a delayed job runs: scheduled pickup plus 15 minutes under DR-02; when no scheduled pickup exists, use the DR-02 listing-deadline fallback. Approved 2026-12-28 by Olcay Unver. | Approved | FR-SYS-03, FR-SYS-07 | BL-FR-12 |
| DR-38 | The 24-hour dispute window is inclusive: accept a dispute submitted exactly 24 hours after `no_show_at`. Approved 2026-12-28 by Olcay Unver. | Approved | FR-REC-14 | BL-TEST-04 |
| DR-39 | Any other dispute still pending 48 hours after it was opened is escalated to Admin; the dispute remains pending until resolved. Approved 2026-12-28 by Olcay Unver. | Approved | FR-DON-10, FR-DON-11, FR-REC-14, FR-ADMIN-13, FR-SYS-07 | BL-FR-13 |
| DR-40 | Re-application by a rejected organization is out of MVP and is deferred to Post-MVP. This does not defer the in-MVP organization rejection behavior. Approved 2026-12-28 by Olcay Unver. | Approved | FR-ADMIN-02 | BL-FR-01 |
| DR-41 | At the FoodLoop mentor meeting on 2026-12-31 (source: user-provided approved meeting outcome), a Recipient organization may have at most one active (`RESERVED`) reservation for a listing; a repeat attempt routes to editing that reservation. This supersedes only DR-28's prohibition on a per-Recipient/listing uniqueness constraint; DR-28's edit-routing behavior remains. A Recipient organization may create at most 3 reservations per Europe/Istanbul calendar day, counted by the original creation timestamp regardless of later status; cancellation or completion does not restore allowance, and failed attempts do not count. The current model stores this creation timestamp as `reserved_at`. Reservation portions remain positive and bounded by available listing stock; no additional numeric portion cap is introduced. Future limits should be configurable, but no configuration system is implemented by this decision. | Approved | FR-REC-02, FR-REC-09, FR-REC-12 | BL-FR-05 |

## Decision status

RQ-16 is resolved by DR-34 (owner decision). RQ-09 and the reservation-limit
policy are resolved by DR-41, which amends DR-28 as stated above. No open
decision remains in this register as of 2026-12-31.

## Decision record workflow

1. Human-approved decisions are implemented only through dependent backlog
   tasks.
2. Requirements, design, traceability, and backlog are updated consistently.
3. Development-only decisions do not imply approval for production.
4. No requirement is marked verified without retained test or operational
   evidence.
5. Any material change to an approved decision requires a new human review
   and an updated decision record.

## Approval log

Human approval for DR-01 through DR-18 was received on 2026-12-14. The
approved outcomes are recorded in the table above. DR-19 through DR-21 were
approved on 2026-12-28 by Olcay Unver, selecting SQL login with a Container
Apps secret, a Container Apps Job for migrations and Admin seed, and a fixed
server-side category list. DR-18 is documented in
[ADR-001](./adr/ADR-001-dev-deployment-topology.md). Approval does not mark
implementation backlog tasks or requirement verification as complete.

The product owner approved DR-22 on 2026-12-17 and clarified that its 48-hour
clock starts at the first failed Donor acceptance attempt due to insufficient
stock. BL-DEC-22 records the documentation task; implementation and
verification remain outstanding.

The product owner approved DR-23 on 2026-12-17. It amends DR-22 and records
the specified exception to DR-08 without changing either earlier record. Its
option B data-model selection (`penalty_exempt`) was approved on 2026-12-28 by
Olcay Unver.

The decisions DR-24 through DR-33 and DR-35 through DR-40 were approved on
2026-12-28 by Olcay Unver. DR-34 is an owner decision recording the
code-derived Donor permission matrix as written. The mentor will be informed
and may override it; BL-DEC-34 records the owner decision and mentor
notification follow-up. BL-FR-01 authorizes the FR
approval and decision traceability updates; linked implementation items
remain Not started unless otherwise stated.

DR-41 was approved at the FoodLoop mentor meeting on 2026-12-31. Its source is
the user-provided approved meeting outcome in this task. It clarifies the
daily reservation count, its Europe/Istanbul calendar boundary, status
independence, the same-listing active-reservation limit, and the stock-only
portion bound. BL-FR-05 tracks implementation and acceptance evidence.
