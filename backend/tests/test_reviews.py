from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.extensions import db
from app.models import Booking, Service, Review, User


@pytest.fixture
def review_data(app, customer, provider):
    with app.app_context():
        service = Service(
            provider_id=provider["provider_id"],
            name="Review Test Service",
            price=Decimal("500.00"),
            duration_minutes=30,
            is_active=True
        )

        other_customer = User(
            full_name="Other Customer",
            email="other-review@example.test",
            role="customer",
            is_active=True
        )

        other_customer.set_password("ReviewTest123!")

        db.session.add_all([service, other_customer])
        db.session.flush()

        result = {
            "provider_id": provider["provider_id"],
            "service_id": service.id
        }

        statuses = [
            "completed",
            "pending",
            "confirmed",
            "cancelled",
            "rejected",
            "second_completed",
            "other_customer"
        ]

        for index, key in enumerate(statuses):
            start = (
                datetime.now(timezone.utc)
                - timedelta(days=index + 1)
            )

            booking = Booking(
                customer_id=(
                    other_customer.id
                    if key == "other_customer"
                    else customer["id"]
                ),
                provider_id=provider["provider_id"],
                service_id=service.id,
                start_at=start,
                end_at=start + timedelta(minutes=30),
                status=(
                    "completed"
                    if key in (
                        "second_completed",
                        "other_customer"
                    )
                    else key
                ),
                total_price=Decimal("500.00")
            )

            db.session.add(booking)
            db.session.flush()

            result[key] = booking.id

        db.session.commit()

        return result


def submit_review(client, headers, booking_id, **kwargs):
    return client.post(
        "/api/customer/reviews",
        headers=headers,
        json={
            "booking_id": booking_id,
            "rating": 5,
            "comment": "Excellent service.",
            **kwargs
        }
    )


def test_create_review(
    client, customer_headers, review_data
):
    response = submit_review(
        client,
        customer_headers,
        review_data["completed"]
    )

    assert response.status_code == 201
    assert response.get_json()["review"]["rating"] == 5


@pytest.mark.parametrize(
    "status",
    ["pending", "confirmed", "cancelled", "rejected"]
)
def test_ineligible_booking(
    client, customer_headers, review_data, status
):
    response = submit_review(
        client,
        customer_headers,
        review_data[status]
    )

    assert response.status_code == 400


def test_review_another_customers_booking(
    client, customer_headers, review_data
):
    response = submit_review(
        client,
        customer_headers,
        review_data["other_customer"]
    )

    assert response.status_code == 404


def test_duplicate_review(
    client, customer_headers, review_data
):
    booking_id = review_data["completed"]

    assert submit_review(
        client, customer_headers, booking_id
    ).status_code == 201

    assert submit_review(
        client, customer_headers, booking_id
    ).status_code == 409


@pytest.mark.parametrize(
    "rating",
    [0, 6, -1, 4.5, "5", True, None]
)
def test_invalid_rating(
    client, customer_headers, review_data, rating
):
    response = submit_review(
        client,
        customer_headers,
        review_data["completed"],
        rating=rating
    )

    assert response.status_code == 400


@pytest.mark.parametrize(
    "comment",
    ["a" * 1001, 123, ["invalid"]]
)
def test_invalid_comment(
    client, customer_headers, review_data, comment
):
    response = submit_review(
        client,
        customer_headers,
        review_data["completed"],
        comment=comment
    )

    assert response.status_code == 400


def test_rating_without_comment(
    client, customer_headers, review_data
):
    response = submit_review(
        client,
        customer_headers,
        review_data["completed"],
        comment=None
    )

    assert response.status_code == 201
    assert response.get_json()["review"]["comment"] is None


def test_review_requires_authentication(
    client, review_data
):
    assert submit_review(
        client, {}, review_data["completed"]
    ).status_code == 401


def test_provider_cannot_submit_review(
    client, provider_headers, review_data
):
    assert submit_review(
        client,
        provider_headers,
        review_data["completed"]
    ).status_code == 403


def test_update_and_delete_review(
    client, customer_headers, review_data
):
    response = submit_review(
        client,
        customer_headers,
        review_data["completed"]
    )

    assert response.status_code == 201

    review_id = response.get_json()["review"]["id"]
    url = f"/api/customer/reviews/{review_id}"

    response = client.put(
        url,
        headers=customer_headers,
        json={
            "rating": 4,
            "comment": "Updated feedback."
        }
    )

    assert response.status_code == 200
    assert response.get_json()["review"]["rating"] == 4

    response = client.delete(
        url,
        headers=customer_headers
    )

    assert response.status_code == 200

    response = client.get(
        "/api/customer/reviews",
        headers=customer_headers
    )

    assert response.get_json()["reviews"] == []


def test_other_customer_review_is_private(
    app, client, customer_headers, review_data
):
    with app.app_context():
        booking = db.session.get(
            Booking, review_data["other_customer"]
        )

        review = Review(
            booking_id=booking.id,
            customer_id=booking.customer_id,
            provider_id=booking.provider_id,
            rating=3,
            comment="Private ownership test."
        )

        db.session.add(review)
        db.session.commit()

        review_id = review.id

    url = f"/api/customer/reviews/{review_id}"

    assert client.put(
        url,
        headers=customer_headers,
        json={"rating": 5}
    ).status_code == 404

    assert client.delete(
        url,
        headers=customer_headers
    ).status_code == 404

    response = client.get(
        "/api/customer/reviews",
        headers=customer_headers
    )

    assert response.get_json()["reviews"] == []


def test_rating_summary(
    client, customer_headers,
    provider_headers, review_data
):
    for key, rating in [
        ("completed", 5),
        ("second_completed", 4)
    ]:
        assert submit_review(
            client,
            customer_headers,
            review_data[key],
            rating=rating
        ).status_code == 201

    provider_id = review_data["provider_id"]

    public = client.get(
        f"/api/services/providers/{provider_id}/reviews"
    )

    assert public.status_code == 200

    data = public.get_json()
    summary = data["summary"]

    assert summary["average_rating"] == 4.5
    assert summary["review_count"] == 2
    assert summary["rating_distribution"]["5"] == 1
    assert summary["rating_distribution"]["4"] == 1
    assert summary["rating_distribution"]["1"] == 0

    for review in data["reviews"]:
        assert "customer_id" not in review
        assert "booking_id" not in review
        assert "email" not in review
        assert "phone" not in review

    private = client.get(
        "/api/provider/reviews",
        headers=provider_headers
    )

    assert private.status_code == 200
    assert private.get_json()["summary"] == summary


def test_empty_rating_summary(client, review_data):
    provider_id = review_data["provider_id"]

    response = client.get(
        f"/api/services/providers/{provider_id}/reviews"
    )

    assert response.status_code == 200

    summary = response.get_json()["summary"]

    assert summary["average_rating"] is None
    assert summary["review_count"] == 0


def test_marketplace_rating_integration(
    client, customer_headers, review_data
):
    assert submit_review(
        client,
        customer_headers,
        review_data["completed"]
    ).status_code == 201

    provider_id = review_data["provider_id"]
    service_id = review_data["service_id"]

    response = client.get("/api/services/")

    assert response.status_code == 200

    service = next(
        item for item in response.get_json()["services"]
        if item["id"] == service_id
    )

    assert service["provider"]["average_rating"] == 5
    assert service["provider"]["review_count"] == 1

    response = client.get(f"/api/services/{service_id}")

    assert response.status_code == 200
    assert response.get_json()["service"][
        "provider"
    ]["average_rating"] == 5

    response = client.get(
        f"/api/services/providers/{provider_id}"
    )

    assert response.status_code == 200
    assert response.get_json()["provider"]["review_count"] == 1

    response = client.get("/api/services/providers")

    assert response.status_code == 200

    business = next(
        item for item in response.get_json()["businesses"]
        if item["id"] == provider_id
    )

    assert business["average_rating"] == 5
    assert business["review_count"] == 1


def test_booking_review_eligibility(
    client, customer_headers, review_data
):
    def get_booking():
        response = client.get(
            "/api/customer/bookings",
            headers=customer_headers
        )

        assert response.status_code == 200

        return next(
            booking
            for booking in response.get_json()["bookings"]
            if booking["id"] == review_data["completed"]
        )

    booking = get_booking()

    assert booking["can_review"] is True
    assert booking["review"] is None

    assert submit_review(
        client,
        customer_headers,
        booking["id"]
    ).status_code == 201

    booking = get_booking()

    assert booking["can_review"] is False
    assert booking["review"]["rating"] == 5


def test_provider_review_isolation(
    app, client, provider_headers,
    customer_headers, analytics_data
):
    from app.models import Provider

    with app.app_context():
        other_provider = db.session.get(
            Provider,
            analytics_data["other_provider_id"]
        )

        booking = Booking.query.filter_by(
            provider_id=other_provider.id,
            status="completed"
        ).first()

        review = Review(
            customer_id=booking.customer_id,
            provider_id=booking.provider_id,
            booking_id=booking.id,
            rating=5
        )

        db.session.add(review)
        db.session.commit()

    response = client.get(
        "/api/provider/reviews",
        headers=provider_headers
    )

    assert response.status_code == 200
    assert response.get_json()["reviews"] == []
    assert response.get_json()["summary"]["review_count"] == 0
