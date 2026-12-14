---
title: Backend integration tests
description: Run FoodLoop backend integration tests against an isolated SQL Server database
---

## Requirements

* SQL Server with permission to create the `FoodLoopTest` database
* Microsoft ODBC Driver 17 or 18 for SQL Server
* Python dependencies from `requirements-test.txt`

The test fixture creates `FoodLoopTest` if needed and drops/recreates the
application tables before and after the test session. Do not point the tests
at a development, staging, or production database.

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
`mssql+pyodbc` URL whose database name is exactly `FoodLoopTest`.
