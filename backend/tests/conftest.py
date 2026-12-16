from __future__ import annotations

import os
import secrets
import time
from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, URL, make_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker
from starlette.testclient import TestClient

TEST_DATABASE_PREFIX = "FoodLoopTest"
os.environ.setdefault("APP_ORIGIN", "http://localhost:5173")
os.environ["COOKIE_SECURE"] = "true"


def _test_database_url() -> URL:
    database_name = f"{TEST_DATABASE_PREFIX}_{uuid4().hex[:12].upper()}"
    configured_url = os.getenv("TEST_DATABASE_URL")
    if configured_url:
        url = make_url(configured_url)
        if url.database != TEST_DATABASE_PREFIX and not (
            url.database and url.database.startswith(f"{TEST_DATABASE_PREFIX}_")
        ):
            raise RuntimeError(
                "TEST_DATABASE_URL must target the dedicated FoodLoopTest database "
                "or a FoodLoopTest_* database."
            )
        url = url.set(database=database_name)
    else:
        password = os.getenv("TEST_DATABASE_PASSWORD")
        if not password:
            raise RuntimeError(
                "Set TEST_DATABASE_PASSWORD or TEST_DATABASE_URL before running backend tests."
            )

        url = URL.create(
            "mssql+pyodbc",
            username=os.getenv("TEST_DATABASE_USER", "sa"),
            password=password,
            host=os.getenv("TEST_DATABASE_HOST", "127.0.0.1"),
            port=int(os.getenv("TEST_DATABASE_PORT", "1433")),
            database=database_name,
            query={
                "driver": os.getenv(
                    "TEST_DATABASE_DRIVER", "ODBC Driver 18 for SQL Server"
                ),
                "TrustServerCertificate": "yes",
            },
        )

    if url.drivername != "mssql+pyodbc":
        raise RuntimeError("Backend tests require a mssql+pyodbc TEST_DATABASE_URL.")
    if not url.database or not url.database.startswith(f"{TEST_DATABASE_PREFIX}_"):
        raise RuntimeError("Backend tests require an isolated FoodLoopTest_* database.")
    return url


TEST_DATABASE_URL = _test_database_url()
os.environ["DATABASE_URL"] = TEST_DATABASE_URL.render_as_string(hide_password=False)
os.environ["JWT_SECRET_KEY"] = secrets.token_urlsafe(48)


@pytest.fixture(scope="session")
def database_engine() -> Iterator[Engine]:
    from app.core.database import Base
    from app.modules.auth.models import User  # noqa: F401
    from app.modules.listings.models import FoodListing  # noqa: F401
    from app.modules.organizations.models import Organization  # noqa: F401
    from app.modules.reservations.models import Reservation  # noqa: F401

    master_engine = create_engine(
        TEST_DATABASE_URL.set(database="master"),
        isolation_level="AUTOCOMMIT",
        pool_pre_ping=True,
        connect_args={"timeout": 5},
    )
    deadline = time.monotonic() + 120
    connection = None
    last_error: OperationalError | None = None

    while time.monotonic() < deadline:
        try:
            connection = master_engine.connect()
            break
        except OperationalError as error:
            last_error = error
            time.sleep(2)

    if connection is None:
        master_engine.dispose()
        raise RuntimeError(
            "Could not connect to SQL Server within 120 seconds; check the service, "
            "credentials, and ODBC driver."
        ) from last_error

    try:
        database_exists = connection.execute(
            text("SELECT DB_ID(:database_name)"),
            {"database_name": TEST_DATABASE_URL.database},
        ).scalar_one()
        if database_exists is None:
            connection.exec_driver_sql(f"CREATE DATABASE [{TEST_DATABASE_URL.database}]")
        else:
            raise RuntimeError(
                "Refusing to reuse an existing isolated test database."
            )
    finally:
        connection.close()

    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    try:
        Base.metadata.create_all(engine)
        yield engine
    finally:
        engine.dispose()
        with master_engine.connect() as connection:
            connection.exec_driver_sql(
                f"ALTER DATABASE [{TEST_DATABASE_URL.database}] "
                "SET SINGLE_USER WITH ROLLBACK IMMEDIATE"
            )
            connection.exec_driver_sql(f"DROP DATABASE [{TEST_DATABASE_URL.database}]")
        master_engine.dispose()


@pytest.fixture
def client(database_engine: Engine) -> Iterator[TestClient]:
    from app.core.config import settings
    from app.core.database import get_db
    from app.main import app

    test_session = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=database_engine,
    )

    def override_get_db() -> Iterator[Session]:
        with test_session() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(
            app,
            base_url="https://testserver",
            headers={"Origin": settings.app_origin},
        ) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_db, None)
