"""Provider business visibility and account management."""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity

from app.extensions import db, limiter
from app.middleware.roles import roles_required
from app.models import Provider, Booking


account_management_bp = Blueprint(
    "account_management",
    __name__,
    url_prefix="/api/provider/account"
)


def get_current_provider():
    return Provider.query.filter_by(
        user_id=int(get_jwt_identity())
    ).first()


def error_response(message, status):
    return jsonify({
        "success": False,
        "message": message
    }), status


def serialize_account_status(provider):
    outstanding_bookings = Booking.query.filter(
        Booking.provider_id == provider.id,
        Booking.status.in_(["pending", "confirmed"])
    ).count()

    return {
        "provider_id": provider.id,
        "has_password": provider.user.has_password,
        "google_connected": bool(provider.user.google_sub),
        "business_name": provider.business_name,
        "is_available": provider.is_available,
        "outstanding_bookings": outstanding_bookings,
        "can_close_account": outstanding_bookings == 0
    }


@account_management_bp.route(
    "/visibility",
    methods=["GET"]
)
@roles_required("provider")
def get_business_visibility():

    provider = get_current_provider()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    return jsonify({
        "success": True,
        "account": serialize_account_status(provider)
    }), 200


@account_management_bp.route(
    "/visibility",
    methods=["PATCH"]
)
@roles_required("provider")
@limiter.limit("20 per hour")
def update_business_visibility():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error_response(
            "A valid JSON request body is required.", 400
        )

    is_available = data.get("is_available")

    if type(is_available) is not bool:
        return error_response(
            "is_available must be a boolean.", 400
        )

    provider = get_current_provider()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    try:
        from flask_jwt_extended import get_jwt
        from app.services.provider_lock_service import lock_provider

        provider = lock_provider(provider.id)

        if provider is None:
            db.session.rollback()
            return error_response(
                "Provider profile not found.", 404
            )

        db.session.refresh(provider.user)

        if (
            not provider.user.is_active
            or provider.user.token_version
            != get_jwt().get("token_version")
        ):
            db.session.rollback()

            return error_response(
                "Your account session is no longer valid.",
                401
            )

        provider.is_available = is_available
        db.session.commit()

    except Exception:
        db.session.rollback()
        raise

    return jsonify({
        "success": True,
        "message": (
            "Your business is now published."
            if is_available
            else "Your business has been unpublished."
        ),
        "account": serialize_account_status(provider)
    }), 200


@account_management_bp.route(
    "/closure/challenge",
    methods=["POST"]
)
@roles_required("provider")
@limiter.limit("10 per 15 minutes")
def request_account_closure_challenge():

    from flask import current_app
    from app.services.google_challenge_service import (
        create_google_challenge
    )

    provider = get_current_provider()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    if not provider.user.google_sub:
        return error_response(
            "This account does not have a connected Google identity.",
            400
        )

    if not current_app.config.get("GOOGLE_CLIENT_ID"):
        return error_response(
            "Google authentication is unavailable.",
            503
        )

    nonce = create_google_challenge(
        role="provider",
        purpose="close_account",
        user_id=provider.user_id
    )

    response = jsonify({
        "success": True,
        "nonce": nonce,
        "expires_in": 300
    })

    response.headers["Cache-Control"] = "no-store"

    return response, 200


def verify_closure_identity(user, data):
    """Verify ownership before permitting account closure."""

    from app.services.google_auth_service import (
        verify_google_credential,
        GoogleAuthenticationError,
        GoogleAuthenticationUnavailable
    )

    from app.services.google_challenge_service import (
        consume_google_challenge
    )

    method = data.get("method")

    if method == "password":

        password = data.get("password")

        if (
            not user.has_password
            or not isinstance(password, str)
            or not password
            or len(password.encode("utf-8")) > 72
        ):
            return False, "Invalid password.", 400

        if not user.check_password(password):
            return False, "Incorrect current password.", 401

        return True, None, None

    if method == "google":

        if not user.google_sub:
            return False, "Google account is not connected.", 400

        try:
            identity = verify_google_credential(
                data.get("credential")
            )

        except GoogleAuthenticationError as exc:
            return False, str(exc), 401

        except GoogleAuthenticationUnavailable as exc:
            return False, str(exc), 503

        if (
            identity["google_sub"] != user.google_sub
            or identity["email"] != user.email
        ):
            return False, "Google account does not match.", 403

        consumed = consume_google_challenge(
            nonce=identity.get("nonce"),
            role="provider",
            purpose="close_account",
            user_id=user.id
        )

        if not consumed:
            return (
                False,
                "Verification expired or already used. Please try again.",
                401
            )

        return True, None, None

    return False, "Invalid verification method.", 400


@account_management_bp.route(
    "/close",
    methods=["POST"]
)
@roles_required("provider")
@limiter.limit("5 per 15 minutes")
def close_provider_account():

    import secrets

    from datetime import datetime, timezone
    from flask import current_app
    from flask_jwt_extended import get_jwt
    from sqlalchemy import delete

    from app.models import (
        User,
        PasswordResetToken,
        RevokedToken,
        GoogleAuthChallenge
    )

    from app.services.provider_lock_service import (
        lock_provider
    )

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error_response(
            "A valid JSON request body is required.", 400
        )

    if data.get("confirmation") != "DELETE":
        return error_response(
            "Type DELETE to confirm account closure.", 400
        )

    provider = get_current_provider()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    provider_id = provider.id
    user_id = provider.user_id
    expected_version = get_jwt().get("token_version")

    if serialize_account_status(provider)["outstanding_bookings"]:
        return error_response(
            "Resolve all pending and confirmed appointments "
            "before closing your account.",
            409
        )

    user = provider.user

    verified, message, status = verify_closure_identity(
        user, data
    )

    if not verified:
        return error_response(message, status)

    # Google verification may have committed its challenge.
    # Start a fresh transaction for account closure.
    db.session.rollback()

    try:
        provider = lock_provider(provider_id)

        if provider is None or provider.user_id != user_id:
            db.session.rollback()

            return error_response(
                "Provider profile not found.", 404
            )

        # Lock the user record and reload current account state.
        user = db.session.execute(
            db.select(User)
            .where(User.id == user_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).scalar_one_or_none()

        if (
            user is None
            or not user.is_active
            or user.role != "provider"
            or user.token_version != expected_version
        ):
            db.session.rollback()

            return error_response(
                "Your account session has changed. "
                "Please sign in again.",
                409
            )

        # Check outstanding bookings again under the lock.
        outstanding = Booking.query.filter(
            Booking.provider_id == provider.id,
            Booking.status.in_(["pending", "confirmed"])
        ).count()

        if outstanding:
            db.session.rollback()

            return error_response(
                "Resolve all pending and confirmed appointments "
                "before closing your account.",
                409
            )

        # Capture uploaded filenames before clearing references.
        avatar_filename = user.avatar_filename

        branding_filenames = {
            provider.logo_filename,
            provider.cover_filename,
        }

        branding_filenames.update(
            service.image_filename
            for service in provider.services
        )

        branding_filenames.discard(None)

        now = datetime.now(timezone.utc)

        # Remove the business from public discovery.
        provider.is_available = False
        provider.is_verified = False

        # Remove business contact and location information.
        provider.business_phone = None
        provider.description = None
        provider.location = "Unavailable"
        provider.latitude = None
        provider.longitude = None
        provider.logo_filename = None
        provider.cover_filename = None
        provider.updated_at = now

        # Retain service records for historical appointments.
        for service in provider.services:
            service.is_active = False
            service.image_filename = None

        # Permanently disable account access.
        user.is_active = False
        user.token_version += 1

        # Remove personal account identifiers.
        user.full_name = "Deleted provider"
        user.email = (
            f"closed-{user.id}-{secrets.token_hex(16)}"
            "@account.invalid"
        )

        user.phone = None
        user.google_sub = None
        user.avatar_filename = None

        # Replace existing password with an unknown random value.
        user.set_password(secrets.token_urlsafe(32))
        user.has_password = False
        user.updated_at = now

        # Remove authentication-related records.
        for model in (
            PasswordResetToken,
            RevokedToken,
            GoogleAuthChallenge
        ):
            db.session.execute(
                delete(model).where(
                    model.user_id == user_id
                )
            )

        db.session.commit()

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Provider account closure failed."
        )

        return error_response(
            "Unable to close your account. Please try again.",
            500
        )

    # Remove uploaded files only after successful account closure.
    from app.services.avatar_service import delete_avatar
    from app.services.branding_service import cleanup_branding_image
    from app.models import Service

    try:
        if avatar_filename:
            avatar_in_use = User.query.filter_by(
                avatar_filename=avatar_filename
            ).first()

            if avatar_in_use is None:
                delete_avatar(avatar_filename)

        for filename in branding_filenames:

            provider_reference = Provider.query.filter(
                db.or_(
                    Provider.logo_filename == filename,
                    Provider.cover_filename == filename
                )
            ).first()

            service_reference = Service.query.filter_by(
                image_filename=filename
            ).first()

            if (
                provider_reference is None
                and service_reference is None
            ):
                cleanup_branding_image(filename)

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Account closed, but uploaded image cleanup failed."
        )

    return jsonify({
        "success": True,
        "message": "Your provider account has been permanently closed."
    }), 200
