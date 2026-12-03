from app.services.object_storage_service import (
    uses_object_storage,
    upload_image,
    download_image,
    delete_image,
)

import re
import warnings

from io import BytesIO
from pathlib import Path
from uuid import uuid4

from flask import current_app
from PIL import Image, ImageOps, UnidentifiedImageError


class BrandingValidationError(ValueError):
    """Raised when an uploaded business image is invalid."""


BRANDING_FIELDS = {
    "logo": "logo_filename",
    "cover": "cover_filename"
}


def get_branding_directory():
    directory = Path(
        current_app.config["BRANDING_UPLOAD_FOLDER"]
    )

    directory.mkdir(
        mode=0o700,
        parents=True,
        exist_ok=True
    )

    return directory


def get_branding_max_size(kind):
    if kind not in (*BRANDING_FIELDS, "service"):
        raise BrandingValidationError("Invalid image type.")

    return current_app.config[
        f"BRANDING_{kind.upper()}_MAX_SIZE"
    ]


def get_branding_path(filename):
    if not isinstance(filename, str):
        return None

    if not re.fullmatch(r"[a-f0-9]{32}\.webp", filename):
        return None

    return get_branding_directory() / filename


def save_branding_image(uploaded_file, kind):

    max_size = get_branding_max_size(kind)

    if uploaded_file is None or not uploaded_file.filename:
        raise BrandingValidationError(
            "Please select an image."
        )

    file_data = uploaded_file.stream.read(max_size + 1)

    if not file_data:
        raise BrandingValidationError(
            "The uploaded file is empty."
        )

    if len(file_data) > max_size:
        raise BrandingValidationError(
            f"The image must not exceed "
            f"{max_size // (1024 * 1024)} MB."
        )

    config = current_app.config

    dimensions = config[
        f"BRANDING_{kind.upper()}_DIMENSIONS"
    ]

    try:
        with warnings.catch_warnings():

            warnings.simplefilter(
                "error",
                Image.DecompressionBombWarning
            )

            with Image.open(BytesIO(file_data)) as image:

                if image.format not in config[
                    "BRANDING_ALLOWED_FORMATS"
                ]:
                    raise BrandingValidationError(
                        "Only JPEG, PNG and WebP are supported."
                    )

                width, height = image.size

                if width * height > config[
                    "BRANDING_MAX_PIXELS"
                ]:
                    raise BrandingValidationError(
                        "The image resolution is too large."
                    )

                if getattr(image, "is_animated", False):
                    raise BrandingValidationError(
                        "Animated images are not supported."
                    )

                image.load()

                image = ImageOps.exif_transpose(image)

                has_alpha = (
                    "A" in image.getbands()
                    or "transparency" in image.info
                )

                image = image.convert(
                    "RGBA" if has_alpha else "RGB"
                )

                # Preserve the original aspect ratio.
                image.thumbnail(
                    dimensions,
                    Image.Resampling.LANCZOS
                )

                # Remove inherited metadata.
                clean_image = Image.new(
                    image.mode,
                    image.size
                )

                clean_image.paste(image)

                buffer = BytesIO()

                clean_image.save(
                    buffer,
                    format="WEBP",
                    quality=config["BRANDING_IMAGE_QUALITY"],
                    method=4
                )

    except BrandingValidationError:
        raise

    except (
        Image.DecompressionBombError,
        Image.DecompressionBombWarning
    ) as error:
        raise BrandingValidationError(
            "The image resolution is too large."
        ) from error

    except (
        UnidentifiedImageError,
        OSError,
        SyntaxError,
        ValueError
    ) as error:
        raise BrandingValidationError(
            "The uploaded file is not a valid image."
        ) from error

    filename = f"{uuid4().hex}.webp"

    if uses_object_storage():
        upload_image(
            "branding",
            filename,
            buffer.getvalue()
        )

        return filename

    destination = get_branding_directory() / filename

    created = False

    try:
        with destination.open("xb") as output:
            created = True
            output.write(buffer.getvalue())

        destination.chmod(0o600)

    except OSError:
        if created:
            destination.unlink(missing_ok=True)

        raise

    return filename


def cleanup_branding_image(filename):

    if not filename:
        return

    try:
        if uses_object_storage():
            delete_image("branding", filename)
            return

        path = get_branding_path(filename)

        if path is not None:
            path.unlink(missing_ok=True)

    except OSError:
        current_app.logger.exception(
            "Unable to clean up a business image."
        )


def serialize_branding(provider, private=False):

    if private:
        base = "/api/provider/branding"
    else:
        base = (
            f"/api/services/providers/"
            f"{provider.id}/branding"
        )

    return {
        "logo_url": (
            f"{base}/logo?v={provider.logo_filename[:-5]}"
            if provider.logo_filename else None
        ),
        "cover_url": (
            f"{base}/cover?v={provider.cover_filename[:-5]}"
            if provider.cover_filename else None
        )
    }

def serialize_service_image(service, private=False):

    if not service.image_filename:
        return {"image_url": None}

    if private:
        base = f"/api/provider/services/{service.id}/image"
    else:
        base = f"/api/services/{service.id}/image"

    return {
        "image_url": (
            f"{base}?v={service.image_filename[:-5]}"
        )
    }


def get_branding_image_source(filename):
    """Return a local path or a cloud image buffer."""

    if uses_object_storage():
        return download_image(
            "branding", filename
        )

    path = get_branding_path(filename)

    if path is None or not path.is_file():
        return None

    return path
