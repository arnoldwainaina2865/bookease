"""Review validation, serialization and rating statistics."""

from datetime import timezone

from sqlalchemy import func

from app.extensions import db
from app.models import Review


def validate_review_data(data):
    """Validate rating and optional written feedback."""

    if not isinstance(data, dict):
        return None, "A valid JSON request body is required."

    rating = data.get("rating")
    comment = data.get("comment")

    if type(rating) is not int or not 1 <= rating <= 5:
        return None, "Rating must be an integer between 1 and 5."

    if comment is not None:
        if not isinstance(comment, str):
            return None, "Review comment must be text."

        comment = comment.strip()

        if len(comment) > 1000:
            return None, "Review comment cannot exceed 1000 characters."

        comment = comment or None

    return {
        "rating": rating,
        "comment": comment
    }, None


def serialize_datetime(value):
    if value is None:
        return None

    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc).isoformat()


def public_customer_name(full_name):
    """Avoid exposing the customer's complete name publicly."""

    parts = full_name.strip().split()

    if not parts:
        return "BookEase customer"

    if len(parts) == 1:
        return parts[0]

    return f"{parts[0]} {parts[-1][0]}."


def serialize_review(review, public=False):
    """Convert a review into a JSON-friendly response."""

    data = {
        "id": review.id,
        "rating": review.rating,
        "comment": review.comment,
        "customer_name": public_customer_name(
            review.customer.full_name
        ),
        "service_name": review.booking.service.name,
        "created_at": serialize_datetime(review.created_at),
        "updated_at": serialize_datetime(review.updated_at),
    }

    data.update({
        "provider_id": review.provider_id,
        "business_name": review.provider.business_name,
    })

    if not public:
        data["booking_id"] = review.booking_id

    return data


def get_rating_summary(provider_id):
    """Calculate rating statistics from actual reviews."""

    rows = (
        db.session.query(
            Review.rating,
            func.count(Review.id)
        )
        .filter(Review.provider_id == provider_id)
        .group_by(Review.rating)
        .all()
    )

    distribution = {
        str(rating): 0
        for rating in range(1, 6)
    }

    for rating, count in rows:
        distribution[str(rating)] = count

    total = sum(distribution.values())

    weighted_total = sum(
        int(rating) * count
        for rating, count in distribution.items()
    )

    return {
        "average_rating": (
            round(weighted_total / total, 2)
            if total else None
        ),
        "review_count": total,
        "rating_distribution": distribution,
    }


def get_provider_rating_summaries(provider_ids):
    """Retrieve business ratings in a single aggregated query."""

    provider_ids = set(provider_ids)

    if not provider_ids:
        return {}

    summaries = {
        provider_id: {
            "average_rating": None,
            "review_count": 0
        }
        for provider_id in provider_ids
    }

    rows = (
        db.session.query(
            Review.provider_id,
            func.avg(Review.rating),
            func.count(Review.id)
        )
        .filter(Review.provider_id.in_(provider_ids))
        .group_by(Review.provider_id)
        .all()
    )

    for provider_id, average, count in rows:
        summaries[provider_id] = {
            "average_rating": round(float(average), 2),
            "review_count": count
        }

    return summaries
