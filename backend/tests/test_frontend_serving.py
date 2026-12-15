from pathlib import Path

from fastapi.testclient import TestClient

from app import main


def test_frontend_and_spa_routes_are_served(
    client: TestClient,
    tmp_path: Path,
    monkeypatch,
) -> None:
    assets_dir = tmp_path / "assets"
    assets_dir.mkdir()
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")
    (assets_dir / "app.js").write_text("window.foodloop = true;", encoding="utf-8")
    monkeypatch.setattr(main, "FRONTEND_DIST_DIR", tmp_path)

    root_response = client.get("/")
    page_refresh_response = client.get("/recipient/dashboard")
    asset_response = client.get("/assets/app.js")

    assert root_response.status_code == 200
    assert "id='root'" in root_response.text
    assert page_refresh_response.status_code == 200
    assert "id='root'" in page_refresh_response.text
    assert asset_response.status_code == 200
    assert asset_response.text == "window.foodloop = true;"


def test_unknown_api_route_does_not_return_spa(
    client: TestClient,
    tmp_path: Path,
    monkeypatch,
) -> None:
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")
    monkeypatch.setattr(main, "FRONTEND_DIST_DIR", tmp_path)

    response = client.get("/api/not-a-route")

    assert response.status_code == 404
    assert "id='root'" not in response.text
