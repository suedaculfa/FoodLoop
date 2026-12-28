---
title: FoodLoop Non-Functional Requirements
description: Draft measurable quality, security, performance, availability, data-integrity, and operational requirements for FoodLoop
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. Applicable decisions DR-01 through DR-33 and DR-35 through DR-40 are approved; DR-34 awaits mentor review. Targets remain unverified until evidence is retained.**

This draft uses measurable targets where the BRD or Technical Design provides
them. It does not claim that any target has been achieved. Missing numeric
targets, including recovery objectives, remain OPEN rather than being
invented. See the [archived BRD/TDD](<./archive/FoodLoop – Food Waste Redistribution Platform (1).docx>),
[archived working FRS](<./archive/FoodLoop_Functional_Requirements_Specification.docx>), and
[decisions](./decisions.md).

## Quality requirements

| ID | Requirement | Acceptance criteria | Current evidence |
|---|---|---|---|
| NFR-SEC-01 | Protected operations require authenticated, active users with role and organization authorization. | Automated tests cover missing, invalid, expired, inactive, wrong-role, and unapproved-organization requests; every unauthorized case is denied and no protected operation mutates data. | JWT cookie, current-user lookup, active check, and role/approval dependencies exist. Partial authentication tests exist; the full authorization matrix remains untested. |
| NFR-SEC-02 | Passwords use a slow password hash; plaintext passwords are never persisted. | Registration persists a supported password hash; verification accepts the matching password and rejects a mismatch; database inspection confirms no plaintext. Hash algorithm parameters must be confirmed for production. | `argon2.PasswordHasher` is used. Admin seed password verification tests exist, while registration password-hash and plaintext-database tests remain incomplete. |
| NFR-SEC-03 | Login throttling is mandatory before production. | Before any production deployment, enforce at most five failed attempts per account and source IP in 15 minutes; return HTTP 429 with `Retry-After`; counters work across production replicas. The development environment may defer this control. | No repository implementation found. Redis is not part of the approved development topology; production implementation technology remains to be selected. |
| NFR-SEC-04 | Deployed cookie-authenticated requests use a `Secure`, `HttpOnly` cookie and Origin validation. A CSRF token is mandatory before production. | Development uses one configured origin, rejects unapproved or missing Origin values on state-changing requests, and sets `Secure`; production additionally rejects state-changing requests with missing/invalid CSRF tokens. | `APP_ORIGIN` configures CORS and exact Origin validation; auth cookies default to `Secure`. SQL Server-backed tests cover allowed/disallowed origins, missing Origin, and cookie attributes. Production CSRF remains outstanding. |
| NFR-SEC-05 | Secrets and origins are environment-specific and are never committed to the repository. | Dev admin credentials are strong, unique secrets injected outside source control; Azure SQL uses a SQL login with its password in a Container Apps secret (DR-19); migrations and Admin seed run in a one-off Container Apps Job with `ADMIN_PASSWORD` supplied as a secret (DR-20); secrets and prompts are not logged; one configured application origin is used in development. Production secrets and origins require separate approval before rollout. | `ADMIN_PASSWORD` is required by the seed script, must be at least 16 characters, and is not logged; `APP_ORIGIN` is runtime configuration. Compose reads its local SQL Server password from an untracked environment file (BL-SEC-04); deployment secret injection remains unimplemented. No credential value is reproduced here. |
| NFR-PRIV-01 | Recipient AI processing is transparent, minimizes provider-bound data, and respects the approved provider data-retention conditions. | Keep AI disabled by default; show the AI notice before processing; send no personal data; respond in Turkish using only eligible open listings; provide a clear no-result/error message and normal-list fallback; verify and accept provider retention conditions before enabling AI; confirm prompts are not written to application, CI, or deployment logs. | DR-36 approves these outcomes, but the feature flag, personal-data exclusion, Turkish response, fallback UI, notice, and provider-retention evidence are not implemented or verified. DR-14 remains a release gate. |
| NFR-PERF-01 | Standard API requests meet the existing baseline performance target. | With 100 concurrent virtual users and representative database records, at least 95% of standard API requests complete within 2 seconds. Record the workload, environment, dataset, and result; do not claim a pass without a run artifact. | No load-test suite or result found. |
| NFR-AVL-01 | A future production service targets at least 99.5% monthly availability, excluding scheduled maintenance. This is not a development-environment SLO. | A production monitoring report for a full measurement month demonstrates at least 99.5% availability under an approved service definition. | The approved scope is development only; no Azure deployment or availability measurement exists. |
| NFR-DATA-01 | Reservation transactions prevent over-allocation and preserve approved listing/reservation transitions. Partial reservations are allowed; `CANCELLED` listings are terminal; Donor cancellation is rejected while active reservations exist. Recipient cancellation cutoff and no-show/dispute timing follow DR-24, DR-37, and DR-38. | Concurrent tests use separate sessions; reserved plus completed portions never exceed stock; cancellation, no-show, completion, suspension, and dispute transitions match DR-02, DR-03, DR-08, DR-12, DR-13, DR-24, DR-37, and DR-38. | PR #5 final head `62cefa5`: 44 SQL Server-backed backend tests passed locally and in Actions run `49900581665`; backend and frontend jobs passed. New decision-specific boundaries remain unverified; Azure deployment remains unverified. |
| NFR-TIME-01 | Timestamps and deadline decisions use timezone-aware UTC. | API rejects naive timestamps; accepted values normalize to UTC; serialized API timestamps include timezone information; deadline tests cover boundary instants and daylight-saving transitions. | Backend request schemas require timezone-aware datetimes; database time uses SQL Server UTC. No automated tests found. |
| NFR-OBS-01 | Development exposes liveness and database readiness without logging secrets or AI prompts. | `/health/live` reports process liveness; `/health/ready` returns 200 when Azure SQL is reachable and 503 otherwise; logs exclude secrets and prompts. | `/health/live` and `/health/ready` are implemented; SQL Server-backed tests cover database success and failure. Prompt-log verification remains outstanding. |
| NFR-OBS-02 | Operational diagnostics detect approved development health failures without adding unapproved services. | Verify database readiness and available Container Apps diagnostics. Production thresholds from the TDD require a separate production observability design. | No alert rules or telemetry configuration found. The dev worker is process-bound and may pause when replicas scale to zero. |
| NFR-REC-01 | The development database uses the approved Azure SQL free offer; recovery evidence and approved RPO/RTO are required before any production deployment. | Confirm Azure for Students eligibility, free-offer availability, limits, and budget impact before provisioning; demonstrate restore and approved recovery objectives before production. | No Azure SQL resource or recovery exercise exists; offer eligibility, quotas, and production recovery objectives are unverified. |
| NFR-API-01 | API errors are predictable and documented according to the current approved FastAPI contract. | For each documented failure class, verify status code and response shape against generated OpenAPI; retain current FastAPI HTTP and validation behavior rather than adding a uniform envelope under DR-07. | Routes use HTTP exceptions and FastAPI validation; contract tests are absent. |
| NFR-DEP-01 | The development release uses one image containing the FastAPI service and React production build, published to GHCR and deployed to Azure Container Apps with min replicas 0 and max replicas 1. Azure SQL uses SQL login credentials from a Container Apps secret; a one-off Container Apps Job runs migrations and Admin seed before traffic under DR-19 and DR-20. | Test and CI gates precede Docker; Docker precedes development deployment; the approved Job succeeds before traffic is enabled; readiness and health checks pass. Validate the worker's scale-to-zero behavior and Azure SQL free-offer limits. | A combined Dockerfile and Docker smoke-test evidence exist; GHCR publication, Azure Container Apps deployment, the approved Job, and worker scale-to-zero evidence remain absent. |
| NFR-TEST-01 | Every approved functional and non-functional requirement has traceable verification evidence. | Each requirement links to an automated test, a documented manual check, or an explicitly approved exception; no requirement is marked verified without a retained result. | Backend integration tests and frontend CI checks exist; requirement-wide verification evidence remains incomplete. See [traceability](./requirements-traceability.md). |

## Threshold provenance and open values

| Measure | Draft value | Source and status |
|---|---:|---|
| Standard API response time | P95 at or below 2 seconds | Existing BRD target at 100 concurrent virtual users; not measured |
| Monthly availability | At least 99.5% | Existing BRD target, excluding scheduled maintenance; not measured |
| Failed logins | At most 5 per account and source IP in 15 minutes before production | Existing TDD policy, confirmed as a production gate by DR-10; implementation technology remains unselected; no Redis in dev topology |
| API 5xx alert | Above 5% over 5 minutes, with a minimum request volume | Existing TDD alert proposal; not configured |
| API latency alert | P95 above 2 seconds for 5 consecutive minutes | Existing TDD alert proposal; not configured |
| Database readiness alert | More than 2 consecutive minutes failing | Existing TDD alert proposal; implement after `/health/ready` is available |
| Lifecycle alert | 2 consecutive scheduled job failures | Existing TDD alert proposal; dev worker is process-bound and may pause when replicas scale to zero |
| Backup recovery objectives | Not specified | RPO/RTO require human approval; no numeric value is assumed |

## Verification policy

The criteria above are targets, not claims about current quality. The
[requirements traceability matrix](./requirements-traceability.md) identifies
source evidence, existing tests, and unverified criteria. A source file or
configuration value alone is not proof that a requirement passes in a
deployed environment. CI does not deploy. The approved Azure scope is
development only; production availability, rate limiting, CSRF, provider
data handling, and recovery gates must be satisfied before production is
considered.
