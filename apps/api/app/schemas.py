"""Shared Pydantic response schemas for AirWrite API."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ModelStatus = Literal["not_loaded"]


def _default_models() -> dict[str, ModelStatus]:
    return {
        "handwriting_ocr": "not_loaded",
        "math_ocr": "not_loaded",
        "llm_provider": "not_loaded",
    }


class HealthResponse(BaseModel):
    """API health and readiness status returned by GET /api/v1/health."""

    status: Literal["ok"] = "ok"
    service: str = "airwrite-api"
    version: str
    environment: Literal["development", "test", "production"]
    timestamp: datetime
    database: Literal["not_configured"] = "not_configured"
    models: dict[str, ModelStatus] = Field(default_factory=_default_models)


class ErrorDetail(BaseModel):
    """Consistent error envelope used across all API failures."""

    code: str
    message: str


class ErrorResponse(BaseModel):
    """Top-level JSON error response."""

    error: ErrorDetail
