
from app.middleware.roles import roles_required
from flask import (
    Blueprint,
    request,
    jsonify,
    current_app,
    send_file
)

from werkzeug.exceptions import RequestEntityTooLarge
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
    get_jwt
)
from sqlalchemy.exc import IntegrityError

from app.extensions import db, bcrypt, limiter

from app.models import (
    User,
    Provider,
    RevokedToken,
    PasswordResetToken
)

from app.services.email_service import (
    send_password_reset_email
)
from sqlalchemy import update
import hashlib
import secrets
from datetime import datetime, timezone
from app.services.avatar_service import (
    save_avatar,
    get_avatar_image_source,
    delete_avatar,
    AvatarValidationError
)

from app.utils.auth_security import (
    valid_password_input,
    valid_new_password,
    email_rate_limit_key,
    authenticated_rate_limit_key
)


auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")



@auth_bp.route("/register", methods=["POST"])
@limiter.limit("5 per hour")
def register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    # Common account information
    full_name = data.get("full_name", "")
    email = data.get("email", "")
    password = data.get("password", "")
    phone = data.get("phone")

    role = data.get("role", "customer")

    # Normalize and validate text fields
    if not all(isinstance(value, str) for value in [
        full_name, email, password, role
    ]):
        return jsonify({
            "success": False,
            "message": "Invalid account information."
        }), 400

    full_name = full_name.strip()
    email = email.strip().lower()
    role = role.strip().lower()

    if role not in ("customer", "provider"):
        return jsonify({
            "success": False,
            "message": "Account role must be customer or provider."
        }), 400

    if not full_name or not email or not password:
        return jsonify({
            "success": False,
            "message": "Full name, email and password are required."
        }), 400

    if len(full_name) > 120 or len(email) > 255:
        return jsonify({
            "success": False,
            "message": "Name or email exceeds the allowed length."
        }), 400

    if not valid_new_password(password):
        return jsonify({
            "success": False,
            "message": "Password must contain at least 8 characters and must not exceed 72 bytes."
        }), 400

    # Validate optional phone number
    if phone is not None:
        if not isinstance(phone, str):
            return jsonify({
                "success": False,
                "message": "Phone number must be a string."
            }), 400

        phone = phone.strip() or None

        if phone and len(phone) > 20:
            return jsonify({
                "success": False,
                "message": "Phone number is too long."
            }), 400

    # Provider business information
    business_name = None
    category = None
    location = None
    description = None

    if role == "provider":
        business_name = data.get("business_name", "")
        category = data.get("category", "")
        location = data.get("location", "")
        description = data.get("description", "")

        if not all(isinstance(value, str) for value in [
            business_name, category, location, description
        ]):
            return jsonify({
                "success": False,
                "message": "Invalid business information."
            }), 400

        business_name = business_name.strip()
        category = category.strip()
        location = location.strip()
        description = description.strip() or None

        if not business_name or not category or not location:
            return jsonify({
                "success": False,
                "message": "Business name, category and location are required."
            }), 400

        if (
            len(business_name) > 150
            or len(category) > 100
            or len(location) > 255
        ):
            return jsonify({
                "success": False,
                "message": "Business information exceeds the allowed length."
            }), 400

    # Check for existing email
    if User.query.filter_by(email=email).first():
        return jsonify({
            "success": False,
            "message": "An account with this email already exists."
        }), 409

    # Check for existing phone
    if phone and User.query.filter_by(phone=phone).first():
        return jsonify({
            "success": False,
            "message": "An account with this phone number already exists."
        }), 409

    # Create user and optional provider profile
    user = User(
        full_name=full_name,
        email=email,
        phone=phone,
        role=role
    )

    user.set_password(password)

    try:
        db.session.add(user)
        db.session.flush()

        if role == "provider":
            provider = Provider(
                user_id=user.id,
                business_name=business_name,
                category=category,
                location=location,
                description=description,
                business_phone=phone,
                is_verified=False
            )

            db.session.add(provider)

        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "An account with these details already exists."
        }), 409

    except Exception:
        db.session.rollback()
        raise

    return jsonify({
        "success": True,
        "message": "Account created successfully!",
        "user": serialize_personal_profile(user)
    }), 201


@auth_bp.route("/login", methods=["POST"])
@limiter.limit("10 per 15 minutes")
@limiter.limit(
    "10 per 15 minutes",
    key_func=email_rate_limit_key
)
def login():
    data = request.get_json(silent=True)

    # Ensure the request contains valid JSON.
    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    email = data.get("email")
    password = data.get("password")

    # Validate the supplied credentials.
    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "success": False,
            "message": "Email and password are required."
        }), 400

    email = email.strip().lower()

    if not email or not password:
        return jsonify({
            "success": False,
            "message": "Email and password are required."
        }), 400

    if not valid_password_input(password) or len(email) > 255:
        return jsonify({
            "success": False,
            "message": "Invalid email or password."
        }), 401

    # Find the account using its email address.
    user = User.query.filter_by(email=email).first()

    # Verify the password.
    if not user or not user.check_password(password):
        return jsonify({
            "success": False,
            "message": "Invalid email or password."
        }), 401

    # Prevent inactive accounts from signing in.
    if not user.is_active:
        return jsonify({
            "success": False,
            "message": "Your account is inactive. Please contact support."
        }), 403

    # Generate a JWT access token with the user's
    # current session version.
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={
            "token_version": user.token_version
        }
    )

    return jsonify({
        "success": True,
        "message": "Login successful.",
        "access_token": access_token,
        "user": serialize_personal_profile(user)
    }), 200


# --------------------------------------------------
# SECURE LOGOUT
# --------------------------------------------------

@auth_bp.route("/logout", methods=["POST"])
@roles_required("customer", "provider", "admin")
def logout():

    # Extract claims from the authenticated JWT.
    jwt_payload = get_jwt()

    jti = jwt_payload["jti"]
    user_id = int(get_jwt_identity())

    expires_at = datetime.fromtimestamp(
        jwt_payload["exp"],
        tz=timezone.utc
    )

    # Create a record for the current access token.
    revoked_token = RevokedToken(
        jti=jti,
        user_id=user_id,
        expires_at=expires_at
    )

    try:
        # Persist the revoked token.
        db.session.add(revoked_token)
        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        # Handle concurrent logout requests for the same JWT.
        try:
            existing_token = RevokedToken.query.filter_by(
                jti=jti,
                user_id=user_id
            ).first()

            if existing_token is not None:
                return jsonify({
                    "success": True,
                    "message": "Logged out successfully."
                }), 200

        except Exception:
            db.session.rollback()

        current_app.logger.exception(
            "Failed to persist token revocation"
        )

        return jsonify({
            "success": False,
            "message": "Unable to log out securely. Please try again."
        }), 500

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Unexpected error during secure logout"
        )

        return jsonify({
            "success": False,
            "message": "Unable to log out securely. Please try again."
        }), 500

    return jsonify({
        "success": True,
        "message": "Logged out successfully."
    }), 200



# --------------------------------------------------
# PERSONAL PROFILE SERIALIZER
# --------------------------------------------------


def serialize_personal_profile(user):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "google_connected": bool(user.google_sub),
        "has_password": bool(user.has_password),
        "avatar_url": (
            "/api/auth/me/avatar"
            if user.avatar_filename
            else None
        ),
        "created_at": user.created_at.isoformat(),
        "updated_at": user.updated_at.isoformat()
    }


# --------------------------------------------------
# GET AUTHENTICATED USER PROFILE
# --------------------------------------------------

@auth_bp.route("/me", methods=["GET"])
@roles_required("customer", "provider", "admin")
def get_current_user():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    return jsonify({
        "success": True,
        "user": serialize_personal_profile(user)
    }), 200


# --------------------------------------------------
# UPDATE AUTHENTICATED USER PROFILE
# --------------------------------------------------

@auth_bp.route("/me", methods=["PUT"])
@roles_required("customer", "provider")
def update_current_user():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    data = request.get_json(silent=True)

    # Validate request body
    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    # Allow only editable personal information
    allowed_fields = {"full_name", "phone"}

    unsupported_fields = set(data.keys()) - allowed_fields

    if unsupported_fields:
        return jsonify({
            "success": False,
            "message": "Unsupported profile fields.",
            "fields": sorted(unsupported_fields)
        }), 400

    if not data:
        return jsonify({
            "success": False,
            "message": "Provide at least one field to update."
        }), 400

    # Prepare values before updating the database
    full_name = user.full_name
    phone = user.phone

    # Validate full name
    if "full_name" in data:

        value = data["full_name"]

        if not isinstance(value, str) or not value.strip():
            return jsonify({
                "success": False,
                "message": "Full name cannot be empty."
            }), 400

        full_name = value.strip()

        if len(full_name) > 120:
            return jsonify({
                "success": False,
                "message": "Full name cannot exceed 120 characters."
            }), 400

    # Validate personal phone number
    if "phone" in data:

        value = data["phone"]

        if value is not None and not isinstance(value, str):
            return jsonify({
                "success": False,
                "message": "Phone number must be a string or null."
            }), 400

        phone = value.strip() or None if value is not None else None

        if phone and len(phone) > 20:
            return jsonify({
                "success": False,
                "message": "Phone number cannot exceed 20 characters."
            }), 400

        if phone:
            existing_user = User.query.filter(
                User.phone == phone,
                User.id != user.id
            ).first()

            if existing_user:
                return jsonify({
                    "success": False,
                    "message": "This phone number is already registered."
                }), 409

    # Apply validated changes
    user.full_name = full_name
    user.phone = phone

    try:
        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "These profile details are already registered."
        }), 409

    except Exception:
        db.session.rollback()
        raise

    return jsonify({
        "success": True,
        "message": "Personal profile updated successfully.",
        "user": serialize_personal_profile(user)
    }), 200


# --------------------------------------------------
# AVATAR CLEANUP HELPER
# --------------------------------------------------

def cleanup_avatar(filename):
    """Remove an unused avatar without interrupting the response."""

    if not filename:
        return

    try:
        delete_avatar(filename)

    except OSError:
        current_app.logger.exception(
            "Unable to clean up an avatar file."
        )


# --------------------------------------------------
# UPLOAD OR REPLACE AUTHENTICATED USER AVATAR
# --------------------------------------------------

@auth_bp.route("/me/avatar", methods=["POST"])
@roles_required("customer", "provider")
def upload_current_user_avatar():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    # Allow additional space for multipart request overhead.
    request.max_content_length = (
        current_app.config["AVATAR_MAX_FILE_SIZE"]
        + 64 * 1024
    )

    try:
        uploaded_file = request.files.get("avatar")

        new_filename = save_avatar(uploaded_file)

    except RequestEntityTooLarge:
        return jsonify({
            "success": False,
            "message": "Profile pictures must not exceed 5 MB."
        }), 413

    except AvatarValidationError as error:
        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    except OSError:
        current_app.logger.exception(
            "Unable to store uploaded avatar."
        )

        return jsonify({
            "success": False,
            "message": "Unable to save your profile picture."
        }), 500


    previous_filename = user.avatar_filename

    # Update only if the avatar has not changed
    # since this request originally read it.
    try:
        condition = (
            User.avatar_filename.is_(None)
            if previous_filename is None
            else User.avatar_filename == previous_filename
        )

        result = db.session.execute(
            update(User)
            .where(
                User.id == user_id,
                condition
            )
            .values(
                avatar_filename=new_filename
            )
        )

        if result.rowcount != 1:
            db.session.rollback()

            # This request lost the update race.
            # Remove its newly created image.
            cleanup_avatar(new_filename)

            return jsonify({
                "success": False,
                "message": (
                    "Your profile picture was changed "
                    "by another request. Please try again."
                )
            }), 409

        db.session.commit()

    except Exception:
        db.session.rollback()

        cleanup_avatar(new_filename)

        current_app.logger.exception(
            "Unable to update avatar database record."
        )

        return jsonify({
            "success": False,
            "message": "Unable to update your profile picture."
        }), 500

    # Refresh the ORM object after the conditional update.
    db.session.refresh(user)


    # Remove the previous file only after a successful commit.
    cleanup_avatar(previous_filename)

    return jsonify({
        "success": True,
        "message": "Profile picture updated successfully.",
        "user": serialize_personal_profile(user)
    }), 200


# --------------------------------------------------
# RETRIEVE AUTHENTICATED USER AVATAR
# --------------------------------------------------

@auth_bp.route("/me/avatar", methods=["GET"])
@roles_required("customer", "provider")
def get_current_user_avatar():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    try:
        path = get_avatar_image_source(user.avatar_filename)

    except OSError:
        current_app.logger.warning(
            "Image storage is temporarily unavailable."
        )

        return jsonify({
            "success": False,
            "message": "Image temporarily unavailable."
        }), 503

    if path is None:
        return jsonify({
            "success": False,
            "message": "Profile picture not found."
        }), 404

    response = send_file(
        path,
        mimetype="image/webp",
        conditional=False,
        etag=False,
        max_age=0
    )

    # Prevent private profile pictures from being cached.
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"

    return response


# --------------------------------------------------
# REMOVE AUTHENTICATED USER AVATAR
# --------------------------------------------------

@auth_bp.route("/me/avatar", methods=["DELETE"])
@roles_required("customer", "provider")
def remove_current_user_avatar():

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    previous_filename = user.avatar_filename

    if not previous_filename:
        return jsonify({
            "success": False,
            "message": "No profile picture to remove."
        }), 404


    # Remove the database reference only if the avatar
    # has not changed since this request read it.
    try:
        result = db.session.execute(
            update(User)
            .where(
                User.id == user_id,
                User.avatar_filename == previous_filename
            )
            .values(avatar_filename=None)
        )

        if result.rowcount != 1:
            db.session.rollback()

            return jsonify({
                "success": False,
                "message": (
                    "Your profile picture was changed "
                    "by another request. Please try again."
                )
            }), 409

        db.session.commit()

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Unable to remove avatar database reference."
        )

        return jsonify({
            "success": False,
            "message": "Unable to remove your profile picture."
        }), 500

    # Refresh the user after the conditional update.
    db.session.refresh(user)


    # Delete the file after the database commit succeeds.
    cleanup_avatar(previous_filename)

    return jsonify({
        "success": True,
        "message": "Profile picture removed successfully.",
        "user": serialize_personal_profile(user)
    }), 200


# --------------------------------------------------
# CHANGE PASSWORD
# --------------------------------------------------

@auth_bp.route("/change-password", methods=["PUT"])
@limiter.limit("5 per 15 minutes")
@roles_required("customer", "provider", "admin")
def change_password():
    with limiter.limit(
        "5 per 15 minutes",
        key_func=authenticated_rate_limit_key,
        scope="change-password-account"
    ):
        pass

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    current_password = data.get("current_password")
    new_password = data.get("new_password")

    if not isinstance(current_password, str) or not isinstance(new_password, str):
        return jsonify({
            "success": False,
            "message": "Current password and new password are required."
        }), 400

    if not current_password or not new_password:
        return jsonify({
            "success": False,
            "message": "Current password and new password are required."
        }), 400

    if not valid_new_password(new_password):
        return jsonify({
            "success": False,
            "message": "New password must contain at least 8 characters and must not exceed 72 bytes."
        }), 400

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user or not user.is_active:
        return jsonify({
            "success": False,
            "message": "User account not found or inactive."
        }), 403

    if (
        not valid_password_input(current_password)
        or not user.check_password(current_password)
    ):
        return jsonify({
            "success": False,
            "message": "Current password is incorrect."
        }), 401

    if user.check_password(new_password):
        return jsonify({
            "success": False,
            "message": "New password must be different from your current password."
        }), 400


    try:
        # Capture the version associated with the authenticated JWT.
        from flask_jwt_extended import get_jwt

        expected_version = get_jwt().get("token_version")

        new_password_hash = bcrypt.generate_password_hash(
            new_password
        ).decode("utf-8")

        changed_at = datetime.now(timezone.utc)

        # Update only if the authenticated session remains current.
        result = db.session.execute(
            update(User)
            .where(
                User.id == user_id,
                User.is_active.is_(True),
                User.token_version == expected_version
            )
            .values(
                password_hash=new_password_hash,
                token_version=User.token_version + 1,
                updated_at=changed_at
            )
            .execution_options(synchronize_session=False)
        )

        if result.rowcount != 1:
            db.session.rollback()

            return jsonify({
                "success": False,
                "message": (
                    "Your account security settings have changed. "
                    "Please sign in again."
                )
            }), 409

        # Invalidate outstanding password recovery links.
        db.session.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user_id,
                PasswordResetToken.used_at.is_(None)
            )
            .values(used_at=changed_at)
            .execution_options(synchronize_session=False)
        )

        # Commit the password change and token invalidation together.
        db.session.commit()

    except Exception:
        db.session.rollback()
        current_app.logger.error(
            "Failed to update account password"
        )

        return jsonify({
            "success": False,
            "message": "Unable to update password. Please try again."
        }), 500

    return jsonify({
        "success": True,
        "message": "Password changed successfully."
    }), 200

# --------------------------------------------------
# PASSWORD RECOVERY
# --------------------------------------------------

PASSWORD_RECOVERY_MESSAGE = (
    "If an eligible account exists for this email, "
    "you will receive password reset instructions."
)


@auth_bp.route("/forgot-password", methods=["POST"])
@limiter.limit("5 per 15 minutes")
def forgot_password():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    email = data.get("email")

    if not isinstance(email, str):
        return jsonify({
            "success": False,
            "message": "A valid email address is required."
        }), 400

    email = email.strip().lower()

    if not email or len(email) > 255 or "@" not in email:
        return jsonify({
            "success": False,
            "message": "A valid email address is required."
        }), 400

    generic_response = {
        "success": True,
        "message": PASSWORD_RECOVERY_MESSAGE
    }

    # Apply account-specific throttling before checking
    # whether the email belongs to an existing account.
    from flask_limiter.errors import RateLimitExceeded

    try:
        with limiter.limit(
            "3 per 15 minutes",
            key_func=email_rate_limit_key,
            scope="password-recovery-account"
        ):
            pass
    except RateLimitExceeded:
        return jsonify(generic_response), 200

    user = User.query.filter_by(email=email).first()

    # Never disclose whether an account exists.
    if (
        user is None
        or not user.is_active
        or not user.has_password
        or user.role not in ("customer", "provider")
    ):
        return jsonify(generic_response), 200

    # Generate a cryptographically secure random token.
    raw_token = secrets.token_urlsafe(32)

    # Store only the SHA-256 hash.
    token_hash = hashlib.sha256(
        raw_token.encode("utf-8")
    ).hexdigest()

    now = datetime.now(timezone.utc)

    reset_token = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        token_version=user.token_version,
        created_at=now,
        expires_at=(
            now
            + current_app.config[
                "PASSWORD_RESET_TOKEN_EXPIRES"
            ]
        )
    )

    try:
        db.session.add(reset_token)
        db.session.commit()

    except Exception:
        db.session.rollback()

        current_app.logger.error(
            "Unable to persist password recovery token."
        )

        return jsonify(generic_response), 200

    try:
        send_password_reset_email(email, raw_token)

    except Exception:
        # Invalidate the token if email delivery fails.
        db.session.rollback()

        try:
            db.session.execute(
                update(PasswordResetToken)
                .where(
                    PasswordResetToken.token_hash == token_hash,
                    PasswordResetToken.used_at.is_(None)
                )
                .values(
                    used_at=datetime.now(timezone.utc)
                )
            )

            db.session.commit()

        except Exception:
            db.session.rollback()

            current_app.logger.error(
                "Unable to invalidate undelivered recovery token."
            )

        # Avoid logging credentials or raw recovery tokens.
        current_app.logger.error(
            "Password recovery email delivery failed."
        )

    return jsonify(generic_response), 200

@auth_bp.route("/reset-password", methods=["POST"])
@limiter.limit("10 per 15 minutes")
def reset_password():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "A valid JSON request body is required."
        }), 400

    token = data.get("token")
    new_password = data.get("new_password")

    if (
        not isinstance(token, str)
        or not isinstance(new_password, str)
    ):
        return jsonify({
            "success": False,
            "message": "Reset token and new password are required."
        }), 400

    invalid_token_response = {
        "success": False,
        "message": "This password reset link is invalid or expired."
    }

    if len(token) != 43:
        return jsonify(invalid_token_response), 400

    # bcrypt has a maximum input length of 72 bytes.
    try:
        password_bytes = new_password.encode("utf-8")
        token_hash = hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()

    except UnicodeError:
        return jsonify({
            "success": False,
            "message": "Invalid input encoding."
        }), 400

    if (
        len(new_password) < 8
        or len(password_bytes) > 72
    ):
        return jsonify({
            "success": False,
            "message": (
                "Password must contain at least 8 characters "
                "and must not exceed 72 bytes."
            )
        }), 400

    try:
        now = datetime.now(timezone.utc)

        reset_token = PasswordResetToken.query.filter(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > now
        ).first()

        if reset_token is None:
            return jsonify(invalid_token_response), 400

        user = db.session.get(User, reset_token.user_id)

        if (
            user is None
            or not user.is_active
            or not user.has_password
            or user.role not in ("customer", "provider")
            or user.token_version != reset_token.token_version
        ):
            return jsonify(invalid_token_response), 400

        if user.check_password(new_password):
            return jsonify({
                "success": False,
                "message": (
                    "New password must be different "
                    "from your current password."
                )
            }), 400

        new_password_hash = bcrypt.generate_password_hash(
            new_password
        ).decode("utf-8")

        # Atomically update the password only if the
        # account's session version has not changed.
        user_update = db.session.execute(
            update(User)
            .where(
                User.id == user.id,
                User.is_active.is_(True),
                User.has_password.is_(True),
                User.token_version == reset_token.token_version
            )
            .values(
                password_hash=new_password_hash,
                token_version=User.token_version + 1,
                updated_at=datetime.now(timezone.utc)
            )
        )

        if user_update.rowcount != 1:
            db.session.rollback()
            return jsonify(invalid_token_response), 400

        # Atomically consume the reset token.
        consumed_at = datetime.now(timezone.utc)

        token_update = db.session.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.id == reset_token.id,
                PasswordResetToken.used_at.is_(None),
                PasswordResetToken.expires_at > consumed_at
            )
            .values(used_at=consumed_at)
            .execution_options(synchronize_session=False)
        )

        if token_update.rowcount != 1:
            db.session.rollback()
            return jsonify(invalid_token_response), 400

        # Invalidate all other outstanding recovery links.
        db.session.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.used_at.is_(None)
            )
            .values(used_at=consumed_at)
            .execution_options(synchronize_session=False)
        )

        # Commit password update, JWT revocation and
        # recovery token consumption together.
        db.session.commit()

    except Exception:
        db.session.rollback()

        current_app.logger.error(
            "Password recovery transaction failed."
        )

        return jsonify({
            "success": False,
            "message": (
                "Unable to reset password. Please try again."
            )
        }), 500

    return jsonify({
        "success": True,
        "message": (
            "Password reset successfully. "
            "Please sign in with your new password."
        )
    }), 200


# --------------------------------------------------
# GOOGLE AUTHENTICATION
# --------------------------------------------------

@auth_bp.route("/google", methods=["POST"])
@limiter.limit("10 per 15 minutes")
def google_auth():
    from app.services.google_auth_service import (
        verify_google_credential,
        GoogleAuthenticationError,
        GoogleAuthenticationUnavailable
    )

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    role = data.get("role")

    if role not in ("customer", "provider"):
        return jsonify({
            "success": False,
            "message": "Invalid account role."
        }), 400

    try:
        identity = verify_google_credential(
            data.get("credential")
        )

    except GoogleAuthenticationError as exc:
        return jsonify({
            "success": False,
            "message": str(exc)
        }), 401

    except GoogleAuthenticationUnavailable as exc:
        return jsonify({
            "success": False,
            "message": str(exc)
        }), 503

    from app.services.google_challenge_service import (
        consume_google_challenge
    )

    if not consume_google_challenge(
        nonce=identity.get("nonce"),
        role=role
    ):
        return jsonify({
            "success": False,
            "code": "INVALID_GOOGLE_CHALLENGE",
            "message": (
                "Google sign-in has expired or was already used. "
                "Please try again."
            )
        }), 401

    google_sub = identity["google_sub"]
    email = identity["email"]

    user = User.query.filter_by(
        google_sub=google_sub
    ).first()

    if user is not None:
        if not user.is_active:
            return jsonify({
                "success": False,
                "message": "Your account is inactive."
            }), 403

        if user.role != role:
            return jsonify({
                "success": False,
                "message": "Please use the correct account login page."
            }), 403

    else:
        existing_user = User.query.filter_by(
            email=email
        ).first()

        if existing_user is not None:
            return jsonify({
                "success": False,
                "code": "ACCOUNT_LINK_REQUIRED",
                "message": (
                    "An account already exists with this email. "
                    "Sign in with your password to connect Google."
                )
            }), 409

        business = None

        if role == "provider":
            business = data.get("business")

            if not isinstance(business, dict):
                return jsonify({
                    "success": False,
                    "code": "PROVIDER_ONBOARDING_REQUIRED",
                    "message": "Complete your business information."
                }), 400

            limits = {
                "business_name": 150,
                "category": 100,
                "location": 255,
                "description": 2000
            }

            normalized = {}

            for field, limit in limits.items():
                value = business.get(field, "")

                if not isinstance(value, str):
                    return jsonify({
                        "success": False,
                        "message": "Invalid business information."
                    }), 400

                value = value.strip()

                if (
                    len(value) > limit
                    or (field != "description" and not value)
                ):
                    return jsonify({
                        "success": False,
                        "message": f"Invalid business field: {field}."
                    }), 400

                normalized[field] = value

            business = normalized

        user = User(
            full_name=identity["full_name"],
            email=email,
            google_sub=google_sub,
            role=role
        )

        # Preserve compatibility with the existing non-null
        # password column without assigning a known password.
        user.set_password(secrets.token_urlsafe(48))
        user.has_password = False

        try:
            db.session.add(user)
            db.session.flush()

            if role == "provider":
                provider = Provider(
                    user_id=user.id,
                    business_name=business["business_name"],
                    category=business["category"],
                    location=business["location"],
                    description=business["description"] or None,
                    is_verified=False
                )

                db.session.add(provider)

            db.session.commit()

        except IntegrityError:
            db.session.rollback()

            return jsonify({
                "success": False,
                "message": "Account already exists. Please try again."
            }), 409

        except Exception:
            db.session.rollback()

            current_app.logger.exception(
                "Google account creation failed"
            )

            return jsonify({
                "success": False,
                "message": "Unable to create your account."
            }), 500

    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={
            "token_version": user.token_version
        }
    )

    return jsonify({
        "success": True,
        "message": "Google authentication successful.",
        "access_token": access_token,
        "user": serialize_personal_profile(user)
    }), 200


# --------------------------------------------------
# GOOGLE AUTHENTICATION CHALLENGE
# --------------------------------------------------

@auth_bp.route("/google/challenge", methods=["POST"])
@limiter.limit("20 per 15 minutes")
def google_challenge():
    from app.services.google_challenge_service import (
        create_google_challenge
    )

    if not current_app.config.get("GOOGLE_CLIENT_ID"):
        return jsonify({
            "success": False,
            "message": "Google authentication is unavailable."
        }), 503

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    role = data.get("role")

    if role not in ("customer", "provider"):
        return jsonify({
            "success": False,
            "message": "Invalid account role."
        }), 400

    nonce = create_google_challenge(role)

    response = jsonify({
        "success": True,
        "nonce": nonce,
        "expires_in": 300
    })

    response.headers["Cache-Control"] = "no-store"

    return response, 200


# --------------------------------------------------
# GOOGLE ACCOUNT LINKING CHALLENGE
# --------------------------------------------------

@auth_bp.route("/google/link/challenge", methods=["POST"])
@roles_required("customer", "provider")
@limiter.limit("10 per 15 minutes")
def google_link_challenge():
    from app.services.google_challenge_service import (
        create_google_challenge
    )

    if not current_app.config.get("GOOGLE_CLIENT_ID"):
        return jsonify({
            "success": False,
            "message": "Google authentication is unavailable."
        }), 503

    user = db.session.get(
        User,
        int(get_jwt_identity())
    )

    if user.google_sub:
        return jsonify({
            "success": False,
            "message": "A Google account is already connected."
        }), 409

    nonce = create_google_challenge(
        role=user.role,
        purpose="link",
        user_id=user.id
    )

    response = jsonify({
        "success": True,
        "nonce": nonce,
        "expires_in": 300
    })

    response.headers["Cache-Control"] = "no-store"

    return response, 200


# --------------------------------------------------
# CONNECT GOOGLE TO AN EXISTING ACCOUNT
# --------------------------------------------------

@auth_bp.route("/google/link", methods=["POST"])
@roles_required("customer", "provider")
@limiter.limit("5 per 15 minutes")
@limiter.limit(
    "5 per 15 minutes",
    key_func=authenticated_rate_limit_key
)
def link_google_account():
    from app.services.google_auth_service import (
        verify_google_credential,
        GoogleAuthenticationError,
        GoogleAuthenticationUnavailable
    )

    from app.services.google_challenge_service import (
        consume_google_challenge
    )

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if user.google_sub:
        return jsonify({
            "success": False,
            "message": "A Google account is already connected."
        }), 409

    password = data.get("current_password")

    if (
        not isinstance(password, str)
        or not valid_password_input(password)
        or not user.check_password(password)
    ):
        return jsonify({
            "success": False,
            "message": "Incorrect current password."
        }), 401

    try:
        identity = verify_google_credential(
            data.get("credential")
        )

    except GoogleAuthenticationError as exc:
        return jsonify({
            "success": False,
            "message": str(exc)
        }), 401

    except GoogleAuthenticationUnavailable as exc:
        return jsonify({
            "success": False,
            "message": str(exc)
        }), 503

    if not consume_google_challenge(
        nonce=identity.get("nonce"),
        role=user.role,
        purpose="link",
        user_id=user_id
    ):
        return jsonify({
            "success": False,
            "message": "Google linking request expired or was already used."
        }), 401

    if identity["email"] != user.email:
        return jsonify({
            "success": False,
            "message": (
                "Your Google email must match "
                "your BookEase account email."
            )
        }), 400

    google_sub = identity["google_sub"]

    existing = User.query.filter_by(
        google_sub=google_sub
    ).first()

    if existing is not None:
        return jsonify({
            "success": False,
            "message": "This Google account is already connected."
        }), 409

    try:
        result = db.session.execute(
            update(User)
            .where(
                User.id == user_id,
                User.is_active.is_(True),
                User.google_sub.is_(None),
                User.email == identity["email"],
                User.token_version == get_jwt()["token_version"]
            )
            .values(
                google_sub=google_sub,
                updated_at=datetime.now(timezone.utc)
            )
        )

        if result.rowcount != 1:
            db.session.rollback()

            return jsonify({
                "success": False,
                "message": "Account changed. Please sign in again."
            }), 409

        db.session.commit()

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "This Google account is already connected."
        }), 409

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Google account linking failed"
        )

        return jsonify({
            "success": False,
            "message": "Unable to connect your Google account."
        }), 500

    return jsonify({
        "success": True,
        "message": "Google account connected successfully.",
        "user": serialize_personal_profile(user)
    }), 200
