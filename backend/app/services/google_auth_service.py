"""Secure Google Identity Services token verification."""

from flask import current_app
from google.oauth2 import id_token
from google.auth.transport import requests
from google.auth.exceptions import GoogleAuthError, TransportError


class GoogleAuthenticationError(Exception):
    """Invalid or untrusted Google credentials."""


class GoogleAuthenticationUnavailable(Exception):
    """Google authentication is temporarily unavailable."""


def verify_google_credential(credential):
    """Verify a Google ID token and return trusted identity fields."""

    client_id = current_app.config.get("GOOGLE_CLIENT_ID", "")

    if not client_id:
        raise GoogleAuthenticationUnavailable(
            "Google authentication is not configured."
        )

    if (
        not isinstance(credential, str)
        or not credential.strip()
        or len(credential) > 8192
    ):
        raise GoogleAuthenticationError(
            "Invalid Google credential."
        )

    try:
        claims = id_token.verify_oauth2_token(
            credential,
            requests.Request(),
            audience=client_id
        )

    except TransportError as exc:
        raise GoogleAuthenticationUnavailable(
            "Unable to reach Google. Please try again."
        ) from exc

    except (ValueError, GoogleAuthError) as exc:
        raise GoogleAuthenticationError(
            "Invalid or expired Google credential."
        ) from exc

    if claims.get("iss") not in (
        "accounts.google.com",
        "https://accounts.google.com"
    ):
        raise GoogleAuthenticationError(
            "Invalid Google token issuer."
        )

    if claims.get("aud") != client_id:
        raise GoogleAuthenticationError(
            "Invalid Google token audience."
        )

    if claims.get("email_verified") is not True:
        raise GoogleAuthenticationError(
            "Your Google email must be verified."
        )

    subject = claims.get("sub")
    email = claims.get("email")
    name = claims.get("name")

    if (
        not isinstance(subject, str)
        or not subject.strip()
        or len(subject) > 255
    ):
        raise GoogleAuthenticationError(
            "Invalid Google account identity."
        )

    if not isinstance(email, str):
        raise GoogleAuthenticationError(
            "Google email is unavailable."
        )

    email = email.strip().lower()

    if not email or "@" not in email or len(email) > 255:
        raise GoogleAuthenticationError(
            "Invalid Google email address."
        )

    if not isinstance(name, str) or not name.strip():
        name = email.split("@")[0]

    return {
        "google_sub": subject,
        "email": email,
        "full_name": name.strip()[:120],
        "nonce": claims.get("nonce")
    }
