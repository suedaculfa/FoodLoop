---
title: FoodLoop Security Design
description: Draft current security controls, development requirements, threat boundaries, and production release gates
ms.date: 2026-12-28
---

## Document control

> **Status: DRAFT. DR-10, DR-11, DR-14, DR-19, DR-20, DR-33, DR-35, and DR-36 are approved; controls remain to be implemented and verified.**

## Current controls observed

* Passwords are processed using `argon2.PasswordHasher`.
* Login issues a JWT whose algorithm and lifetime are configurable; defaults
  in settings are HS256 and 30 minutes.
* JWT is placed in an HttpOnly cookie with `SameSite=Lax`.
* Protected requests load the current user from the database, reject inactive
  users, and enforce role and organization approval in dependencies.
* User blocking does not currently invalidate previously issued tokens;
  DR-35 approves `token_version` invalidation on logout and Admin block.
* DR-33 approves recording the user-block reason, acting Admin, and action
  time; the current schema does not persist this data.
* CORS allows the single application origin configured through `APP_ORIGIN`.
* State-changing requests require an exact matching Origin; requests carrying
  any other Origin are rejected.
* The authentication cookie defaults to `Secure` and remains `HttpOnly` with
  `SameSite=Lax`.
* No login rate limit, CSRF token validation, or production secret-provider
  integration was found.

Evidence: [security.py](../backend/app/core/security.py),
[auth/router.py](../backend/app/modules/auth/router.py),
[auth/dependencies.py](../backend/app/modules/auth/dependencies.py),
[config.py](../backend/app/core/config.py), and
[main.py](../backend/app/main.py). The current backend tests cover
unauthenticated access, Origin rejection, cookie attributes, and Admin seed
secret handling; the complete role/organization matrix remains untested.

## Threat boundaries

| Boundary | Assets and risk | Required control or status |
|---|---|---|
| Browser to API | Session cookie could be exposed or used in a cross-site state-changing request | Development requires one origin, HTTPS, `Secure`/`HttpOnly` cookie, and Origin validation; CSRF token is required before production under DR-11 |
| Public login | Credential guessing and account enumeration | DR-10 requires five failed attempts per account/IP in 15 minutes before production; implementation technology is not selected and Redis is excluded from development |
| API to database | Cross-organization access, over-allocation, inconsistent transitions | Per-request authorization and ownership checks exist; concurrency and status behavior need tests |
| API to Gemini | Free-text recipient query can contain personal data; listing text can contain untrusted content | DR-36 requires AI disabled by default, Turkish responses, eligible/open listings only, no personal data to the provider, and clear no-result/error fallback. Show the user notice, do not log prompts, verify provider retention before release, use only Donor-written facts, constrain candidate IDs, and keep AI output untrusted under DR-09 and DR-14 |
| Deployment configuration | Secrets or development credentials reused in production | Inject the strong unique development Admin password through `ADMIN_PASSWORD`; the seed script refuses missing or short values and never prints it |
| Local SQL Server configuration | A development credential could be reused or copied to shared environments | `docker-compose.yml` reads the local database password from an untracked environment file under BL-SEC-04; its value is not reproduced here. Azure SQL uses a SQL login with its password in a Container Apps secret under DR-19 |
| Admin operations | Organization and user status changes may be difficult to investigate without a shared audit record | No unified append-only Admin action trail was found; BL-AUDIT-01 tracks event scope, approval, retention, implementation, and tests |

## Target security requirements

The binding draft acceptance criteria are in
[non-functional requirements](./non-functional-requirements.md). The
approved development and production boundaries are:

* Authentication, role authorization, active-user checks, and organization
  approval on protected operations.
* Development is served from one origin. Set the session cookie `Secure` and
  validate the request Origin against the required `APP_ORIGIN` environment
  setting. For local Vite development, configure that setting to the Vite
  origin and use the Vite `/api` proxy. The approved Container Apps ingress
  must use HTTPS.
* A CSRF token and login throttling are mandatory before production. DR-10
  retains the TDD threshold of five failed attempts per account and source IP
  in 15 minutes; the production counter technology is not selected. Redis is
  excluded from the approved development topology.
* Do not commit any secret. Supply the strong, unique development Admin
  password through the `ADMIN_PASSWORD` runtime secret. The seed script
  rejects missing values and passwords shorter than 16 characters, and never
  prints the password. The Docker image contains the seeder but no password.
  Run the seeder in the one-off pre-traffic Container Apps Job under DR-20.
  Azure SQL uses a SQL login whose password is a Container Apps secret under
  DR-19. Do not reuse the local Compose credential for deployment.
* Redact passwords, tokens, cookies, CSRF values, and sensitive request data
  from logs.
* The development one-origin topology does not require cross-origin CORS.
  Configure only the approved origin; production origin and cookie details
  require a separate deployment review.

## AI data handling

The current recommendation path sends the original request text plus a bounded
set of candidate listing titles, descriptions, categories, and IDs to Gemini.
No password, token, or organization contact field is deliberately included in
that payload, but free text can contain personal data. DR-36 requires that
personal data not be sent; this exclusion and the default-off `AI_ENABLED`
gate are not implemented. Responses must be Turkish and limited to eligible,
open listings, with clear no-result/error messages and fallback to normal
browsing. Under DR-14, the user must be notified before processing, prompts
must not be logged, and AI must not be enabled until provider data-retention
conditions have been verified and accepted. The feature remains release-blocked.

Listing description text is untrusted input. The ranking prompt instructs the
model to treat listing content as data, and returned IDs are constrained to
the database candidate set. This reduces one class of risk but does not
replace authorization, eligibility validation, privacy review, or output
verification.

## Approved security decisions and remaining release gates

* DR-10: implement distributed login throttling before production. The
  production technology, failure behavior, and trusted proxy configuration
  must be selected and tested.
* DR-11: use one origin, `Secure` cookies, and Origin validation in development.
  Add CSRF-token protection before production.
* DR-14: display the AI notice, do not log prompts, and verify provider
  retention conditions before enabling AI for users.
* DR-19: use an Azure SQL login and store its password as a Container Apps
  secret.
* DR-20: run migrations and Admin seed in a one-off Container Apps Job before
  traffic, with `ADMIN_PASSWORD` supplied as a secret.
* DR-33: persist user-block reason, acting Admin, and action time.
* DR-35: increment `token_version` on logout and Admin block and reject older
  tokens.
* DR-36: keep Recipient AI off by default, prevent publication, exclude
  personal data, and provide approved response/fallback behavior.
* The development deployment uses the one-origin design recorded in
  [ADR-001](./adr/ADR-001-dev-deployment-topology.md). Production identity,
  key rotation, audit retention, and incident-response ownership remain
  outside the approved development scope.

See [decisions](./decisions.md) and the [deployment
architecture](./deployment-architecture.md).
