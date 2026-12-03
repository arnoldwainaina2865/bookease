from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from threading import Barrier
from uuid import uuid4

from app.extensions import db
from app.models import User, Provider, Service, Booking


CLOSE_URL = "/api/provider/account/close"


def closure_payload(provider):
    return {
        "confirmation": "DELETE",
        "method": "password",
        "password": provider["password"]
    }


def test_closure_removes_uploaded_images(
    app, client, provider, provider_headers
):
    with app.app_context():

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        avatar_dir = app.config["AVATAR_UPLOAD_FOLDER"]
        branding_dir = app.config["BRANDING_UPLOAD_FOLDER"]

        avatar_dir.mkdir(parents=True, exist_ok=True)
        branding_dir.mkdir(parents=True, exist_ok=True)

        avatar = f"{uuid4().hex}.webp"
        logo = f"{uuid4().hex}.webp"
        cover = f"{uuid4().hex}.webp"
        photo = f"{uuid4().hex}.webp"

        record.user.avatar_filename = avatar
        record.logo_filename = logo
        record.cover_filename = cover

        service = Service(
            provider_id=record.id,
            name="Closure Image Test",
            price=Decimal("500.00"),
            duration_minutes=30,
            is_active=True,
            image_filename=photo
        )

        db.session.add(service)
        db.session.commit()

        service_id = service.id

        paths = [
            avatar_dir / avatar,
            branding_dir / logo,
            branding_dir / cover,
            branding_dir / photo
        ]

        for path in paths:
            path.write_bytes(b"test image")

    response = client.post(
        CLOSE_URL,
        headers=provider_headers,
        json=closure_payload(provider)
    )

    assert response.status_code == 200, response.json

    with app.app_context():

        user = db.session.get(User, provider["id"])
        record = db.session.get(
            Provider, provider["provider_id"]
        )
        service = db.session.get(Service, service_id)

        assert user.is_active is False
        assert user.avatar_filename is None
        assert record.logo_filename is None
        assert record.cover_filename is None
        assert service.image_filename is None
        assert service.is_active is False

    for path in paths:
        assert not path.exists(), str(path)


def test_failed_closure_preserves_uploaded_image(
    app, client, provider, provider_headers
):
    with app.app_context():

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        directory = app.config["BRANDING_UPLOAD_FOLDER"]
        directory.mkdir(parents=True, exist_ok=True)

        filename = f"{uuid4().hex}.webp"
        path = directory / filename
        path.write_bytes(b"test image")

        record.logo_filename = filename
        db.session.commit()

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
    assert path.exists()

    with app.app_context():
        record = db.session.get(
            Provider, provider["provider_id"]
        )

        assert record.user.is_active is True
        assert record.logo_filename == filename


def test_booking_and_closure_cannot_both_succeed(
    app, provider, provider_headers, customer_headers
):
    with app.app_context():

        service = Service(
            provider_id=provider["provider_id"],
            name="Concurrent Booking Test",
            price=Decimal("500.00"),
            duration_minutes=30,
            is_active=True
        )

        db.session.add(service)
        db.session.commit()

        service_id = service.id

    barrier = Barrier(2)

    start = (
        datetime.now(timezone.utc) + timedelta(days=2)
    ).replace(hour=9, minute=0, second=0, microsecond=0)

    def create_booking():
        with app.test_client() as client:
            barrier.wait(timeout=10)

            response = client.post(
                "/api/customer/bookings",
                headers=customer_headers,
                json={
                    "service_id": service_id,
                    "start_at": start.isoformat()
                }
            )

            return response.status_code

    def close_account():
        with app.test_client() as client:
            barrier.wait(timeout=10)

            response = client.post(
                CLOSE_URL,
                headers=provider_headers,
                json=closure_payload(provider)
            )

            return response.status_code

    with ThreadPoolExecutor(max_workers=2) as executor:

        booking_future = executor.submit(create_booking)
        closure_future = executor.submit(close_account)

        booking_status = booking_future.result(timeout=30)
        closure_status = closure_future.result(timeout=30)

    assert (booking_status, closure_status) in {
        (201, 409),
        (400, 200),
        (404, 200)
    }, (booking_status, closure_status)

    with app.app_context():

        record = db.session.get(
            Provider, provider["provider_id"]
        )

        outstanding = Booking.query.filter(
            Booking.provider_id == record.id,
            Booking.status.in_(["pending", "confirmed"])
        ).count()

        if closure_status == 200:
            assert record.user.is_active is False
            assert outstanding == 0

        else:
            assert record.user.is_active is True
            assert outstanding == 1
