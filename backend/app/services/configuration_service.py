"""Validate application configuration before startup."""

import re

from urllib.parse import urlsplit

from sqlalchemy.engine import make_url


def is_https_origin(value):
    try:
        parsed = urlsplit(value)

        return (
            parsed.scheme == "https"
            and bool(parsed.hostname)
            and parsed.hostname not in {
                "localhost", "127.0.0.1", "::1"
            }
            and parsed.username is None
            and parsed.password is None
            and parsed.path in ("", "/")
            and not parsed.query
            and not parsed.fragment
        )

    except ValueError:
        return False


def validate_configuration(app):

    environment = app.config.get("APP_ENV")

    if environment not in {
        "development", "testing", "production"
    }:
        raise RuntimeError(
            "APP_ENV must be development, testing or production."
        )

    if environment != "production":
        return

    errors = []

    if app.config.get("DEBUG"):
        errors.append(
            "Debug mode must be disabled in production."
        )

    database_url = make_url(
        app.config["SQLALCHEMY_DATABASE_URI"]
    )

    if database_url.drivername != "postgresql+psycopg":
        errors.append(
            "Production requires PostgreSQL with psycopg."
        )

    for name in ("SECRET_KEY", "JWT_SECRET_KEY"):

        value = app.config.get(name, "")

        if not isinstance(value, str) or len(value) < 32:
            errors.append(
                f"{name} must contain at least 32 characters."
            )

    if (
        app.config.get("SECRET_KEY")
        == app.config.get("JWT_SECRET_KEY")
    ):
        errors.append(
            "Flask and JWT secret keys must be different."
        )

    frontend_url = app.config.get("FRONTEND_URL", "")

    if not is_https_origin(frontend_url):
        errors.append(
            "Production FRONTEND_URL must be an HTTPS origin."
        )

    origins = app.config.get("CORS_ORIGINS", [])

    if not origins or any(
        not is_https_origin(origin)
        for origin in origins
    ):
        errors.append(
            "Production CORS origins must use HTTPS."
        )

    if frontend_url not in origins:
        errors.append(
            "FRONTEND_URL must be included in CORS_ORIGINS."
        )

    storage_uri = app.config.get(
        "RATELIMIT_STORAGE_URI", ""
    )

    if not storage_uri.startswith(
        ("redis://", "rediss://")
    ):
        errors.append(
            "Production requires Redis rate-limit storage."
        )

    # Production image storage.
    if app.config.get("STORAGE_BACKEND") != "supabase":
        errors.append(
            "Production STORAGE_BACKEND must be supabase."
        )

    if not is_https_origin(
        app.config.get("SUPABASE_URL", "")
    ):
        errors.append(
            "SUPABASE_URL must be an HTTPS origin."
        )

    secret_key = app.config.get("SUPABASE_SECRET_KEY", "")
    legacy_key = app.config.get("SUPABASE_SERVICE_ROLE_KEY", "")

    if secret_key and not secret_key.startswith("sb_secret_"):
        errors.append(
            "SUPABASE_SECRET_KEY must be a Supabase secret key."
        )

    if not secret_key and not legacy_key:
        errors.append(
            "SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY is required."
        )

    bucket = app.config.get(
        "SUPABASE_STORAGE_BUCKET", ""
    )

    if not re.fullmatch(r"[A-Za-z0-9_-]+", bucket):
        errors.append(
            "SUPABASE_STORAGE_BUCKET is invalid."
        )

    # Production transactional email.
    if app.config.get("EMAIL_BACKEND") != "brevo":
        errors.append(
            "Production EMAIL_BACKEND must be brevo."
        )

    if not app.config.get("BREVO_API_KEY"):
        errors.append(
            "BREVO_API_KEY is required."
        )

    if not app.config.get("EMAIL_FROM"):
        errors.append(
            "EMAIL_FROM is required."
        )

    if errors:
        raise RuntimeError(
            "Invalid production configuration:\n- "
            + "\n- ".join(errors)
        )
