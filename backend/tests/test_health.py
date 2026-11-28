"""Health endpoint tests."""

from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_health_returns_ok():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_root_returns_status():
    response = client.get("/")
    assert response.status_code == 200
    ctype = response.headers.get("content-type", "")
    if "json" in ctype:
        assert response.json()["status"] == "ok"
    else:
        # Frontend static export is being served — expect the app shell HTML.
        assert "PSX Signal Lab" in response.text
