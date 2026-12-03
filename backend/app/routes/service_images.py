
from flask import (
    current_app,
    jsonify,
    request,
    send_file
)

from sqlalchemy import update
from werkzeug.exceptions import RequestEntityTooLarge

from app.extensions import db
from app.models import Service, Provider
from app.middleware.roles import roles_required

from app.routes.provider import (
    provider_bp,
    get_current_provider,
    serialize_service
)

from app.routes.services import services_bp

from app.services.branding_service import (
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


def get_owned_service(service_id):

    provider = get_current_provider()

    if provider is None:
        return None

    return Service.query.filter_by(
        id=service_id,
        provider_id=provider.id
    ).first()


def serve_service_image(service, private=False):

    try:
        path = get_branding_image_source(service.image_filename)

    except OSError:
        current_app.logger.warning(
            "Image storage is temporarily unavailable."
        )

        return jsonify({
            "success": False,
            "message": "Image temporarily unavailable."
        }), 503

    if path is None:
        return error_response(
            "Service photograph not found.", 404
        )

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


# --------------------------------------------------
# UPLOAD, REPLACE OR REMOVE A SERVICE PHOTOGRAPH
# --------------------------------------------------

@provider_bp.route(
    "/services/<int:service_id>/image",
    methods=["POST", "DELETE"]
)
@roles_required("provider")
def update_service_image(service_id):

    service = get_owned_service(service_id)

    if service is None:
        return error_response(
            "Service not found.", 404
        )

    provider_id = service.provider_id
    previous_filename = service.image_filename
    new_filename = None

    if request.method == "POST":

        request.max_content_length = (
            get_branding_max_size("service") + 64 * 1024
        )

        try:
            new_filename = save_branding_image(
                request.files.get("image"),
                "service"
            )

        except RequestEntityTooLarge:
            return error_response(
                "The uploaded image is too large.", 413
            )

        except BrandingValidationError as error:
            return error_response(str(error), 400)

        except OSError:
            current_app.logger.exception(
                "Unable to store service photograph."
            )

            return error_response(
                "Unable to save the service photograph.",
                500
            )

    elif not previous_filename:
        return error_response(
            "No service photograph to remove.", 404
        )

    # Protect against concurrent image updates.
    condition = (
        Service.image_filename.is_(None)
        if previous_filename is None
        else Service.image_filename == previous_filename
    )

    try:
        result = db.session.execute(
            update(Service)
            .where(
                Service.id == service_id,
                Service.provider_id == provider_id,
                condition
            )
            .values(image_filename=new_filename)
        )

        if result.rowcount != 1:

            db.session.rollback()

            cleanup_branding_image(new_filename)

            return error_response(
                "The photograph was changed by another "
                "request. Please refresh and try again.",
                409
            )

        db.session.commit()

    except Exception:

        db.session.rollback()

        cleanup_branding_image(new_filename)

        current_app.logger.exception(
            "Unable to update service photograph."
        )

        return error_response(
            "Unable to update the service photograph.",
            500
        )

    cleanup_branding_image(previous_filename)

    db.session.refresh(service)

    action = (
        "updated"
        if request.method == "POST"
        else "removed"
    )

    return jsonify({
        "success": True,
        "message": (
            f"Service photograph {action} successfully."
        ),
        "service": serialize_service(service)
    }), 200


# --------------------------------------------------
# PRIVATE PROVIDER PREVIEW
# --------------------------------------------------

@provider_bp.route(
    "/services/<int:service_id>/image",
    methods=["GET"]
)
@roles_required("provider")
def get_own_service_image(service_id):

    service = get_owned_service(service_id)

    if service is None:
        return error_response(
            "Service not found.", 404
        )

    return serve_service_image(
        service,
        private=True
    )


# --------------------------------------------------
# PUBLIC SERVICE PHOTOGRAPH
# --------------------------------------------------

@services_bp.route(
    "/<int:service_id>/image",
    methods=["GET"]
)
def get_public_service_image(service_id):

    service = (
        Service.query
        .join(Provider)
        .filter(
            Service.id == service_id,
            Service.is_active.is_(True),
            Provider.is_available.is_(True),
            Provider.user.has(is_active=True)
        )
        .first()
    )

    if (
        service is None
        or service.provider.user is None
        or not service.provider.user.is_active
    ):
        return error_response(
            "Service photograph not found.", 404
        )

    return serve_service_image(service)
