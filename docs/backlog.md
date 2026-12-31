---
title: FoodLoop Implementation Backlog
description: Human-approved FoodLoop decision records and prioritized implementation tasks with dependencies and acceptance criteria
ms.date: 2026-12-31
---

## Document control

> **Status: DRAFT. Decision approvals are recorded; implementation tasks remain open until validated.**

Tasks marked `Done` below include validation evidence; remaining tasks have
not started unless otherwise stated. BL-CORE-02 retains its
BL-DEV-DEPLOY-01 gate. Do not start production deployment under the
development-only DR-18 approval.

**Decision Required - BL-CORE-01 sequencing:** The accepted
[ADR-001](./adr/ADR-001-dev-deployment-topology.md) states: "Follow the
approved sequence in development plan: test and CI foundation, combined Docker
image, development deployment, approved business-rule corrections, Admin
statistics, then Recipient AI UI." The proposed clarification would allow
BL-CORE-01 implementation and local SQL
Server-backed testing after BL-TEST-02, while retaining BL-DEV-DEPLOY-01
for deployment-dependent validation and final closure. ADR-001 does not
state this local-work exception. The proposal is not approved; obtain an
authoritative decision before relying on it.

## Existing implementation baseline

The following capabilities were observed in source code. They are not marked
accepted or test-complete unless a task below has retained test evidence:

* Registration, login/logout, profile, password hashing, JWT cookie, and
  role/organization checks
* Listing create/update/cancel, recipient browse, reservations, stock
  calculations, confirmation/completion, and lifecycle processing
* Admin organization governance, user block/unblock, manual sweep, and
  no-show disputes/penalties
* Backend Gemini recipient recommendation endpoint and ranking fallback
* Four Alembic revisions, a SQL Server-only local compose service, and a
  combined FastAPI/React Dockerfile
* SQL Server-backed backend integration tests and GitHub Actions backend and
  frontend CI checks

See [functional requirements](./functional-requirements.md) and
[requirements traceability](./requirements-traceability.md) for source
references and verification gaps.

## Approved decision records

Human approval for DR-01 through DR-18 was recorded on 2026-12-14 and reflected
in [decisions](./decisions.md). These documentation tasks are complete; their
dependent implementation tasks below remain open.

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DEC-01 | P0 | Done | Product Owner agent; Human approver | None | Record owning Donor completion and align FR-DON-09, API, and UI documentation | - |
| BL-DEC-02 | P0 | Done | Product Owner agent; Human approver | None | Record scheduled pickup plus 15-minute no-show rule and listing outcome | - |
| BL-DEC-03 | P0 | Done | Product Owner agent; Architecture agent; Human approver | None | Record partial reservations bounded by total stock | - |
| BL-DEC-04 | P0 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record development-only min 0/max 1 Container Apps setting and existing worker | - |
| BL-DEC-05 | P1 | Done | Product Owner agent; Human approver | None | Record MVP statistics as completed reservation portions | - |
| BL-DEC-06 | P1 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record database readiness endpoint and status codes | - |
| BL-DEC-07 | P0 | Done | Architecture agent; Backend agent; Human approver | None | Record current source routes and methods as canonical | - |
| BL-DEC-08 | P1 | Done | Product Owner agent; Human approver | None | Record no-show count, block, dispute window, and Donor resolution policy | - |
| BL-DEC-09 | P1 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Donor-authored evidence only and prohibit allergen inference | - |
| BL-DEC-10 | P0 | Done | Security agent; Platform/DevOps agent; Human approver | None | Record login throttling as a production gate; exclude Redis from development | - |
| BL-DEC-11 | P0 | Done | Security agent; Architecture agent; Human approver | None | Record one-origin development, Secure cookie, Origin validation, and production CSRF gate | - |
| BL-DEC-12 | P0 | Done | Backend agent; Architecture agent; Human approver | None | Record `CANCELLED` as terminal | - |
| BL-DEC-13 | P0 | Done | Product Owner agent; Backend agent; Human approver | None | Record that active reservations block Donor listing cancellation | - |
| BL-DEC-14 | P0 | Done | Security agent; AI integration agent; Human approver | None | Record AI notice, no prompt logging, and provider-retention release condition | - |
| BL-DEC-15 | P2 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Donor AI language scope as deferred with Donor drafting | - |
| BL-DEC-16 | P1 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Recipient AI MVP scope and DR-14 release condition | - |
| BL-DEC-17 | P2 | Done | Product Owner agent; AI integration agent; Human approver | None | Record Donor AI drafting as deferred | - |
| BL-DEC-18 | P0 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record development-only Azure for Students, Container Apps, Azure SQL free offer, and GHCR topology in ADR-001 | - |

## Functional Requirements baseline refinement

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-FR-01 | P0 | Done | Requirements / Planning Agent | Existing FR baseline and RPI research audit | Preserve all 91 FR IDs; record 82 MVP and 9 Deferred; separate scope, approval, implementation status, acceptance criteria, and evidence; record decision statuses and RQ resolutions without treating approval as implementation evidence; retain the DR-14 AI release gate | On 2026-12-28, reconciled all 91 IDs (82 MVP/9 Deferred), recorded approved DR-24 through DR-33 and DR-35 through DR-40, recorded DR-34 as an owner decision and RQ-16 resolved, linked FRs to decisions in the traceability matrix, and updated affected scenarios and design docs. Validation: `npx --yes markdownlint-cli2 "docs/**/*.md"` checked 25 files with 0 issues; all 19 changed Markdown files are UTF-8 without BOM and CRLF. |

### Approved FR decisions requiring implementation

These are implementation tasks, not new decisions. Approval in the decision
register is not implementation or acceptance evidence.

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-FR-02 | P0 | Not started | Backend agent; Frontend agent; QA agent | BL-TEST-02 | Enforce the DR-24 Recipient cancellation cutoff in the API and hide cancellation in the UI after the cutoff; test scheduled-pickup and listing-deadline fallback boundaries, no-show timing, and penalty behavior; preserve DR-12 terminal listings | - |
| BL-FR-03 | P1 | Not started | Backend agent; Frontend agent; QA agent | BL-TEST-02 | Under DR-26, prevent deadline changes earlier than existing pickup times; notify affected Recipients when listing time changes; allow their cancellation without penalty; test donor ownership and unchanged state on rejected edits | - |
| BL-FR-04 | P1 | In progress | Frontend agent; QA agent | BL-TEST-03 | Under DR-27, retain the existing pickup date when editing a reservation unless the Recipient explicitly changes it; test date and time edits | Mocked UI tests cover unchanged and explicitly changed pickup dates; real API and browser acceptance remain outstanding. |
| BL-FR-05 | P1 | Done | Backend agent; Frontend agent; QA agent | BL-TEST-02, BL-TEST-03 | Under DR-41 (amending DR-28), enforce at most one active (`RESERVED`) reservation per Recipient organization/listing and at most 3 created reservations per Europe/Istanbul calendar day, counting all statuses by original creation time; failed attempts do not count. Route repeat attempts to editing the existing reservation, preserve partial allocation, bound portions only by available stock, and test ownership, limits, midnight boundaries, and concurrent requests. | Backend: isolated SQL Server `python -m pytest -q tests`: 49 passed, including same-listing, Istanbul-midnight, concurrent cross-listing with existing reservations, overdue-cleanup concurrency, lock-wait across midnight, and existing stock/lifecycle regressions. Frontend: `npm test`: 3 Node and 47 Vitest tests passed; `npm run build` passed; `npm run lint` passed with 9 existing warnings. `git diff --check` passed. See traceability. |
| BL-FR-06 | P1 | In progress | Frontend agent; QA agent | BL-TEST-03 | Under DR-29, show a warning and disable Reserve when penalty lookup fails; re-enable only after a successful lookup; test loading, error, and recovery states | Integrated PR #13 frontend validation: `npm test` passed 3 Node and 46 Vitest tests; lint and production build passed. Mocked Recipient tests cover loading, restriction, failure, recovery, and revalidation after reads and mutations. Real API/browser and backend business-rule acceptance remain outstanding. See [traceability](./requirements-traceability.md). |
| BL-FR-07 | P2 | Not started | Backend agent; QA agent | BL-DB-01, BL-TEST-02 | Under DR-30, make pickup confirmation informational and idempotent and add optional reason codes to no-show and dispute records; add migrations and test omitted/present codes and repeated confirmation | - |
| BL-FR-08 | P1 | In progress | Frontend agent; QA agent | BL-TEST-03 | Under DR-31, add user-initiated "Load more" to Donor listings, Recipient listings, and reservation screens; add automated pagination tests and verify no duplicate/missing results for unchanged data; see the accepted offset-pagination limitation in traceability | Integrated PR #13 frontend validation: `npm test` passed 3 Node and 46 Vitest tests; lint and production build passed. Combined Recipient tests retain PR #12 cache, in-flight request, eligibility, retry, overlapping-read, and late-guard-response regressions plus PR #13 filtering, pagination, modal, date/DST, error, accessibility, and category-band coverage. Real API/browser acceptance remains outstanding. Donor listings and reservation screens outside the Recipient dashboard remain open. See [traceability](./requirements-traceability.md). |
| BL-FR-09 | P1 | Not started | Frontend agent; Backend agent; QA agent | BL-API-01, BL-TEST-03 | Under DR-32, show users by name and email on the organization detail page and let Admins block/unblock the selected user; add automated tests for the correct selected target and authorization | - |
| BL-FR-10 | P1 | Not started | Backend agent; QA agent | BL-DB-01, BL-TEST-02 | Under DR-33, persist user-block reason, acting Admin, and action time; return the data only to authorized Admin reads and test persistence/access control | - |
| BL-FR-11 | P0 | Not started | Backend agent; QA agent | BL-DB-01, BL-TEST-02 | Under DR-35, add `token_version`; increment on logout and Admin block, and reject previously issued tokens on protected requests; test logout, block, and unaffected current sessions | - |
| BL-FR-12 | P1 | Not started | Backend agent; QA agent | BL-TEST-02 | Under DR-37, set `no_show_at` to scheduled pickup plus 15 minutes or the listing-deadline fallback, independent of job execution time; test delayed jobs and exact boundaries | - |
| BL-FR-13 | P1 | Not started | Backend agent; QA agent | BL-TEST-02 | Under DR-39, escalate any other dispute still pending 48 hours after it was opened to Admin while leaving it pending; preserve the separate DR-22 insufficient-stock clock and penalty exclusion; test both timers and authorization | - |

DR-41 records the mentor guidance from 2026-12-31 and amends DR-28's
no-uniqueness clause while retaining its edit-existing-reservation behavior.
BL-FR-05 now covers the backend and frontend enforcement. Its implementation
and acceptance tests are complete; evidence is recorded in the task row and
traceability matrix.

## HVE Core workflow integration

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-HVE-01 | P0 | Done | HVE Core RPI; Human approver | Approved documentation baseline | Satisfy NFR-TEST-01 and preserve NFR-DEP-01 by configuring repository-level Copilot instructions, documenting the HVE Core requirements-to-PR lifecycle, linking the guide from the docs index and developer entry point, preserving DR-01 through DR-18, requiring approved requirement and backlog traceability, requiring test evidence before Done, and validating the Markdown/Git changes without application-code or Azure-resource changes | Repository Copilot instructions, the Agentic SDLC guide, and requirements-to-PR traceability delivered in [PR #6](https://github.com/suedaculfa/FoodLoop/pull/6); 2026-12-28 Markdown check: 25 files, zero issues with the repository configuration; `git diff --check` clean. See PR #6 Markdown validation below. |

### PR #6 Markdown validation

An earlier default-rule run on 2026-12-17 reported 434 findings in 11 of 12
checked files; a later scoped run excluded rules through a Git-ignored local
configuration. Both are superseded by the check below.

On 2026-12-28, `markdownlint-cli2` v0.25.0 (markdownlint v0.42.2) checked all
25 Markdown files changed in PR #6 against `origin/main` and reported zero
issues. The check uses the committed repository configuration
`.markdownlint-cli2.jsonc`, which differs from the default rule set: MD013
allows 500 characters and excludes tables and code blocks, MD024 applies only
to sibling headings, and MD060 is disabled. `git diff --check
origin/main...HEAD` reported no issues.

To reproduce:

```powershell
$files = git diff --name-only --diff-filter=d origin/main...HEAD -- '*.md'
npx --yes markdownlint-cli2 $files
git diff --check origin/main...HEAD
```

## Decision records closed

The following approval questions are closed. Their implementation work
remains separate and is tracked below.

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DEC-19 | P0 | Done | Architecture agent; Security agent; Human approver | None | Record approved DR-19: SQL login; password stored as a Container Apps secret; update ADR-001, deployment architecture, security design, and NFR-SEC-05 | Decision recorded 2026-12-28 in [decisions](./decisions.md), [ADR-001](./adr/ADR-001-dev-deployment-topology.md), and deployment docs; implementation remains in BL-DEV-DEPLOY-01 |
| BL-DEC-20 | P0 | Done | Architecture agent; Platform/DevOps agent; Human approver | None | Record approved DR-20: one-off Container Apps Job for migrations and Admin seed before traffic; update ADR-001, deployment architecture, and NFR-DEP-01 | Decision recorded 2026-12-28 in [decisions](./decisions.md), [ADR-001](./adr/ADR-001-dev-deployment-topology.md), and deployment docs; implementation remains in BL-DEV-DEPLOY-01 |
| BL-DEC-21 | P1 | Done | Product Owner agent; Architecture agent; Human approver | None | Record approved DR-21 fixed server-side category list and update requirements and design | Decision recorded 2026-12-28 in [decisions](./decisions.md), [functional requirements](./functional-requirements.md), and [database design](./database-design.md); implementation remains in BL-FE-01 |

## Completed owner decision

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DEC-34 | P1 | Done | Product owner | None | Owner decision on DR-34 Donor permission matrix; inform mentor | 2026-12-28: owner decision recorded in DR-34; mentor to be informed in next weekly report |

## Recently approved decision records

These tasks close decision documentation only. They do not complete or
approve implementation work; the proposed BL-CORE-05 remains separate.

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DEC-22 | P1 | Done | Product Owner agent; Architecture agent; Human approver | None | Record DR-22 for the insufficient-stock case, its affected requirements, AS-13, and the scoped RQ-02/RQ-07 outcomes; documentation only | Decision and scenarios: `1af7697`; traceability: `5f9e2af` |
| BL-DEC-23 | P1 | Done | Product Owner agent; Architecture agent; Human approver | BL-DEC-22 | Record DR-23 amending DR-22, affected requirements, and AS-14; documentation only | Decision and scenarios: `1af7697`; traceability: `5f9e2af` |

The decision and scenario records do not establish implementation or
acceptance testing. AS-13 and AS-14 remain unverified. On 2026-12-28, the
following local PowerShell count returned `IDs=91; unique=91; MVP=82;
Deferred=9`; this checks the requirement inventory, not behavior:

```powershell
$rows = @(Get-Content docs\functional-requirements.md | Where-Object { $_ -cmatch '^\| FR-[A-Z-]+-\d{2} \|' }); $ids = @($rows | ForEach-Object { [regex]::Match($_, 'FR-[A-Z-]+-\d{2}').Value }); "IDs=$($ids.Count); unique=$(@($ids | Select-Object -Unique).Count); MVP=$(@($rows | Where-Object { $_ -match '\| MVP \|' }).Count); Deferred=$(@($rows | Where-Object { $_ -match '\| Deferred \|' }).Count)"
```

The following local PowerShell check returned `6 traceability rows verified`.
It checks the decision and scenario references and the missing implementation
and test status, not acceptance of the underlying behavior:

```powershell
$matrix = Get-Content docs\requirements-traceability.md
$ids = @('FR-DON-11', 'FR-REC-14', 'FR-SYS-07', 'FR-ADMIN-13', 'FR-ADMIN-14', 'FR-SYS-10')
foreach ($id in $ids) {
  $row = @($matrix | Where-Object { $_ -like "| $id |*" })
  if ($row.Count -ne 1) { throw "Expected one row for $id" }
  foreach ($reference in @('DR-22', 'DR-23', 'AS-13', 'AS-14')) { if ($row[0] -notmatch $reference) { throw "$id missing $reference" } }
  if ($id -in @('FR-ADMIN-13', 'FR-ADMIN-14', 'FR-SYS-10') -and ($row[0] -notmatch 'Implementation: Missing' -or $row[0] -notmatch 'no tests')) { throw "$id has an incorrect status" }
}
'6 traceability rows verified'
```

## M1: Tests and CI

Owner decision, 2026-12-29: BL-TEST-03 covers the approved test approach,
infrastructure, and tests for existing behavior. Load-more tests belong to
BL-FR-08, and Admin user-selection tests belong to BL-FR-09. Completion of
BL-TEST-03 satisfies its prerequisite for BL-FR-08 and BL-FR-06. The mentor
will be informed and may override this decision. Keep BL-TEST-03 in progress
until frontend CI passes and the mentor has been informed.

On 2026-12-29, the owner authorized BL-FR-08, BL-FR-06, and BL-FR-04 work to proceed
while mentor notification is pending. The mentor will be informed on
2026-12-31 and may override the owner decision. This exception does not mark
BL-TEST-03 Done or waive its remaining closure conditions.

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-TEST-01 | P0 | Done | QA agent; Backend agent | Approved documentation baseline | Added SQL Server-backed health, registration, login, and unauthorized-access tests; documented invocation; historical PR #1 suite including Docker SPA tests: 8 passed against SQL Server. PR #5's current full backend baseline is 44 passed in Actions run `49900581665`. | `cc8058c`; PR #1; merged as `696120c` |
| BL-TEST-02 | P0 | Done | QA agent; Backend agent | BL-TEST-01 | Add separate-session concurrency and state-transition tests for approved reservation, no-show, cancellation, suspension, dispute, and terminal-state behavior | PR #5 final head `62cefa5`: full SQL Server backend suite, 44 passed locally and in Actions run `49900581665`; backend and frontend jobs passed. Includes test-host safety and lifecycle integrity regressions. |
| BL-TEST-03 | P1 | In Progress | QA agent; Frontend agent; Backend agent | Approved documentation baseline | Approve frontend test approach; establish infrastructure; cover existing role navigation, filters, reservation states, and user-visible errors. DR-38 inclusive 24-hour boundary: backend test added if it runs in the existing CI test database; otherwise tracked as a separate backlog item. | Owner decision 2026-12-29; Mentor notification/acceptance: Pending. From `frontend`, `npm test`: 3 Node and 7 Vitest tests passed; `npm run build`: passed; `npm run lint`: passed with 7 pre-existing warnings. Hosted [frontend job](https://github.com/suedaculfa/FoodLoop/actions/runs/52546909291/job/162578913056) passed lint, tests (3 Node and 7 Vitest), and build; hosted [backend job](https://github.com/suedaculfa/FoodLoop/actions/runs/52546909291/job/162578913381) passed 44 SQL Server tests. CI: 4/4 passed. Fresh-context review: Completed; no confirmed P0-P3 issues. BL-TEST-03: In Progress. |
| BL-TEST-04 | P1 | Not started | QA agent; Backend agent | BL-TEST-02 | Verify DR-38 and FR-REC-14 at the inclusive 24-hour dispute boundary using the existing CI SQL Server test setup, including immediately before, exactly at, and immediately after the boundary | Deferred from BL-TEST-03; the inclusive boundary cases remain unverified in the existing CI SQL Server test setup |
| BL-DB-01 | P1 | Not started | QA agent; Backend agent | BL-TEST-01 | Verify migration upgrade from an empty database and a supported existing revision; record recovery expectations | - |
| BL-CI-01 | P0 | Done | Platform/DevOps agent; QA agent; Backend agent; Frontend agent | BL-TEST-01 | Added GitHub Actions backend-test and frontend lint/build jobs with no deployment; user confirmed GitHub Actions passed after ODBC Driver 18 installation | `ea846c9`; PR #1; merged as `696120c` |
| BL-API-01 | P0 | Not started | Architecture agent; Backend agent; QA agent | BL-TEST-01, BL-CI-01 | Capture OpenAPI for the approved current routes; test authorization, methods, schemas, status codes, and existing FastAPI error behavior | - |
| BL-API-02 | TBD | Decision pending | Product Owner agent; Backend agent; QA agent; Human approver | Mentor decision | **Konum aramasında Türkçe karakter ve aksan duyarsızlığı:** Discuss accent-insensitive collation (for example, `Turkish_CI_AI`), a normalized search column, or acceptance of current behavior. Verify Turkish dotted and dotless `i` separately if a change is selected; define acceptance criteria after the decision. No option is approved. | Mentor discussion planned for 2026-12-31. Local SQL Server `Turkish_CI_AS` substring search: `Kadıköy` matched 0 records; `Kadikoy` matched 5. |
| BL-CI-02 | P2 | Not started | Platform/DevOps agent; Security agent; QA agent | BL-CI-01 | Upload backend test results and frontend lint/build output as workflow artifacts (current CI keeps only job logs; finding C26); decide and document the trigger policy because `push` and `pull_request` both run on branch work; cache backend dependencies; add dependency and secret scanning suited to the repository; add no deployment step | - |

## M2: Combined Docker image

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-DOCKER-01 | P1 | Done | Backend agent; Frontend agent; Platform/DevOps agent | BL-TEST-01, BL-CI-01 | Built and ran the combined image with SQL Server; all four migrations applied; `/health/live`, SPA refresh, and authenticated `/users/me` returned 200; registration returned 201, login 200, unknown API 404; 8 backend tests passed; image excludes environment files and runtime secrets | `5864a08`; PR #2; merged as `11abc99` |
| BL-DOCKER-02 | P2 | Not started | Platform/DevOps agent; Security agent; QA agent | BL-DOCKER-01 | Run the container as a non-root user, add a container health check that uses `/health/live`, and replace the frozen dependency dump with the minimal runtime requirements (finding C27); rebuild and repeat the BL-DOCKER-01 smoke checks; do not change application behavior | - |

## M3: Development deployment

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-OPS-01 | P1 | Done | Backend agent; Platform/DevOps agent; QA agent | BL-TEST-01, BL-CI-01 | Added `GET /health/ready`; returns 200 after `SELECT 1` succeeds and 503 on SQLAlchemy database errors; SQL Server-backed health tests: 3 passed | `a08a721` |
| BL-SEC-02 | P0 | Done | Security agent; Backend agent; Frontend agent; QA agent | BL-TEST-01, BL-CI-01 | `APP_ORIGIN` is required configuration for CORS and exact Origin validation; state-changing requests reject missing/untrusted origins; auth cookie defaults to `Secure`; local Vite origin remains configurable; 11 health/auth tests passed | `555535e` |
| BL-SEC-03 | P0 | Done | Security agent; Platform/DevOps agent | None | Admin seeding requires runtime `ADMIN_PASSWORD`, rejects missing/short values, synchronizes existing credentials, and never prints the password; historical task-close evidence from `90dd625` (2026-12-15): 16 backend tests passed on SQL Server; Docker migrations and seeding passed, and the stored Admin hash verified against the runtime secret; frontend lint passed with 7 existing warnings and production build passed; image contains the seeder but no password. The current full backend baseline is 44 tests (PR #5). | `90dd625` |
| BL-SEC-04 | P1 | Done | Security agent; Platform/DevOps agent | None | Remove the tracked SQL Server administrator credential from `docker-compose.yml`; require a locally supplied environment secret without printing or persisting its value; verify Compose startup and confirm no credential is present in tracked files | 2026-12-28: `docker-compose.yml` reads `MSSQL_SA_PASSWORD` from the untracked root `.env` and fails fast when it is unset; root `.env.example` lists the variable name only; `docker compose config --quiet` succeeded; `git grep` finds the former literal password in no tracked file. The former development-only password remains in Git history and is no longer used; local containers created with it must be recreated. No password value is recorded. |
| BL-SEC-05 | P0 | Done | Security agent; Human approver | None | Revoke and replace the Gemini API key that was present in `backend/.env` inside a shared archive (finding C14) and confirm at the provider that the old key no longer works; exclude `.env` files from any archive or package shared outside the machine; keep `backend/.env.example` (added 2026-12-16, variable names only, including `APP_ORIGIN`) current; never record a key value in tracked files, logs, or this backlog. Evidence is the human's confirmation of revocation plus a clean secret scan of tracked files | 2026-12-28: human confirmed the old Gemini key was deleted at the provider and replaced in the local, untracked `backend/.env`; the old key could not be re-tested because its value is no longer held locally. `git grep` found no Google API key pattern in tracked files, and `backend/.env` has never been committed. No key value is recorded. |
| BL-INFRA-01 | P0 | Not started | Platform/DevOps agent; Security agent; Architecture agent | BL-DOCKER-01, BL-DEC-18 | Define only the approved dev Container Apps and Azure SQL free-offer resources using the existing Bicep direction where suitable; use GHCR; exclude AKS, Redis, ACR, and Static Web Apps; validate Azure for Students eligibility and limits; supply `APP_ORIGIN` (required at startup) from the deployed HTTPS origin, which depends on the Container Apps environment default domain | - |
| BL-DEV-DEPLOY-01 | P0 | Not started | Platform/DevOps agent; Backend agent; QA agent | BL-INFRA-01, BL-DOCKER-01, BL-OPS-01, BL-SEC-02, BL-SEC-03, BL-SEC-04, BL-SEC-05, BL-CI-01, BL-DEC-19, BL-DEC-20 | Publish image to GHCR and deploy to Container Apps with min replicas 0/max 1; run migrations and Admin seed in a one-off Container Apps Job with `ADMIN_PASSWORD` from a secret before traffic; connect to Azure SQL with a SQL login whose password is a Container Apps secret; verify one-origin HTTPS health; document scale-to-zero worker behavior | - |
| BL-OBS-01 | P1 | Not started | Platform/DevOps agent; Security agent | BL-DEV-DEPLOY-01 | Verify available Container Apps and Azure SQL diagnostics within the approved dev scope; redact secrets and prompts; do not add unapproved services or exceed the credit | - |

## M4: Approved business-rule corrections

| Task ID / task name | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-CORE-01 | P0 | In progress | Backend agent; QA agent | BL-TEST-02; sequencing decision required | Preserve `CANCELLED` as terminal; reject Donor listing cancellation when any active reservation exists; test all stock-changing paths | Implementation and tests are from PR #5; PR #6 contains documentation changes. The proposed local-work exception to the ADR-001 sequence is not approved; deployment-dependent validation and final closure remain gated by BL-DEV-DEPLOY-01. Direct regression coverage for recalculation of a `CANCELLED` listing and AS-09 reservation-edit and dispute-resolution paths remain unverified. |
| BL-CORE-02 | P0 | In progress | Backend agent; Platform/DevOps agent; QA agent | BL-TEST-02, BL-DEV-DEPLOY-01 | Apply the approved scheduled-pickup plus 15-minute no-show rule; test portion release and listing outcome; preserve immediate API deadline checks | Implementation and tests are from PR #5; PR #6 contains documentation changes. BL-DEV-DEPLOY-01 validation remains open. |
| BL-CORE-03 | P1 | Not started | Backend agent; Frontend agent; QA agent | BL-TEST-01, BL-DEV-DEPLOY-01 | Verify the owning Donor completes a reservation and unauthorized roles are rejected; keep API, UI, and requirements aligned | - |
| BL-CORE-04 | P1 | Not started | Backend agent; QA agent | BL-TEST-02, BL-DEV-DEPLOY-01 | Under DR-33, persist the user-block reason, acting Admin, and action time; expose them only through authorized Admin reads and test persistence/access control | - |
| BL-CORE-05 | P1 | Not started | Backend agent; Frontend agent; QA agent | BL-DEC-22, BL-DEC-23, BL-TEST-02 | Implement and verify DR-22/DR-23 insufficient-stock dispute behavior for FR-DON-11, FR-REC-14, FR-SYS-07, FR-ADMIN-13, FR-ADMIN-14, and FR-SYS-10, including AS-13 and AS-14 and the `penalty_exempt` field | - |

## M5: Admin statistics

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-ADMIN-01 | P1 | Not started | Product Owner agent; Backend agent; Frontend agent; QA agent | BL-TEST-01, BL-CORE-01, BL-CORE-02 | Add an Admin-only statistic equal to the sum of `reserved_portions` for `COMPLETED` reservations; test authorization, accepted disputes, and aggregation | - |

## M6: Recipient AI interface

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-AI-01 | P1 | Not started | AI integration agent; Frontend agent; Security agent; QA agent | BL-TEST-01, BL-DEC-09, BL-DEC-14, BL-DEC-16, BL-ADMIN-01, BL-AI-03, BL-AI-04, BL-AI-05 | Add Recipient UI using the existing endpoint and normal reservation flow; show notice before processing; implement DR-36 Turkish responses, eligible/open listings, clear no-result/error messages and normal-list fallback; verify provider retention conditions and do not log prompts | - |
| BL-AI-05 | P1 | Not started | AI integration agent; Backend agent; Security agent; QA agent | BL-TEST-01, BL-DEC-14, BL-DEC-16 | Implement `AI_ENABLED` default off; ensure AI cannot publish listings and no personal data reaches the provider; test disabled state, provider-bound fields, and safe enablement only after DR-14 release gates | - |
| BL-AI-03 | P1 | Not started | AI integration agent; Backend agent; QA agent | BL-TEST-01 | Make recommendations work for Turkish and English requests against Turkish listings (FR-AI-REC-01, FR-AI-REC-08): the prompts require English output while listing text is Turkish, so the keyword fallback and location filter can miss matches (finding C22); add tests with Turkish queries, diacritics, and provider-unavailable fallback; document the candidate-limit behavior; keep DR-09 (no inferred allergens or unsupported claims) | - |
| BL-AI-04 | P1 | Not started | AI integration agent; Security agent; Human approver | BL-TEST-01, BL-DEC-14 | Set a provider call timeout and a per-user request limit for the recommendation endpoint so AI use cannot run up provider cost or tie up request workers (finding C23); limits need human approval; verify graceful fallback to manual browsing | - |

## Consistency-review findings C2-C29

The [2026-12-15 consistency review](./planning/2026-12-15-consistency-review.md)
records evidence and disposition for each finding. C14 to C29 were added by the 2026-12-16 follow-up review. Priorities below apply to
remaining work; a documentation correction does not close an implementation
task.

| Finding | Priority | Disposition and linked backlog work |
|---|---|---|
| C2 - Stale test and CI traceability | P1 | Traceability records the current 44-test SQL Server backend suite, CI scope, and NFR-SEC-04 coverage; BL-TEST-01 and BL-TEST-02 are Done. |
| C3 - Stale current architecture and API-base description | P1 | Documentation corrected; BL-DOCKER-01 is Done. |
| C4 - README deployment target and local setup drift | P1 | Documentation corrected under DR-18. |
| C5 - Readiness endpoint documented as missing | P1 | Documentation corrected; BL-OPS-01 is Done. |
| C6 - FR-ADMIN-06 lacks root cause and penalty outcome | P1 | Requirement note corrected; business-rule verification remains in BL-CORE-01/02. |
| C7 - Historical defect: stock synchronization could overwrite `CANCELLED` | P1 | Fixed in PR #5: `recalculate_listing_status` preserves terminal `CANCELLED` in source. No direct regression test exercises that guard; AS-09 remains partial. Add coverage under BL-CORE-01, which stays In progress. |
| C8 - Historical defect: Donor cancellation did not check active reservations | P1 | Fixed and tested in PR #5: `test_donor_cancellation_requires_no_active_reservations` confirms rejection without state mutation. Broader AS-09 coverage remains partial; BL-CORE-01 stays In progress. |
| C9 - Admin user-block reason is not persisted | P1 | Implementation remains open under BL-CORE-04 and BL-FR-10; DR-33 approves recording reason, acting Admin, and time for FR-ADMIN-08. |
| C10 - Admin operations lack a unified audit trail | P1 | Open; BL-AUDIT-01. |
| C11 - Compose contains a tracked database administrator credential | P1 | Open; BL-SEC-04. The value is not repeated in this document. |
| C12 - Business, authorization, migration, API, and frontend coverage gaps | P1/P2 | PR #5 added lifecycle and concurrency coverage. The role/organization authorization matrix, migration-upgrade recovery, API OpenAPI behavior, and frontend interaction flows remain open under BL-TEST-03, BL-DB-01, and BL-API-01. |
| C13 - No Azure deployment evidence or pipeline | P1 | Open; BL-INFRA-01, BL-DEV-DEPLOY-01, and BL-OBS-01. |
| C14 - Gemini API key present in a shared `backend/.env` | P0 | Closed 2026-12-28 by BL-SEC-05. The value is not repeated in this document. |
| C15 - Historical defect: partial-listing cancellation could leave reservations for a later no-show | P0 | Fixed and tested in PR #5: cancellation rejects active reservations, and no-show processing rejects active reservations on terminal listings before mutation. AS-09's remaining terminal-listing paths are unverified; BL-CORE-01 stays In progress. |
| C16 - Database design said no schema change is needed, while BL-CORE-04 and BL-AUDIT-01 need one | P1 | Documentation corrected in [database design](./database-design.md). |
| C17 - No current acceptance scenarios; archived BRD success metric and availability target conflict with DR-18 | P1 | Documentation added: [acceptance scenarios](./acceptance-scenarios.md) and the [archive note](./archive/README.md). |
| C18 - Azure SQL authentication and migration/seed execution were undecided | P1 | Resolved by DR-19 and DR-20; implementation remains in BL-DEV-DEPLOY-01. |
| C19 - Admin UI cannot identify the user ID needed to block or unblock | P1 | UI implementation is open under BL-FR-09; DR-32 approves a name/email user list on organization details. |
| C20 - Editing a reservation resets the pickup date; default time can pass the deadline | P1 | Pickup-date retention approved by DR-27; implement under BL-FR-04. |
| C21 - UI hides additional partial reservations although DR-03 adds no uniqueness rule | P2 | DR-41 amends DR-28; BL-FR-05 routes a repeated listing action to the existing reservation editor and enforces the active-reservation limit. |
| C22 - AI prompts require English output while listings are Turkish; fallback and location matching can miss | P1 | Open; BL-AI-03. |
| C23 - Recommendation endpoint has no provider timeout or per-user limit | P1 | Open; BL-AI-04 (limits need approval). |
| C24 - Overdue-reservation processing runs on most requests; no index on reservation status | P1 | Open; BL-PERF-02 (measure first). |
| C25 - Food-category taxonomy was undefined; API and UI disagree | P1 | DR-21 approves the fixed server list; implementation remains in BL-FE-01. |
| C26 - Docs said CI retains results; CI keeps only job logs and runs on both push and pull request | P2 | Wording corrected; BL-CI-02 for artifacts and trigger policy. |
| C27 - Container runs as root, has no health check, and installs a frozen dependency dump | P2 | Open; BL-DOCKER-02. |
| C28 - Product questions: re-application after rejection, time limit for pending disputes, request-correlation logging dropped from the archived TDD | P2 | Re-application is Post-MVP under DR-40; other pending disputes escalate after 48 hours under DR-39. Request-correlation logging remains a separate future question if brought into scope. |
| C29 - BL-SEC-01, BL-PERF-01, BL-FE-01, and BL-AI-02 were missing from milestones | P2 | Corrected in [milestones](./milestones.md). |

## Production gates and deferred scope

| Task ID | Priority | Status | Responsible agent role | Dependencies | Acceptance criteria | Commit/PR |
|---|---|---|---|---|---|---|
| BL-SEC-01 | P0 | Not started; production gate | Security agent; Backend agent; Platform/DevOps agent; QA agent | BL-TEST-01 | Before production, enforce at most five failed attempts per account/IP in 15 minutes across replicas; return tested 429/`Retry-After`; choose and verify a production shared-counter technology | - |
| BL-AI-02 | P2 | Deferred | AI integration agent; Frontend agent; Security agent; QA agent | Reopen DR-15 and DR-17 through human approval | Do not implement Donor AI drafting in the current MVP; if reopened, require editable drafts and explicit Donor submission | - |
| BL-FE-01 | P1 | Not started | Frontend agent; Backend agent; QA agent | BL-TEST-03, BL-API-01, BL-DEC-21 | Implement the DR-21 fixed server-side category list and validate it on listing create/update; align category filtering across API/UI and all loaded pages; migrate or handle legacy category values | - |
| BL-FE-02 | P1 | In progress; owner decision; mentor notification pending, may override (DR-34 pattern) | Frontend agent; QA agent; Human approver | None | Design foundation and AppShell (Stitch design system): implement design tokens, fonts, shared UI components, role-based AppShell, and restyle the existing Donor, Recipient, and Admin dashboards. Preserve FR-AUTH-13 role routing and FR-AUTH-08/NFR-SEC-04 cookie-based session behavior. Make visual and structural changes only; add no API endpoints, business rules, or behavior changes. Source: [FoodLoop design system](./design/stitch/stitch_foodloop_AllScreens/stitch_foodloop_dashboard_style_guide/foodloop_design_system.md). | - |
| BL-FE-03 | P1 | In progress; owner decision; mentor notification pending, may override (DR-34 pattern) | Frontend agent; QA agent; Human approver | BL-FE-02 | Implement the Stitch Recipient reservation modal, inline portion/pickup validation errors, My Reservations status filter, and decorative category bands on Recipient listing cards. Preserve FR-AUTH-08 cookie sessions and FR-AUTH-13 role routing. Use existing APIs and UI components; add no backend or API changes. Test supported interactions and error states. | - |
| BL-FE-04 | P2 | Decision pending | Product owner; Mentor; Frontend agent; Backend agent | Backend: file upload and storage (new BL-API item required) | Discuss real listing-photo upload, storage, display, validation, security, cost, and access with the mentor on 2026-12-31. No architecture or implementation is approved. | - |
| BL-PERF-01 | P1 | Not started; future release evidence | QA agent; Platform/DevOps agent | BL-CI-01, BL-DEV-DEPLOY-01 | Measure the existing 100-virtual-user and P95 target in an approved environment; retain conditions and results without claiming a production SLO | - |
| BL-PERF-02 | P1 | Not started; future release evidence | Backend agent; QA agent; Architecture agent; Human approver | BL-TEST-02, BL-PERF-01 | Overdue-reservation processing runs on most API requests, including reads, in addition to the 60-second worker approved in DR-04; it loads every `RESERVED` reservation and `Reservations.status` has no index (finding C24); measure the effect under BL-PERF-01 conditions and, if it is a bottleneck, propose a design; any lifecycle or schema change needs human approval and migration tests; API deadline validation must stay independent of the worker | - |
| BL-PERF-03 | P2 | Not started; proposed follow-up | Frontend agent; Backend agent; QA agent; Human approver | None; related: BL-FR-08 | In an approved disposable test environment, measure cold initial Recipient Dashboard loads with 10 and 50 distinct reservation listing IDs. Record API request counts, load timing, available SQL-query evidence, environment, dataset, and method. Assess whether optimization is needed; preserve FR-REC-05 and FR-REC-11 and obtain approval for any API contract change. Human performance acceptance remains pending. | PR #12 head `011dcf7`: source-derived theoretical upper bound of 53 dashboard API requests for a single production-mode mount, excluding the session/profile request. Development React StrictMode may trigger additional mount effects and requests. Latency and database impact are unmeasured. No approved disposable SQL Server test environment is available. |

## BL-FE-02 evidence

* From `frontend`, `npm run build` passed and `npm run lint` passed with seven
  existing warnings.
* From `frontend`, `npm test` passed three date-format tests, including a
  daylight-saving offset check.
* A local mock API supported browser checks for all three role dashboards,
  unauthenticated redirection, desktop dimensions, mobile drawer focus and
  Escape, and an inline error.
  A temporary browser fixture checked modal focus, Escape, and field errors.
* The design configuration comparison matched 145 color, typography, spacing,
  radius, and motion values. Four representative tokens were present in the
  production CSS. The eight status text and background pairs each exceeded
  4.5:1 contrast.
* Real backend acceptance and SQL Server-backed tests remain unverified: no
  disposable test-only SQL Server host was approved. Mentor notification
  remains pending. These checks do not establish WCAG AA conformance.

## BL-FE-03 and Recipient reservation evidence

On 2026-12-29, from `frontend`, `npm test` passed 3 Node tests and 32 Vitest
tests; `npm run build` passed; `npm run lint` passed with the same 7 warnings
as the pre-change baseline. The UI tests use mocked API responses. The cookie
client test checks that requests include credentials, and role-routing tests
cover the existing dashboard selection. Review follow-up tests cover failed
list refresh retry and daylight-saving pickup-time ambiguity.

The user reported manual checks of reservation, partial reservation, status
filtering, date retention, cancellation, and the mobile modal. The test
environment and full real API/browser acceptance were not independently
verified. BL-FE-03 remains in progress pending mentor notification and full
acceptance. BL-FR-04, BL-FR-06, and BL-FR-08 also remain in progress. The
BL-FR-08 Donor screen remains outside this task.

On 2026-12-30, from `frontend`, `npm test` passed 3 Node and 36 Vitest tests;
`npm run build` passed; `npm run lint` passed with the same 7 baseline warnings.
For FR-REC-01 under BL-FE-03, mocked UI tests cover category bands, unknown
categories, visible category labels, and failure to load the icon font.
Real-browser verification of the category bands remains outstanding.

## BL-TEST-02 / BL-CORE-01 / BL-CORE-02 evidence

* Follow-up implementation commit: `e4a44587470aae08fe0e7e1ab66a855fc26a6495`.
* Follow-up documentation commit: `83e1069a8ff4c41d1d04b6ec00a0d77fc7c24e57`.
* SQL Server tests create a unique `FoodLoopTest_<random>` database per run
  and drop only that generated database; external `TEST_DATABASE_URL` values
  must first name the dedicated test database namespace.
* Final review on 2026-12-16 requires explicit
  `TEST_DATABASE_APPROVED_HOST=host:port` approval of a disposable test-only
  instance for setup and cleanup, rejects connection overrides, and never
  reuses or drops a pre-existing generated database.
* Final-review SQL Server: dedicated disposable Docker container
  `foodloop-pr5-review-fa011e1`, loopback port 32768, SQL Server 2022
  (`16.0.4335.5`), ODBC Driver 18; not the development Compose instance.
* Focused command: `cd backend && .venv/bin/python -m pytest -q tests/test_reservation_lifecycle.py`
  with test-only host/port, matching host approval, and temporary credentials
  supplied in the environment. Result: 28 passed.
* Full backend command: `cd backend && .venv/bin/python -m pytest -q tests`
  with the same environment. Final-review result: 44 passed.
* A query of `sys.databases` after fixture cleanup found zero
  `FoodLoopTest_*` databases.
* Completion remains stock-derived: all portions must be completed and no
  active reservation may remain. No-show processing raises an integrity
  error before mutations if a `COMPLETED` or `CANCELLED` listing has an active
  reservation; no automatic repair or new no-show policy is assumed.
* Final PR #5 head `62cefa54643f63d75c19deb651243feda890cd73` passed in
  Actions run `49900581665`: backend 44 passed and frontend lint/build passed.
  Earlier correction run `49899868939`, attempt 2, also passed on `e0860f3`.
  PR #5 is merged; this evidence does not establish Azure deployment behavior.
* Remaining evidence gap: Azure Container Apps deployment and scale-to-zero
  worker behavior are not claimed because BL-DEV-DEPLOY-01 remains open.

## Backlog rules

* No implementation task is `Done` because source code exists; acceptance
  tests and evidence are required.
* Decision approval removes the approval blocker but does not complete
  dependent implementation work.
* Production-only security tasks remain mandatory before a production
  deployment, even though DR-18 approves development only.
* Deferred work stays out of the active milestone sequence. Reopen it only
  through human approval and updated requirements.
* Any priority or dependency change must remain consistent with
  [milestones](./milestones.md) and
  [development plan](./development-plan.md).
