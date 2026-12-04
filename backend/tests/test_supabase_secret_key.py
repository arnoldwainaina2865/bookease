
from unittest.mock import patch

import pytest

from flask import Flask

from app.services.object_storage_service import (
    StorageError,
    storage_request,
)


@pytest.fixture
def storage_app():
    app = Flask(__name__)

    app.config.update(
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_SECRET_KEY="sb_secret_test_only",
        SUPABASE_SERVICE_ROLE_KEY="legacy-test-jwt",
    )

    with app.app_context():
        yield app


@patch("app.services.object_storage_service.requests.request")
def test_modern_secret_key(mock_request, storage_app):
    storage_request("GET", "bucket")

    headers = mock_request.call_args.kwargs["headers"]

    assert headers["apikey"] == "sb_secret_test_only"
    assert "Authorization" not in headers


@patch("app.services.object_storage_service.requests.request")
def test_legacy_fallback(mock_request, storage_app):
    storage_app.config["SUPABASE_SECRET_KEY"] = ""

    storage_request("GET", "bucket")

    headers = mock_request.call_args.kwargs["headers"]

    assert headers["apikey"] == "legacy-test-jwt"
    assert headers["Authorization"] == "Bearer legacy-test-jwt"


@patch("app.services.object_storage_service.requests.request")
def test_modern_key_without_legacy(mock_request, storage_app):
    storage_app.config["SUPABASE_SERVICE_ROLE_KEY"] = ""

    storage_request("GET", "bucket")

    headers = mock_request.call_args.kwargs["headers"]

    assert headers["apikey"] == "sb_secret_test_only"
    assert "Authorization" not in headers


@patch("app.services.object_storage_service.requests.request")
def test_missing_credentials(mock_request, storage_app):
    storage_app.config["SUPABASE_SECRET_KEY"] = ""
    storage_app.config["SUPABASE_SERVICE_ROLE_KEY"] = ""

    with pytest.raises(StorageError):
        storage_request("GET", "bucket")

    mock_request.assert_not_called()


@patch("app.services.object_storage_service.requests.request")
def test_invalid_secret_key(mock_request, storage_app):
    storage_app.config["SUPABASE_SECRET_KEY"] = "invalid-key"

    with pytest.raises(StorageError):
        storage_request("GET", "bucket")

    mock_request.assert_not_called()


@patch("app.services.object_storage_service.requests.request")
def test_credentials_cannot_be_overridden(
    mock_request, storage_app
):
    storage_request(
        "POST",
        "bucket",
        headers={
            "authorization": "Bearer unwanted",
            "APIKEY": "unwanted-key",
            "Content-Type": "image/webp",
            "Cache-Control": "max-age=0",
        },
    )

    headers = mock_request.call_args.kwargs["headers"]

    assert headers["apikey"] == "sb_secret_test_only"
    assert "authorization" not in headers
    assert "Authorization" not in headers
    assert "APIKEY" not in headers
    assert headers["Content-Type"] == "image/webp"
    assert headers["Cache-Control"] == "max-age=0"
