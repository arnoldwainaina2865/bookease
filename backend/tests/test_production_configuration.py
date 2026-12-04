import pytest

from flask import Flask

from config import normalize_database_url
from app.services.configuration_service import (
    validate_configuration,
)


@pytest.fixture
def production_app():

    app = Flask(__name__)

    app.config.update(
        APP_ENV="production",
        STORAGE_BACKEND="supabase",
        SUPABASE_URL="https://storage.example",
        SUPABASE_SERVICE_ROLE_KEY="test-storage-key",
        SUPABASE_STORAGE_BUCKET="bookease-images",
        EMAIL_BACKEND="brevo",
        BREVO_API_KEY="test-email-key",
        EMAIL_FROM="BookEase <hello@example.com>",
        DEBUG=False,
        SECRET_KEY="a" * 64,
        JWT_SECRET_KEY="b" * 64,
        SQLALCHEMY_DATABASE_URI=(
            "postgresql+psycopg://"
            "test:test@database.example/bookease"
        ),
        FRONTEND_URL="https://bookease.example",
        CORS_ORIGINS=[
            "https://bookease.example"
        ],
        RATELIMIT_STORAGE_URI=(
            "rediss://redis.example:6379/0"
        ),
    )

    return app


def test_valid_production_configuration(production_app):
    validate_configuration(production_app)


@pytest.mark.parametrize(
    "setting,value,expected",
    [
        (
            "APP_ENV",
            "invalid",
            "APP_ENV"
        ),
        (
            "DEBUG",
            True,
            "Debug mode"
        ),
        (
            "SQLALCHEMY_DATABASE_URI",
            "sqlite:///bookease.db",
            "PostgreSQL"
        ),
        (
            "SECRET_KEY",
            "short",
            "SECRET_KEY"
        ),
        (
            "JWT_SECRET_KEY",
            "short",
            "JWT_SECRET_KEY"
        ),
        (
            "JWT_SECRET_KEY",
            "a" * 64,
            "must be different"
        ),
        (
            "FRONTEND_URL",
            "http://localhost:5173",
            "HTTPS origin"
        ),
        (
            "CORS_ORIGINS",
            ["*"],
            "CORS origins"
        ),
        (
            "CORS_ORIGINS",
            [],
            "CORS origins"
        ),
        (
            "CORS_ORIGINS",
            ["https://other.example"],
            "included in CORS_ORIGINS"
        ),
        (
            "RATELIMIT_STORAGE_URI",
            "memory://",
            "Redis"
        ),
    ]
)
def test_unsafe_configuration_rejected(
    production_app, setting, value, expected
):

    production_app.config[setting] = value

    with pytest.raises(RuntimeError, match=expected):
        validate_configuration(production_app)


@pytest.mark.parametrize(
    "original,expected",
    [
        (
            "postgres://user:pass@host/db",
            "postgresql+psycopg://user:pass@host/db"
        ),
        (
            "postgresql://user:pass@host/db",
            "postgresql+psycopg://user:pass@host/db"
        ),
        (
            "postgresql+psycopg://user:pass@host/db",
            "postgresql+psycopg://user:pass@host/db"
        ),
        (
            "sqlite:///bookease.db",
            "sqlite:///bookease.db"
        ),
    ]
)
def test_database_url_normalization(original, expected):
    assert normalize_database_url(original) == expected


def test_development_configuration_remains_supported():

    app = Flask(__name__)

    app.config.update(
        APP_ENV="development",
        SQLALCHEMY_DATABASE_URI="sqlite:///bookease.db",
        RATELIMIT_STORAGE_URI="memory://",
    )

    validate_configuration(app)


def test_allowed_cors_origin(client):

    response = client.get(
        "/api/health",
        headers={
            "Origin": "http://localhost:5174"
        }
    )

    assert response.status_code == 200

    assert response.headers.get(
        "Access-Control-Allow-Origin"
    ) == "http://localhost:5174"


def test_untrusted_cors_origin(client):

    response = client.get(
        "/api/health",
        headers={
            "Origin": "https://untrusted.example"
        }
    )

    assert response.status_code == 200

    assert "Access-Control-Allow-Origin" not in response.headers


def test_authorized_cors_preflight(client):

    response = client.options(
        "/api/provider/account/visibility",
        headers={
            "Origin": "http://localhost:5174",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": (
                "Authorization, Content-Type"
            ),
        }
    )

    assert response.status_code in (200, 204)

    assert response.headers.get(
        "Access-Control-Allow-Origin"
    ) == "http://localhost:5174"

    allowed_headers = response.headers.get(
        "Access-Control-Allow-Headers", ""
    ).lower()

    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers


@pytest.mark.parametrize(
    "setting,value",
    [
        ("STORAGE_BACKEND", "local"),
        ("SUPABASE_URL", "http://storage.example"),
        ("SUPABASE_SERVICE_ROLE_KEY", ""),
        ("SUPABASE_STORAGE_BUCKET", "../private"),
        ("EMAIL_BACKEND", "smtp"),
        ("EMAIL_BACKEND", "resend"),
        ("BREVO_API_KEY", ""),
        ("EMAIL_FROM", ""),
    ]
)
def test_production_cloud_configuration_required(
    production_app, setting, value
):
    production_app.config[setting] = value

    with pytest.raises(RuntimeError, match=setting):
        validate_configuration(production_app)
