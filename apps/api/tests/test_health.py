"""Tests for the API health endpoint, env validation, and error envelope."""

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app


def _make_client(**env_overrides: str) -> TestClient:
    settings = Settings(
        app_env="test",
        allowed_origins=env_overrides.get("allowed_origins", "http://localhost:5173"),
    )
    return TestClient(create_app(settings))


def test_health_endpoint_returns_ok_and_honest_status() -> None:
    client = _make_client()
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "airwrite-api"
    assert data["environment"] == "test"
    assert data["version"] == "0.1.0"
    assert data["database"] == "not_configured"
    assert data["models"] == {
        "handwriting_ocr": "not_loaded",
        "math_ocr": "not_loaded",
        "llm_provider": "not_loaded",
    }
    assert "timestamp" in data


def test_unknown_route_uses_consistent_error_envelope() -> None:
    client = _make_client()
    response = client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "http_404"
    assert isinstance(body["error"]["message"], str)


def test_cors_allows_configured_origin_and_blocks_unknown_origin() -> None:
    client = _make_client(allowed_origins="http://localhost:5173")

    allowed = client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get("/api/v1/health", headers={"Origin": "https://untrusted.example"})
    assert blocked.headers.get("access-control-allow-origin") is None


def test_settings_rejects_wildcard_or_invalid_origins() -> None:
    with pytest.raises(ValidationError):
        Settings(allowed_origins="*")

    with pytest.raises(ValidationError):
        Settings(allowed_origins="localhost:5173")
