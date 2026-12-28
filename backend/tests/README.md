---
title: Backend integration tests
description: Run FoodLoop backend integration tests against an isolated SQL Server database
---

## Requirements

* A disposable, test-only SQL Server instance with permission to create and
  drop `FoodLoopTest_*` databases
* Microsoft ODBC Driver 17 or 18 for SQL Server
* Python dependencies from `requirements-test.txt`

Each pytest process creates a uniquely named `FoodLoopTest_<random>` database
and drops only that generated database at the end of the session. A supplied
`TEST_DATABASE_URL` must name `FoodLoopTest` or `FoodLoopTest_*`; the fixture
replaces that database name with its unique test database. It refuses to reuse
an existing generated name. Never use a development, staging, or production
SQL Server credential or endpoint for tests. A test database name alone is
not sufficient: `TEST_DATABASE_APPROVED_HOST` must explicitly name the exact
`host:port` approved for destructive test setup and cleanup. No host or port
is assumed. Both setup and cleanup validate this approval, the generated
database name, and supported connection options before database operations.
URL connection overrides (including `odbc_connect`, DSN, and server/database
query parameters) are rejected.

## Run locally

Provision a separate disposable SQL Server instance; do not use the normal
development Compose database or its host port `1434`. Use a different port,
independently verify the instance identity, and replace the placeholders with
its test-only connection settings. Explicitly approve only that endpoint.
Run the following from the repository root:

```powershell
$env:TEST_DATABASE_PASSWORD = '<test-only SQL Server password>'
$env:TEST_DATABASE_HOST = '<verified test-only host>'
$env:TEST_DATABASE_PORT = '<verified test-only port>'
$env:TEST_DATABASE_APPROVED_HOST = '<verified test-only host>:<verified test-only port>'
$env:TEST_DATABASE_DRIVER = 'ODBC Driver 17 for SQL Server'
Push-Location backend
python -m pip install -r requirements-test.txt
python -m pytest -q tests
Pop-Location
```

Alternatively, provide `TEST_DATABASE_URL` as a SQLAlchemy
`mssql+pyodbc` URL with an explicit host and port whose database name is
`FoodLoopTest` or starts with `FoodLoopTest_`. The URL's host and port must
match `TEST_DATABASE_APPROVED_HOST`; approval is required for either connection
configuration. Supported URL options are `driver` (ODBC Driver 17 or 18 for
SQL Server), `TrustServerCertificate`, and `Encrypt` (the latter two accept
`yes`/`no`). Tests use independent sessions for concurrent reservation
requests; each run uses its own database. CI approves only the loopback
endpoint of the disposable SQL Server container it creates.
