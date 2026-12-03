"""Customer, provider and public review endpoints."""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload

from app.extensions import db, limiter
from app.middleware.roles import roles_required
from app.models import Booking, Provider, Review

from app.services.review_service import (
    validate_review_data,
    serialize_review,
    get_rating_summary,
)


reviews_bp = Blueprint(
    "reviews",
    __name__,
    url_prefix="/api"
)


def error_response(message, status):
    return jsonify({
        "success": False,
        "message": message
    }), status


def review_query():
    return Review.query.options(
        joinedload(Review.customer),
        joinedload(Review.provider),
        joinedload(Review.booking).joinedload(Booking.service)
    )


def paginate_reviews(query, public=False, summary=None):
    try:
        page = max(1, int(request.args.get("page", 1)))

        per_page = min(
            50,
            max(1, int(request.args.get("per_page", 10)))
        )

    except (ValueError, TypeError):
        return error_response(
            "Invalid pagination parameters.", 400
        )

    pagination = query.order_by(
        Review.created_at.desc(),
        Review.id.desc()
    ).paginate(
        page=page,
        per_page=per_page,
        error_out=False
    )

    response = {
        "success": True,
        "reviews": [
            serialize_review(review, public=public)
            for review in pagination.items
        ],
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total_reviews": pagination.total,
            "total_pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_previous": pagination.has_prev,
        }
    }

    if summary is not None:
        response["summary"] = summary

    return jsonify(response), 200


# --------------------------------------------------
# CUSTOMER: CREATE REVIEW
# --------------------------------------------------

@reviews_bp.route("/customer/reviews", methods=["POST"])
@roles_required("customer")
@limiter.limit("20 per hour")
def create_review():
    customer_id = int(get_jwt_identity())
    data = request.get_json(silent=True)

    validated, error = validate_review_data(data)

    if error:
        return error_response(error, 400)

    booking_id = data.get("booking_id")

    if type(booking_id) is not int or booking_id < 1:
        return error_response("Invalid booking ID.", 400)

    booking = Booking.query.filter_by(
        id=booking_id,
        customer_id=customer_id
    ).first()

    if booking is None:
        return error_response("Booking not found.", 404)

    if booking.status != "completed":
        return error_response(
            "Only completed appointments can be reviewed.",
            400
        )

    if Review.query.filter_by(
        booking_id=booking.id
    ).first():
        return error_response(
            "You have already reviewed this appointment.",
            409
        )

    review = Review(
        customer_id=customer_id,
        provider_id=booking.provider_id,
        booking_id=booking.id,
        rating=validated["rating"],
        comment=validated["comment"]
    )

    try:
        db.session.add(review)
        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        return error_response(
            "Unable to create review. The appointment may already have a review.",
            409
        )

    return jsonify({
        "success": True,
        "message": "Review submitted successfully.",
        "review": serialize_review(review)
    }), 201


# --------------------------------------------------
# CUSTOMER: LIST PERSONAL REVIEWS
# --------------------------------------------------

@reviews_bp.route("/customer/reviews", methods=["GET"])
@roles_required("customer")
def get_customer_reviews():
    customer_id = int(get_jwt_identity())

    return paginate_reviews(
        review_query().filter(
            Review.customer_id == customer_id
        )
    )


# --------------------------------------------------
# CUSTOMER: UPDATE REVIEW
# --------------------------------------------------

@reviews_bp.route(
    "/customer/reviews/<int:review_id>",
    methods=["PUT"]
)
@roles_required("customer")
@limiter.limit("30 per hour")
def update_review(review_id):
    customer_id = int(get_jwt_identity())

    review = review_query().filter(
        Review.id == review_id,
        Review.customer_id == customer_id
    ).first()

    if review is None:
        return error_response("Review not found.", 404)

    data = request.get_json(silent=True)

    validated, error = validate_review_data(data)

    if error:
        return error_response(error, 400)

    review.rating = validated["rating"]
    review.comment = validated["comment"]

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Review updated successfully.",
        "review": serialize_review(review)
    }), 200


# --------------------------------------------------
# CUSTOMER: DELETE REVIEW
# --------------------------------------------------

@reviews_bp.route(
    "/customer/reviews/<int:review_id>",
    methods=["DELETE"]
)
@roles_required("customer")
@limiter.limit("20 per hour")
def delete_review(review_id):
    customer_id = int(get_jwt_identity())

    review = Review.query.filter_by(
        id=review_id,
        customer_id=customer_id
    ).first()

    if review is None:
        return error_response("Review not found.", 404)

    db.session.delete(review)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Review deleted successfully."
    }), 200


# --------------------------------------------------
# PROVIDER: VIEW BUSINESS REVIEWS
# --------------------------------------------------

@reviews_bp.route("/provider/reviews", methods=["GET"])
@roles_required("provider")
def get_provider_reviews():
    user_id = int(get_jwt_identity())

    provider = Provider.query.filter_by(
        user_id=user_id
    ).first()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    query = review_query().filter(
        Review.provider_id == provider.id
    )

    return paginate_reviews(
        query,
        summary=get_rating_summary(provider.id)
    )


# --------------------------------------------------
# PUBLIC: BUSINESS REVIEWS AND RATINGS
# --------------------------------------------------

@reviews_bp.route(
    "/services/providers/<int:provider_id>/reviews",
    methods=["GET"]
)
def get_public_reviews(provider_id):
    provider = Provider.query.filter_by(
        id=provider_id,
        is_available=True
    ).first()

    if provider is None or not provider.user.is_active:
        return error_response("Business not found.", 404)

    query = review_query().filter(
        Review.provider_id == provider.id
    )

    return paginate_reviews(
        query,
        public=True,
        summary=get_rating_summary(provider.id)
    )


# --------------------------------------------------
# PUBLIC: DISCOVER CUSTOMER REVIEWS
# --------------------------------------------------

@reviews_bp.route("/services/reviews", methods=["GET"])
def get_marketplace_reviews():
    query = (
        review_query()
        .join(Review.provider)
        .filter(
            Provider.is_available.is_(True),
            Provider.user.has(is_active=True)
        )
    )

    rating = request.args.get("rating")

    if rating:
        if rating not in {"1", "2", "3", "4", "5"}:
            return error_response(
                "Rating must be between 1 and 5.", 400
            )

        query = query.filter(
            Review.rating == int(rating)
        )

    return paginate_reviews(query, public=True)
