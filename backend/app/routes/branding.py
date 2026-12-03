from flask import (
    current_app,
    jsonify,
    request,
    send_file
)

from sqlalchemy import update
from werkzeug.exceptions import RequestEntityTooLarge

from app.extensions import db
from app.models import Provider
from app.middleware.roles import roles_required

from app.routes.provider import (
    provider_bp,
    get_current_provider,
    serialize_provider
)

from app.routes.services import services_bp

from app.services.branding_service import (
    BRANDING_FIELDS,
    BrandingValidationError,
    get_branding_max_size,
    get_branding_image_source,
    save_branding_image,
    cleanup_branding_image
)


def error_response(message, status):
    return jsonify({
        "success": False,
        "message": message
    }), status


def serve_branding_image(provider, kind, private=False):

    if kind not in BRANDING_FIELDS:
        return error_response("Invalid image type.", 404)

    filename = getattr(
        provider,
        BRANDING_FIELDS[kind]
    )

    try:
        path = get_branding_image_source(filename)

    except OSError:
        current_app.logger.warning(
            "Image storage is temporarily unavailable."
        )

        return jsonify({
            "success": False,
            "message": "Image temporarily unavailable."
        }), 503

    if path is None:
        return error_response("Business image not found.", 404)

    response = send_file(
        path,
        mimetype="image/webp",
        conditional=False,
        etag=False,
        max_age=0
    )

    response.headers["X-Content-Type-Options"] = "nosniff"

    response.headers["Cache-Control"] = (
        "private, no-store"
        if private else "no-store"
    )

    return response


@provider_bp.route(
    "/branding/<kind>",
    methods=["POST", "DELETE"]
)
@roles_required("provider")
def update_business_branding(kind):

    if kind not in BRANDING_FIELDS:
        return error_response("Invalid image type.", 404)

    provider = get_current_provider()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    field = BRANDING_FIELDS[kind]
    column = getattr(Provider, field)

    provider_id = provider.id
    previous_filename = getattr(provider, field)

    new_filename = None

    if request.method == "POST":

        request.max_content_length = (
            get_branding_max_size(kind) + 64 * 1024
        )

        try:
            new_filename = save_branding_image(
                request.files.get("image"),
                kind
            )

        except RequestEntityTooLarge:
            return error_response(
                "The uploaded image is too large.", 413
            )

        except BrandingValidationError as error:
            return error_response(str(error), 400)

        except OSError:
            current_app.logger.exception(
                "Unable to store business image."
            )

            return error_response(
                "Unable to save your business image.", 500
            )

    elif not previous_filename:
        return error_response(
            "No business image to remove.", 404
        )

    # Prevent concurrent requests from overwriting
    # a newer database reference.
    condition = (
        column.is_(None)
        if previous_filename is None
        else column == previous_filename
    )

    try:
        result = db.session.execute(
            update(Provider)
            .where(
                Provider.id == provider_id,
                condition
            )
            .values({field: new_filename})
        )

        if result.rowcount != 1:

            db.session.rollback()

            cleanup_branding_image(new_filename)

            return error_response(
                "The image was changed by another request. "
                "Please refresh and try again.",
                409
            )

        db.session.commit()

    except Exception:

        db.session.rollback()

        cleanup_branding_image(new_filename)

        current_app.logger.exception(
            "Unable to update business branding."
        )

        return error_response(
            "Unable to update business branding.", 500
        )

    cleanup_branding_image(previous_filename)

    db.session.refresh(provider)

    action = (
        "updated"
        if request.method == "POST"
        else "removed"
    )

    return jsonify({
        "success": True,
        "message": f"Business {kind} {action} successfully.",
        "provider": serialize_provider(provider)
    }), 200


@provider_bp.route(
    "/branding/<kind>",
    methods=["GET"]
)
@roles_required("provider")
def get_own_business_branding(kind):

    provider = get_current_provider()

    if provider is None:
        return error_response(
            "Provider profile not found.", 404
        )

    return serve_branding_image(
        provider,
        kind,
        private=True
    )


@services_bp.route(
    "/providers/<int:provider_id>/branding/<kind>",
    methods=["GET"]
)
def get_public_business_branding(provider_id, kind):

    provider = Provider.query.filter_by(
        id=provider_id,
        is_available=True
    ).first()

    if (
        provider is None
        or provider.user is None
        or not provider.user.is_active
    ):
        return error_response(
            "Business image not found.", 404
        )

    return serve_branding_image(provider, kind)