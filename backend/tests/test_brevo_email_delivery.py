from datetime import timedelta
from unittest.mock import patch

import pytest
import requests

from flask import Flask

from app.services.email_service import (
    send_password_reset_email,
)


@pytest.fixture
def brevo_app():
    app = Flask(__name__)

    app.config.update(
        EMAIL_BACKEND="brevo",
        BREVO_API_KEY="test-brevo-key",
        EMAIL_FROM="BookEase <noreply@example.com>",
        FRONTEND_URL="https://bookease.example",
        PASSWORD_RESET_TOKEN_EXPIRES=timedelta(minutes=30),
    )

    with app.app_context():
        yield app


@patch("app.services.email_service.requests.post")
def test_brevo_delivery(mock_post, brevo_app):
    mock_post.return_value.status_code = 201

    send_password_reset_email(
        "customer@example.com",
        "test-token"
    )

    mock_post.assert_called_once()

    args, kwargs = mock_post.call_args

    assert args[0] == "https://api.brevo.com/v3/smtp/email"

    assert kwargs["headers"]["api-key"] == "test-brevo-key"

    payload = kwargs["json"]

    assert payload["sender"] == {
        "name": "BookEase",
        "email": "noreply@example.com",
    }

    assert payload["to"] == [
        {"email": "customer@example.com"}
    ]

    assert payload["subject"] == "Reset your BookEase password"

    assert (
        "https://bookease.example/reset-password?token=test-token"
        in payload["textContent"]
    )

    assert "30 minutes" in payload["textContent"]
    assert kwargs["timeout"] == (5, 15)
    assert kwargs["allow_redirects"] is False


@pytest.mark.parametrize(
    "status", [301, 400, 401, 403, 429, 500, 503]
)
@patch("app.services.email_service.requests.post")
def test_brevo_rejection(mock_post, status, brevo_app):
    mock_post.return_value.status_code = status

    with pytest.raises(
        RuntimeError,
        match="Email provider rejected"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )


@pytest.mark.parametrize(
    "exception",
    [requests.Timeout, requests.ConnectionError]
)
@patch("app.services.email_service.requests.post")
def test_brevo_network_failure(
    mock_post, exception, brevo_app
):
    mock_post.side_effect = exception()

    with pytest.raises(
        RuntimeError,
        match="Email delivery request failed"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )


@pytest.mark.parametrize(
    "setting",
    ["BREVO_API_KEY", "EMAIL_FROM", "FRONTEND_URL"]
)
@patch("app.services.email_service.requests.post")
def test_missing_brevo_configuration(
    mock_post, setting, brevo_app
):
    brevo_app.config[setting] = ""

    with pytest.raises(
        RuntimeError,
        match="Email delivery is not configured"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )

    mock_post.assert_not_called()


@patch("app.services.email_service.requests.post")
def test_invalid_sender(mock_post, brevo_app):
    brevo_app.config["EMAIL_FROM"] = "invalid-sender"

    with pytest.raises(
        RuntimeError,
        match="Invalid email sender"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )

    mock_post.assert_not_called()


@patch("app.services.email_service.requests.post")
def test_brevo_token_url_encoding(mock_post, brevo_app):
    mock_post.return_value.status_code = 201

    send_password_reset_email(
        "customer@example.com",
        "test+token&value"
    )

    payload = mock_post.call_args.kwargs["json"]

    assert (
        "token=test%2Btoken%26value"
        in payload["textContent"]
    )
