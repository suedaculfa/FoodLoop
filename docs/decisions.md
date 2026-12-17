---
title: FoodLoop Decision Register
description: Human-approved FoodLoop business and architecture decisions with implementation gates and backlog references
ms.date: 2026-12-17
---

## Document control

> **Status: DRAFT. DR-01 through DR-18 have human approval recorded on
> 2026-12-14; DR-22 and DR-23 were approved on 2026-12-17.**

The first 15 records preserve the identifiers in the current working FRS.
DR-16 to DR-18 record additional scope and deployment decisions. Approval
does not mean implementation or verification is complete. Requirements,
architecture, tests, and backlog items must reflect each decision before
dependent work is marked done.

## Approved decisions

| ID | Approved decision | Status | Affected requirements | Backlog |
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
| DR-22 | For RQ-02, when the owning Donor confirms handover but the reservation portions are no longer allocable, return a clear conflict; leave the dispute `PENDING`, reservation state and stock unchanged, and do not accept or automatically reject it. Preserve the stock limit in DR-03 and the DR-08 exclusion of pending disputes from penalties. An Admin resolves disputes stuck for insufficient stock; the owning Donor remains responsible for normal dispute resolution under DR-08. If unresolved after 48 hours from the first Donor acceptance attempt that fails for insufficient stock, escalate to Admin. The dispute remains `PENDING`, is not automatically closed or rejected, and remains excluded from penalties until resolved by an Admin. Show the Recipient a clear status such as "Under review". This resolves RQ-02 and RQ-07 for this insufficient-stock case only. The product owner referred to an "Admin / platform operator"; the platform operator role and its permissions are not defined, and operator authority requires human review. | Approved | FR-DON-11, FR-REC-14, FR-SYS-07, FR-ADMIN-13 | BL-DEC-22 |
| DR-23 | Amends DR-22. "Admin" means the existing Admin role; there is no separate platform operator role. For an escalated insufficient-stock dispute, an Admin may accept if portions are allocable; the reservation becomes `COMPLETED` without exceeding listing stock under DR-03. If portions are not allocable, an Admin may reject without penalty: close the dispute, do not mark the reservation `COMPLETED`, and do not count the no-show toward penalties. This non-countable rejection is an exception to DR-08 for this case only. After escalation the owning Donor may still accept if portions become allocable. The first valid Donor or Admin resolution closes the dispute; later attempts return a conflict. DR-22's earlier operator-role open item and its statement that only an Admin resolves the pending case are superseded to this extent. | Approved | FR-DON-11, FR-ADMIN-13, FR-ADMIN-14, FR-REC-14, FR-SYS-07, FR-SYS-10 | BL-DEC-23 |

## Open decisions

These decisions have **no approval**. No option below is selected or implied.
The notes describe trade-offs for the human reviewer; they are not
recommendations that bind the project. Dependent backlog tasks must stop at the
blocker.

| ID | Open question | Options | Status | Affected | Backlog |
|---|---|---|---|---|---|
| DR-19 | How does the application authenticate to Azure SQL in the development deployment? | **A.** SQL login with a strong password stored as a Container Apps secret; works with the current `DATABASE_URL` shape but needs secret handling and rotation. **B.** Microsoft Entra managed identity with token-based ODBC authentication; no database password, but needs an Entra administrator, a database user mapped to the identity, and a way for the migration step to authenticate. Verify support and limits under the free offer before choosing. | Open | NFR-SEC-05, NFR-DEP-01 | BL-DEC-19 |
| DR-20 | How do migrations and the development Admin seed run in the deployment? | **A.** One-off Container Apps Job run by the deployment workflow before the new revision receives traffic. **B.** Run the migration command before the web server in the container start sequence; acceptable only while the maximum replica count is 1 and adds start time after scale-to-zero. **C.** Deployment workflow runs Alembic directly against Azure SQL; needs network access from the runner to the database. In every option the seed needs `ADMIN_PASSWORD` from a secret, and the seeder replaces an existing Admin password on each run; confirm that is acceptable. | Open | NFR-DEP-01, NFR-SEC-05 | BL-DEC-20 |
| DR-21 | Who owns the food-category list, and how is it validated? | **A.** A fixed server-defined list shared by API and UI, validated on create; legacy values such as the "name · type" format may need data migration. **B.** Keep free text, add normalization, and make the UI filter through the API. **C.** Keep the current behavior and document categories as free text. The choice affects category filtering and AI matching. | Open | FR-REC-04, FR-AI-REC-01 to FR-AI-REC-04 | BL-DEC-21 |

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
approved outcomes are recorded in the table above. DR-19 to DR-21 were opened on 2026-12-16 and remain unapproved. DR-18 is documented in
[ADR-001](./adr/ADR-001-dev-deployment-topology.md). Approval does not mark
implementation backlog tasks or requirement verification as complete.

The product owner approved DR-22 on 2026-12-17 and clarified that its 48-hour
clock starts at the first failed Donor acceptance attempt due to insufficient
stock. BL-DEC-22 records the documentation task; implementation and
verification remain outstanding.

The product owner approved DR-23 on 2026-12-17. It amends DR-22 and records
the specified exception to DR-08 without changing either earlier record.
BL-DEC-23 authorizes this documentation task.
