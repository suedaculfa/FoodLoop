---
title: FoodLoop
description: Local development guide and documentation index for the FoodLoop food redistribution platform
ms.date: 2026-12-17
---

## FoodLoop

FoodLoop connects businesses with surplus food to charitable organizations.
The approved development stack is React and TypeScript, FastAPI, SQLAlchemy,
Alembic, SQL Server/Azure SQL, and Gemini.

## Development deployment target

The human-approved DR-18 development target is one container containing the
FastAPI application and React production build, hosted on Azure Container
Apps. The image is published to GitHub Container Registry (GHCR); Azure SQL
uses the free offer under Azure for Students, subject to eligibility and
limits. AKS, Redis, Azure Container Registry, and Azure Static Web Apps are
not part of this development target. This does not approve production
deployment.

See [ADR-001](docs/adr/ADR-001-dev-deployment-topology.md) and the
[documentation index](docs/README.md) for the approved boundaries and current
implementation status.

## Agentic development workflow

FoodLoop uses the installed HVE Core plugin for requirements, planning,
implementation, testing, review, and documentation maintenance. Follow the
[HVE Core Agentic SDLC guide](docs/agentic-sdlc.md) before starting a task.
Every implementation task must trace to approved requirement and backlog IDs,
retain test evidence, and update affected Markdown documents.

## Local development

The following steps run SQL Server, FastAPI, and Vite separately. The
repository's `docker-compose.yml` starts only SQL Server; it does not start
the application.

1. Start the local SQL Server service from the repository root:

   ```powershell
   docker compose up -d sqlserver
   ```

   The current Compose file contains a tracked development database
   credential. Do not reuse it outside isolated local development; removing
   embedded credentials is tracked as `BL-SEC-04`. SQL Server is exposed on
   host port `1434`; the host Python environment also needs the ODBC driver
   named in its `DATABASE_URL`.

2. Configure `backend/.env` locally. This file is ignored by Git. Supply
   `DATABASE_URL`, `JWT_SECRET_KEY`, and `APP_ORIGIN` for your environment.
   When using the Compose SQL Server, point the connection URL at
   `localhost:1434`. For HTTP Vite development, set `APP_ORIGIN` to
   `http://localhost:5173` and `COOKIE_SECURE` to `false`. Add
   `GOOGLE_API_KEY` only when testing Gemini. Never put secret values in
   documentation or commit them.

3. In PowerShell, install backend dependencies, apply migrations, and start
   FastAPI:

   ```powershell
   Set-Location backend
   py -3.12 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   python -m alembic upgrade head
   python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```

   To seed the development Admin account, set a unique `ADMIN_PASSWORD` in
   the local process environment before running `python seed_admin.py`. The
   seeder requires at least 16 characters and does not print the password.

4. In a second PowerShell terminal, install frontend dependencies and start
   Vite:

   ```powershell
   Set-Location frontend
   npm ci
   npm run dev
   ```

   Open `http://localhost:5173`. The frontend uses relative API paths by
   default; Vite proxies `/api` and `/health` to `http://127.0.0.1:8000`.
   Set `FOODLOOP_API_PROXY_TARGET` if the local backend uses another address.

## Verification

Backend tests require SQL Server and a dedicated test database named
`FoodLoopTest`. Set `TEST_DATABASE_URL` or `TEST_DATABASE_PASSWORD` in the
local environment. The test fixture creates and drops tables in that
database, so never point it at a shared or production database. With the
Compose SQL Server, use host port `1434` in `TEST_DATABASE_URL`, or set
`TEST_DATABASE_PORT=1434` when using the password-based configuration. Run
tests from `backend`:

```powershell
python -m pip install -r requirements-test.txt
python -m pytest -q tests
```

The current backend suite contains 16 tests. Frontend checks run from
`frontend`:

```powershell
npm run lint
npm run build
```

GitHub Actions runs the SQL Server-backed backend tests and frontend lint and
build on pushes and pull requests. The workflow does not deploy. See
[requirements traceability](docs/requirements-traceability.md) for coverage
and known test gaps.
