from sqlalchemy.exc import OperationalError
from starlette.testclient import TestClient

from app.core.config import settings
from app.core.database import get_db
from app.main import app


def test_liveness_health_endpoint(client: TestClient) -> None:
    response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert response.headers["access-control-allow-origin"] == settings.app_origin


def test_health_endpoint_rejects_untrusted_origin(client: TestClient) -> None:
    response = client.get(
        "/health/live",
        headers={"Origin": "https://untrusted.example"},
    )

    assert response.status_code == 403


def test_readiness_returns_ok_when_database_is_reachable(
    client: TestClient,
) -> None:
    response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_returns_service_unavailable_when_database_fails(
    client: TestClient,
) -> None:
    class UnavailableSession:
        def execute(self, *_args, **_kwargs):
            raise OperationalError("SELECT 1", {}, RuntimeError("Database unavailable"))

    previous_override = app.dependency_overrides[get_db]
    app.dependency_overrides[get_db] = lambda: UnavailableSession()
    try:
        response = client.get("/health/ready")
    finally:
        app.dependency_overrides[get_db] = previous_override

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}
