from uuid import uuid4

import pytest
from starlette.testclient import TestClient


def register_recipient(client: TestClient) -> tuple[str, str]:
    email = f"recipient-{uuid4().hex}@example.com"
    password = "FoodLoop-test-password-2026!"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "organization_type": "RECIPIENT",
            "organization_name": "Test recipient",
            "full_name": "Test Recipient",
            "email": email,
            "password": password,
        },
    )

    assert response.status_code == 201, response.text
    assert response.json()["verification_status"] == "PENDING"
    return email, password


def test_registration_creates_recipient(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "organization_type": "RECIPIENT",
            "organization_name": "Test recipient",
            "full_name": "Test Recipient",
            "email": f"recipient-{uuid4().hex}@example.com",
            "password": "FoodLoop-test-password-2026!",
        },
    )

    assert response.status_code == 201, response.text
    assert response.json()["role"] == "RECIPIENT"
    assert response.json()["organization_id"] > 0


def test_login_sets_cookie_and_allows_current_user_read(client: TestClient) -> None:
    email, password = register_recipient(client)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 200, response.text
    assert response.json()["role"] == "RECIPIENT"
    assert "httponly" in response.headers["set-cookie"].lower()
    assert "secure" in response.headers["set-cookie"].lower()
    assert client.cookies.get("access_token")

    current_user = client.get("/api/v1/users/me")
    assert current_user.status_code == 200, current_user.text
    assert current_user.json()["email"] == email


def test_login_rejects_incorrect_password(client: TestClient) -> None:
    email, _ = register_recipient(client)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "incorrect-password"},
    )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "origin",
    ["https://untrusted.example", ""],
    ids=["untrusted-origin", "missing-origin"],
)
def test_registration_rejects_untrusted_or_missing_origin(
    client: TestClient,
    origin: str,
) -> None:
    response = client.post(
        "/api/v1/auth/register",
        headers={"Origin": origin},
        json={
            "organization_type": "RECIPIENT",
            "full_name": "Rejected User",
            "email": f"rejected-{uuid4().hex}@example.com",
            "password": "FoodLoop-test-password-2026!",
        },
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Untrusted request origin"


@pytest.mark.parametrize("cookie_value", [None, "invalid-token"])
def test_current_user_rejects_unauthenticated_access(
    client: TestClient,
    cookie_value: str | None,
) -> None:
    if cookie_value is not None:
        client.cookies.set("access_token", cookie_value)

    response = client.get("/api/v1/users/me")

    assert response.status_code == 401
