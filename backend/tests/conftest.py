from __future__ import annotations

import os
import re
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


def _validate_test_database_url(url: URL) -> None:
    if url.drivername != "mssql+pyodbc":
        raise RuntimeError("Backend tests require a mssql+pyodbc TEST_DATABASE_URL.")
    if not url.host or not url.port:
        raise RuntimeError("Backend tests require an explicit test-only host and port.")
    approved_host = os.getenv("TEST_DATABASE_APPROVED_HOST")
    if approved_host != f"{url.host}:{url.port}":
        raise RuntimeError(
            "TEST_DATABASE_APPROVED_HOST must explicitly approve this host:port "
            "as a disposable test-only SQL Server instance."
        )
    if set(url.query) - {"driver", "TrustServerCertificate", "Encrypt"}:
        raise RuntimeError("Test database URL contains unsupported connection options.")
    if url.query.get("driver") not in (
        "ODBC Driver 17 for SQL Server",
        "ODBC Driver 18 for SQL Server",
    ):
        raise RuntimeError("Backend tests require ODBC Driver 17 or 18 for SQL Server.")
    for option in ("TrustServerCertificate", "Encrypt"):
        if option in url.query and url.query[option] not in ("yes", "no"):
            raise RuntimeError(f"Test database URL requires yes/no for {option}.")
    if not re.fullmatch(r"FoodLoopTest_[0-9A-F]{12}", url.database or ""):
        raise RuntimeError("Backend tests require an isolated FoodLoopTest_* database.")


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
            host=os.getenv("TEST_DATABASE_HOST"),
            port=int(os.environ["TEST_DATABASE_PORT"])
            if os.getenv("TEST_DATABASE_PORT")
            else None,
            database=database_name,
            query={
                "driver": os.getenv(
                    "TEST_DATABASE_DRIVER", "ODBC Driver 18 for SQL Server"
                ),
                "TrustServerCertificate": "yes",
            },
        )

    _validate_test_database_url(url)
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

    _validate_test_database_url(TEST_DATABASE_URL)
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

    created = False
    engine: Engine | None = None
    try:
        with connection:
            database_exists = connection.execute(
                text("SELECT DB_ID(:database_name)"),
                {"database_name": TEST_DATABASE_URL.database},
            ).scalar_one()
            if database_exists is not None:
                raise RuntimeError("Refusing to reuse an existing isolated test database.")
            connection.exec_driver_sql(f"CREATE DATABASE [{TEST_DATABASE_URL.database}]")
            created = True

        engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
        Base.metadata.create_all(engine)
        yield engine
    finally:
        try:
            if engine is not None:
                engine.dispose()
            if created:
                _validate_test_database_url(TEST_DATABASE_URL)
                with master_engine.connect() as connection:
                    connection.exec_driver_sql(
                        f"ALTER DATABASE [{TEST_DATABASE_URL.database}] "
                        "SET SINGLE_USER WITH ROLLBACK IMMEDIATE"
                    )
                    connection.exec_driver_sql(f"DROP DATABASE [{TEST_DATABASE_URL.database}]")
        finally:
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
