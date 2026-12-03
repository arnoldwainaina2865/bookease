from datetime import timedelta
from unittest.mock import patch

import pytest
import requests

from flask import Flask

from app.services.email_service import (
    send_password_reset_email,
)


@pytest.fixture
def email_app():

    app = Flask(__name__)

    app.config.update(
        EMAIL_BACKEND="resend",
        RESEND_API_KEY="test-api-key",
        EMAIL_FROM="BookEase <hello@example.com>",
        FRONTEND_URL="https://bookease.example",
        PASSWORD_RESET_TOKEN_EXPIRES=timedelta(
            minutes=30
        ),
    )

    with app.app_context():
        yield app


@patch("app.services.email_service.requests.post")
def test_resend_delivery(mock_post, email_app):

    mock_post.return_value.status_code = 200

    send_password_reset_email(
        "customer@example.com",
        "test-token"
    )

    args, kwargs = mock_post.call_args

    assert args[0] == "https://api.resend.com/emails"

    assert kwargs["headers"]["Authorization"] == (
        "Bearer test-api-key"
    )

    assert kwargs["json"]["to"] == [
        "customer@example.com"
    ]

    assert kwargs["json"]["from"] == (
        "BookEase <hello@example.com>"
    )

    assert (
        "https://bookease.example/"
        "reset-password?token=test-token"
    ) in kwargs["json"]["text"]

    assert "30 minutes" in kwargs["json"]["text"]
    assert kwargs["allow_redirects"] is False


@pytest.mark.parametrize("status", [400, 401, 429, 500])
@patch("app.services.email_service.requests.post")
def test_resend_rejection(
    mock_post, status, email_app
):

    mock_post.return_value.status_code = status

    with pytest.raises(
        RuntimeError,
        match="Email provider rejected"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )


@patch("app.services.email_service.requests.post")
def test_resend_timeout(mock_post, email_app):

    mock_post.side_effect = requests.Timeout()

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
    ["RESEND_API_KEY", "EMAIL_FROM", "FRONTEND_URL"]
)
@patch("app.services.email_service.requests.post")
def test_missing_email_configuration(
    mock_post, setting, email_app
):

    email_app.config[setting] = ""

    with pytest.raises(
        RuntimeError,
        match="Email delivery is not configured"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )

    mock_post.assert_not_called()


def test_unsupported_email_backend(email_app):

    email_app.config["EMAIL_BACKEND"] = "invalid"

    with pytest.raises(
        RuntimeError,
        match="Unsupported email backend"
    ):
        send_password_reset_email(
            "customer@example.com",
            "test-token"
        )
