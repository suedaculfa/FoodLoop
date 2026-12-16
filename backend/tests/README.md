---
title: Backend integration tests
description: Run FoodLoop backend integration tests against an isolated SQL Server database
---

## Requirements

* SQL Server with permission to create and drop `FoodLoopTest_*` databases
* Microsoft ODBC Driver 17 or 18 for SQL Server
* Python dependencies from `requirements-test.txt`

Each pytest process creates a uniquely named `FoodLoopTest_<random>` database
and drops only that generated database at the end of the session. A supplied
`TEST_DATABASE_URL` must name `FoodLoopTest` or `FoodLoopTest_*`; the fixture
replaces that database name with its unique test database. It refuses to reuse
an existing generated name. Never use a development, staging, or production
SQL Server credential or endpoint for tests.

## Run locally

From the repository root, set the connection settings for your local SQL
Server. The default host is `127.0.0.1`; set the port and ODBC driver to match
your installation.

```powershell
$env:TEST_DATABASE_PASSWORD = '<local SQL Server password>'
$env:TEST_DATABASE_HOST = '127.0.0.1'
$env:TEST_DATABASE_PORT = '1434'
$env:TEST_DATABASE_DRIVER = 'ODBC Driver 17 for SQL Server'
Push-Location backend
python -m pip install -r requirements-test.txt
python -m pytest -q tests
Pop-Location
```

Alternatively, provide `TEST_DATABASE_URL` as a SQLAlchemy
`mssql+pyodbc` URL whose database name is `FoodLoopTest` or starts with
`FoodLoopTest_`. Tests use independent sessions for concurrent reservation
requests; each run uses its own database.
