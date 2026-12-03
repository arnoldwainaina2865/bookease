from app.extensions import db
from app.models import Provider


VISIBILITY_URL = "/api/provider/account/visibility"


def test_provider_can_view_visibility(
    client, provider_headers
):
    response = client.get(
        VISIBILITY_URL,
        headers=provider_headers
    )

    assert response.status_code == 200
    assert response.json["account"]["is_available"] is True


def test_visibility_requires_authentication(client):
    response = client.get(VISIBILITY_URL)

    assert response.status_code == 401


def test_customer_cannot_change_visibility(
    client, customer_headers
):
    response = client.patch(
        VISIBILITY_URL,
        headers=customer_headers,
        json={"is_available": False}
    )

    assert response.status_code == 403


def test_provider_can_unpublish_and_republish(
    app, client, provider, provider_headers
):
    for visibility in (False, True):
        response = client.patch(
            VISIBILITY_URL,
            headers=provider_headers,
            json={"is_available": visibility}
        )

        assert response.status_code == 200

        assert (
            response.json["account"]["is_available"]
            is visibility
        )

        with app.app_context():
            record = db.session.get(
                Provider,
                provider["provider_id"]
            )

            assert record.is_available is visibility


def test_invalid_visibility_values(
    client, provider_headers
):
    for value in ("false", "true", 0, 1, None, []):
        response = client.patch(
            VISIBILITY_URL,
            headers=provider_headers,
            json={"is_available": value}
        )

        assert response.status_code == 400


def test_unpublished_business_not_public(
    client, provider, provider_headers
):
    response = client.patch(
        VISIBILITY_URL,
        headers=provider_headers,
        json={"is_available": False}
    )

    assert response.status_code == 200

    provider_id = provider["provider_id"]

    response = client.get(
        f"/api/services/providers/{provider_id}"
    )

    assert response.status_code == 404


def test_unpublished_provider_retains_account_access(
    client, provider_headers
):
    response = client.patch(
        VISIBILITY_URL,
        headers=provider_headers,
        json={"is_available": False}
    )

    assert response.status_code == 200

    response = client.get(
        "/api/provider/profile",
        headers=provider_headers
    )

    assert response.status_code == 200


def test_inactive_owner_business_not_public(
    app, client, provider
):
    with app.app_context():
        record = db.session.get(
            Provider,
            provider["provider_id"]
        )

        record.is_available = True
        record.user.is_active = False

        db.session.commit()

    response = client.get(
        f"/api/services/providers/{provider['provider_id']}"
    )

    assert response.status_code == 404


CLOSE_URL = "/api/provider/account/close"


def test_closure_requires_authentication(client):
    response = client.post(
        CLOSE_URL,
        json={"confirmation": "DELETE"}
    )

    assert response.status_code == 401


def test_customer_cannot_close_provider_account(
    client, customer_headers
):
    response = client.post(
        CLOSE_URL,
        headers=customer_headers,
        json={"confirmation": "DELETE"}
    )

    assert response.status_code == 403


def test_closure_requires_confirmation(
    client, provider_headers
):
    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={"confirmation": "CLOSE"}
    )

    assert response.status_code == 400


def test_closure_rejects_wrong_password(
    client, provider_headers
):
    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "password",
            "password": "IncorrectPassword123!"
        }
    )

    assert response.status_code == 401


def test_provider_can_permanently_close_account(
    app, client, provider, provider_headers
):
    from app.models import User

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "password",
            "password": provider["password"]
        }
    )

    assert response.status_code == 200, response.json

    with app.app_context():
        record = db.session.get(
            Provider,
            provider["provider_id"]
        )

        user = db.session.get(User, record.user_id)

        assert record.is_available is False
        assert record.is_verified is False
        assert user.is_active is False
        assert user.has_password is False
        assert user.google_sub is None
        assert user.phone is None
        assert user.email != provider["email"]
        assert user.full_name == "Deleted provider"

    # Previous JWT must no longer work.
    response = client.get(
        VISIBILITY_URL,
        headers=provider_headers
    )

    assert response.status_code == 401

    # Closed business must no longer be public.
    response = client.get(
        f"/api/services/providers/{provider['provider_id']}"
    )

    assert response.status_code == 404


def test_closed_account_cannot_login(
    client, provider, provider_headers
):
    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "password",
            "password": provider["password"]
        }
    )

    assert response.status_code == 200

    response = client.post(
        "/api/auth/login",
        json={
            "email": provider["email"],
            "password": provider["password"]
        }
    )

    assert response.status_code in (401, 403)


import pytest


def create_closure_test_booking(
    app, provider, customer, status
):
    from datetime import datetime, timedelta, timezone
    from app.models import Service, Booking

    with app.app_context():

        service = Service(
            provider_id=provider["provider_id"],
            name="Account closure test service",
            description="Test service",
            price=500,
            duration_minutes=30,
            is_active=True
        )

        db.session.add(service)
        db.session.flush()

        start = datetime.now(timezone.utc) - timedelta(days=1)

        booking = Booking(
            customer_id=customer["id"],
            provider_id=provider["provider_id"],
            service_id=service.id,
            start_at=start,
            end_at=start + timedelta(minutes=30),
            status=status,
            total_price=500
        )

        db.session.add(booking)
        db.session.commit()

        return booking.id, service.id


@pytest.mark.parametrize(
    "status", ["pending", "confirmed"]
)
def test_outstanding_bookings_block_closure(
    app, client, provider, customer,
    provider_headers, status
):
    from app.models import Booking

    booking_id, _ = create_closure_test_booking(
        app, provider, customer, status
    )

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "password",
            "password": provider["password"]
        }
    )

    assert response.status_code == 409

    with app.app_context():

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        assert record.user.is_active is True
        assert record.is_available is True

        booking = db.session.get(Booking, booking_id)

        assert booking.status == status


@pytest.mark.parametrize(
    "status", ["completed", "cancelled", "rejected"]
)
def test_historical_bookings_survive_closure(
    app, client, provider, customer,
    provider_headers, status
):
    from app.models import Booking, Service

    booking_id, service_id = create_closure_test_booking(
        app, provider, customer, status
    )

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "password",
            "password": provider["password"]
        }
    )

    assert response.status_code == 200, response.json

    with app.app_context():

        booking = db.session.get(Booking, booking_id)
        service = db.session.get(Service, service_id)

        assert booking is not None
        assert booking.status == status
        assert booking.total_price == 500

        assert service is not None
        assert service.is_active is False

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        assert record.user.is_active is False
        assert record.is_available is False


def test_completed_booking_review_survives_closure(
    app, client, provider, customer,
    provider_headers
):
    from app.models import Review

    booking_id, _ = create_closure_test_booking(
        app, provider, customer, "completed"
    )

    with app.app_context():

        review = Review(
            booking_id=booking_id,
            customer_id=customer["id"],
            provider_id=provider["provider_id"],
            rating=5,
            comment="Excellent service."
        )

        db.session.add(review)
        db.session.commit()

        review_id = review.id

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "password",
            "password": provider["password"]
        }
    )

    assert response.status_code == 200

    with app.app_context():

        review = db.session.get(Review, review_id)

        assert review is not None
        assert review.rating == 5
        assert review.comment == "Excellent service."


CHALLENGE_URL = (
    "/api/provider/account/closure/challenge"
)


def configure_google_provider(app, provider):
    with app.app_context():

        app.config["GOOGLE_CLIENT_ID"] = (
            "test-client.apps.googleusercontent.com"
        )

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        record.user.google_sub = "google-closure-test"
        record.user.has_password = False

        db.session.commit()


def test_google_closure_requires_connected_identity(
    client, provider_headers
):
    response = client.post(
        CHALLENGE_URL,
        headers=provider_headers
    )

    assert response.status_code == 400


def test_google_provider_can_close_account(
    app, client, provider, provider_headers,
    monkeypatch
):
    configure_google_provider(app, provider)

    response = client.post(
        CHALLENGE_URL,
        headers=provider_headers
    )

    assert response.status_code == 200, response.json

    nonce = response.json["nonce"]

    monkeypatch.setattr(
        "app.services.google_auth_service.verify_google_credential",
        lambda credential: {
            "google_sub": "google-closure-test",
            "email": provider["email"],
            "nonce": nonce
        }
    )

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "google",
            "credential": "mock-google-credential"
        }
    )

    assert response.status_code == 200, response.json

    with app.app_context():

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        assert record.user.google_sub is None
        assert record.user.is_active is False


def test_google_closure_rejects_different_identity(
    app, client, provider, provider_headers,
    monkeypatch
):
    configure_google_provider(app, provider)

    response = client.post(
        CHALLENGE_URL,
        headers=provider_headers
    )

    assert response.status_code == 200

    nonce = response.json["nonce"]

    monkeypatch.setattr(
        "app.services.google_auth_service.verify_google_credential",
        lambda credential: {
            "google_sub": "different-google-account",
            "email": provider["email"],
            "nonce": nonce
        }
    )

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "google",
            "credential": "mock-google-credential"
        }
    )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "challenge_state",
    ["expired", "used", "wrong_purpose"]
)
def test_google_closure_rejects_invalid_challenges(
    app, client, provider, provider_headers,
    monkeypatch, challenge_state
):
    import hashlib

    from datetime import datetime, timedelta, timezone
    from app.models import GoogleAuthChallenge

    configure_google_provider(app, provider)

    response = client.post(
        CHALLENGE_URL,
        headers=provider_headers
    )

    assert response.status_code == 200

    nonce = response.json["nonce"]

    nonce_hash = hashlib.sha256(
        nonce.encode()
    ).hexdigest()

    with app.app_context():

        challenge = GoogleAuthChallenge.query.filter_by(
            nonce_hash=nonce_hash
        ).one()

        now = datetime.now(timezone.utc)

        if challenge_state == "expired":
            challenge.expires_at = now - timedelta(minutes=1)

        elif challenge_state == "used":
            challenge.used_at = now

        else:
            challenge.purpose = "link"

        db.session.commit()

    monkeypatch.setattr(
        "app.services.google_auth_service.verify_google_credential",
        lambda credential: {
            "google_sub": "google-closure-test",
            "email": provider["email"],
            "nonce": nonce
        }
    )

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json={
            "confirmation": "DELETE",
            "method": "google",
            "credential": "mock-google-credential"
        }
    )

    assert response.status_code == 401

    with app.app_context():

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        assert record.user.is_active is True
