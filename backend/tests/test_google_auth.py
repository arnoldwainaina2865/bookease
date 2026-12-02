"""Google authentication and account security tests."""

import pytest

from app.extensions import db
from app.models import User, Provider, PasswordResetToken


@pytest.fixture(autouse=True)
def configure_google(app):
    app.config["GOOGLE_CLIENT_ID"] = (
        "bookease-test.apps.googleusercontent.com"
    )


def mock_google_identity(
    monkeypatch,
    nonce,
    email="google-user@example.test",
    subject="google-test-subject"
):
    monkeypatch.setattr(
        "app.services.google_auth_service.verify_google_credential",
        lambda credential: {
            "google_sub": subject,
            "email": email,
            "full_name": "Google Test User",
            "nonce": nonce,
        }
    )


def get_challenge(client, role="customer"):
    response = client.post(
        "/api/auth/google/challenge",
        json={"role": role}
    )

    assert response.status_code == 200

    return response.get_json()["nonce"]


def authenticate(client, role="customer", **extra):
    return client.post(
        "/api/auth/google",
        json={
            "credential": "mock-google-credential",
            "role": role,
            **extra,
        }
    )


def test_google_customer_registration(
    app, client, monkeypatch
):
    nonce = get_challenge(client)

    mock_google_identity(monkeypatch, nonce)

    response = authenticate(client)

    assert response.status_code == 200

    data = response.get_json()

    assert data["access_token"]
    assert data["user"]["role"] == "customer"
    assert data["user"]["google_connected"] is True
    assert data["user"]["has_password"] is False

    with app.app_context():
        user = User.query.filter_by(
            google_sub="google-test-subject"
        ).one()

        assert user.has_password is False
        assert user.google_sub == "google-test-subject"


def test_google_replay_rejected(client, monkeypatch):
    nonce = get_challenge(client)

    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 200
    assert authenticate(client).status_code == 401


def test_google_wrong_challenge_role(
    client, monkeypatch
):
    nonce = get_challenge(client, "customer")

    mock_google_identity(monkeypatch, nonce)

    assert authenticate(
        client, "provider"
    ).status_code == 401


def test_google_existing_email_requires_linking(
    app, client, customer, monkeypatch
):
    nonce = get_challenge(client)

    mock_google_identity(
        monkeypatch,
        nonce,
        email=customer["email"]
    )

    response = authenticate(client)

    assert response.status_code == 409
    assert response.get_json()["code"] == (
        "ACCOUNT_LINK_REQUIRED"
    )

    with app.app_context():
        user = db.session.get(User, customer["id"])
        assert user.google_sub is None


def test_google_provider_requires_business(
    client, monkeypatch
):
    nonce = get_challenge(client, "provider")

    mock_google_identity(monkeypatch, nonce)

    response = authenticate(client, "provider")

    assert response.status_code == 400
    assert response.get_json()["code"] == (
        "PROVIDER_ONBOARDING_REQUIRED"
    )


def test_google_provider_registration(
    app, client, monkeypatch
):
    nonce = get_challenge(client, "provider")

    mock_google_identity(monkeypatch, nonce)

    response = authenticate(
        client,
        "provider",
        business={
            "business_name": "Google Wellness Studio",
            "category": "Wellness",
            "location": "Nairobi",
            "description": "Test business",
        }
    )

    assert response.status_code == 200

    with app.app_context():
        user = User.query.filter_by(
            google_sub="google-test-subject"
        ).one()

        provider = Provider.query.filter_by(
            user_id=user.id
        ).one()

        assert user.role == "provider"
        assert user.has_password is False
        assert provider.business_name == (
            "Google Wellness Studio"
        )
        assert provider.is_verified is False


def test_google_existing_user_signs_in_again(
    app, client, monkeypatch
):
    nonce = get_challenge(client)
    mock_google_identity(monkeypatch, nonce)

    first = authenticate(client)

    assert first.status_code == 200

    nonce = get_challenge(client)
    mock_google_identity(monkeypatch, nonce)

    second = authenticate(client)

    assert second.status_code == 200

    assert first.get_json()["user"]["id"] == (
        second.get_json()["user"]["id"]
    )

    with app.app_context():
        assert User.query.filter_by(
            google_sub="google-test-subject"
        ).count() == 1


def test_google_link_requires_authentication(client):
    response = client.post(
        "/api/auth/google/link/challenge"
    )

    assert response.status_code == 401


def test_google_link_existing_account(
    app, client, customer,
    customer_headers, monkeypatch
):
    response = client.post(
        "/api/auth/google/link/challenge",
        headers=customer_headers
    )

    assert response.status_code == 200

    nonce = response.get_json()["nonce"]

    mock_google_identity(
        monkeypatch,
        nonce,
        email=customer["email"]
    )

    response = client.post(
        "/api/auth/google/link",
        headers=customer_headers,
        json={
            "credential": "mock-google-credential",
            "current_password": customer["password"],
        }
    )

    assert response.status_code == 200

    with app.app_context():
        user = db.session.get(User, customer["id"])

        assert user.google_sub == "google-test-subject"
        assert user.has_password is True
        assert user.check_password(customer["password"])


def test_google_link_wrong_password(
    client, customer,
    customer_headers, monkeypatch
):
    response = client.post(
        "/api/auth/google/link/challenge",
        headers=customer_headers
    )

    assert response.status_code == 200

    mock_google_identity(
        monkeypatch,
        response.get_json()["nonce"],
        email=customer["email"]
    )

    response = client.post(
        "/api/auth/google/link",
        headers=customer_headers,
        json={
            "credential": "mock-google-credential",
            "current_password": "IncorrectPassword123!",
        }
    )

    assert response.status_code == 401


def test_google_only_password_recovery_blocked(
    app, client, monkeypatch
):
    nonce = get_challenge(client)

    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 200

    def unexpected_email(*args, **kwargs):
        pytest.fail(
            "Google-only account received a password reset email."
        )

    monkeypatch.setattr(
        "app.routes.auth.send_password_reset_email",
        unexpected_email
    )

    response = client.post(
        "/api/auth/forgot-password",
        json={"email": "google-user@example.test"}
    )

    assert response.status_code == 200

    with app.app_context():
        user = User.query.filter_by(
            google_sub="google-test-subject"
        ).one()

        assert PasswordResetToken.query.filter_by(
            user_id=user.id
        ).count() == 0


@pytest.mark.parametrize("role", [
    "admin",
    "invalid",
    None,
])
def test_google_invalid_role(client, role):
    response = client.post(
        "/api/auth/google/challenge",
        json={"role": role}
    )

    assert response.status_code == 400


def test_expired_google_challenge(
    app, client, monkeypatch
):
    from datetime import datetime, timedelta, timezone
    from app.models import GoogleAuthChallenge

    nonce = get_challenge(client)

    with app.app_context():
        challenge = GoogleAuthChallenge.query.one()

        challenge.expires_at = (
            datetime.now(timezone.utc)
            - timedelta(minutes=1)
        )

        db.session.commit()

    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 401


def test_google_inactive_account(
    app, client, monkeypatch
):
    nonce = get_challenge(client)
    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 200

    with app.app_context():
        user = User.query.filter_by(
            google_sub="google-test-subject"
        ).one()

        user.is_active = False
        db.session.commit()

    nonce = get_challenge(client)
    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 403


def test_google_account_cannot_switch_roles(
    client, monkeypatch
):
    nonce = get_challenge(client)
    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 200

    nonce = get_challenge(client, "provider")
    mock_google_identity(monkeypatch, nonce)

    assert authenticate(
        client, "provider"
    ).status_code == 403


def test_google_link_mismatched_email(
    app, client, customer,
    customer_headers, monkeypatch
):
    response = client.post(
        "/api/auth/google/link/challenge",
        headers=customer_headers
    )

    assert response.status_code == 200

    mock_google_identity(
        monkeypatch,
        response.get_json()["nonce"],
        email="different@example.test"
    )

    response = client.post(
        "/api/auth/google/link",
        headers=customer_headers,
        json={
            "credential": "mock-google-credential",
            "current_password": customer["password"],
        }
    )

    assert response.status_code == 400

    with app.app_context():
        user = db.session.get(User, customer["id"])
        assert user.google_sub is None


def test_authentication_challenge_cannot_link_account(
    client, customer,
    customer_headers, monkeypatch
):
    nonce = get_challenge(client)

    mock_google_identity(
        monkeypatch,
        nonce,
        email=customer["email"]
    )

    response = client.post(
        "/api/auth/google/link",
        headers=customer_headers,
        json={
            "credential": "mock-google-credential",
            "current_password": customer["password"],
        }
    )

    assert response.status_code == 401


def test_google_only_cannot_use_password_login(
    app, client, monkeypatch
):
    nonce = get_challenge(client)
    mock_google_identity(monkeypatch, nonce)

    assert authenticate(client).status_code == 200

    with app.app_context():
        user = User.query.filter_by(
            google_sub="google-test-subject"
        ).one()

        # Even a matching password hash must not enable
        # password authentication for Google-only users.
        user.set_password("KnownTestPassword123!")
        user.has_password = False

        db.session.commit()

    response = client.post(
        "/api/auth/login",
        json={
            "email": "google-user@example.test",
            "password": "KnownTestPassword123!",
        }
    )

    assert response.status_code == 401


def test_google_missing_nonce(
    client, monkeypatch
):
    mock_google_identity(monkeypatch, None)

    assert authenticate(client).status_code == 401
