"""Private object storage for processed BookEase images."""

import re

from io import BytesIO
from urllib.parse import quote

import requests

from flask import current_app


class StorageError(OSError):
    """Raised when an object storage operation fails."""


def uses_object_storage():
    backend = current_app.config.get(
        "STORAGE_BACKEND", "local"
    )

    if backend not in {"local", "supabase"}:
        raise StorageError("Unsupported storage backend.")

    return backend == "supabase"


def object_key(namespace, filename):

    if namespace not in {"avatars", "branding"}:
        raise StorageError("Invalid storage namespace.")

    if not isinstance(filename, str):
        return None

    if not re.fullmatch(r"[a-f0-9]{32}\.webp", filename):
        return None

    return f"{namespace}/{filename}"


def storage_request(method, suffix, **kwargs):

    config = current_app.config

    base_url = config["SUPABASE_URL"]
    secret_key = config.get("SUPABASE_SECRET_KEY", "")
    legacy_key = config.get("SUPABASE_SERVICE_ROLE_KEY", "")

    api_key = secret_key or legacy_key

    if not base_url.startswith("https://") or not api_key:
        raise StorageError("Object storage is not configured.")

    if secret_key and not secret_key.startswith("sb_secret_"):
        raise StorageError("Invalid Supabase secret key.")

    headers = dict(kwargs.pop("headers", {}))

    # Prevent callers from overriding storage credentials.
    headers = {
        name: value
        for name, value in headers.items()
        if name.lower() not in {"authorization", "apikey"}
    }

    headers["apikey"] = api_key

    # Modern secret keys are not JWT bearer tokens.
    # Legacy compatibility is retained during migration.
    if not secret_key:
        headers["Authorization"] = f"Bearer {api_key}"

    try:
        return requests.request(
            method,
            f"{base_url}/storage/v1/{suffix}",
            headers=headers,
            timeout=(5, 20),
            allow_redirects=False,
            **kwargs
        )

    except requests.RequestException:
        raise StorageError(
            "Object storage request failed."
        ) from None


def bucket_name():
    bucket = current_app.config["SUPABASE_STORAGE_BUCKET"]

    if not re.fullmatch(r"[A-Za-z0-9_-]+", bucket):
        raise StorageError("Invalid storage bucket.")

    return quote(bucket, safe="")


def upload_image(namespace, filename, data):

    key = object_key(namespace, filename)

    if key is None:
        raise StorageError("Invalid image filename.")

    response = storage_request(
        "POST",
        f"object/{bucket_name()}/{key}",
        headers={
            "Content-Type": "image/webp",
            "x-upsert": "false",
            "Cache-Control": "max-age=0",
        },
        data=data,
    )

    if not 200 <= response.status_code < 300:
        raise StorageError("Unable to upload image.")


def download_image(namespace, filename):

    key = object_key(namespace, filename)

    if key is None:
        return None

    response = storage_request(
        "GET",
        f"object/authenticated/{bucket_name()}/{key}",
        headers={"Cache-Control": "no-cache"},
        stream=True,
    )

    with response:

        if response.status_code == 404:
            return None

        if response.status_code == 400:
            try:
                error = response.json()
            except ValueError:
                error = {}

            if (
                isinstance(error, dict)
                and str(error.get("statusCode")) == "404"
            ):
                return None

        if response.status_code != 200:
            raise StorageError("Unable to retrieve image.")

        buffer = BytesIO()

        try:
            for chunk in response.iter_content(
                chunk_size=65536
            ):
                buffer.write(chunk)

                if buffer.tell() > 10 * 1024 * 1024:
                    raise StorageError(
                        "Stored image exceeds size limit."
                    )

        except requests.RequestException:
            raise StorageError(
                "Image download failed."
            ) from None

        buffer.seek(0)

        return buffer


def delete_image(namespace, filename):

    key = object_key(namespace, filename)

    if key is None:
        return False

    response = storage_request(
        "DELETE",
        f"object/{bucket_name()}",
        json={"prefixes": [key]},
    )

    if not 200 <= response.status_code < 300:
        raise StorageError("Unable to delete image.")

    try:
        deleted = response.json()
    except ValueError:
        raise StorageError(
            "Invalid storage deletion response."
        ) from None

    if not isinstance(deleted, list):
        raise StorageError(
            "Invalid storage deletion response."
        )

    if not deleted:
        return False

    if not any(
        isinstance(item, dict)
        and item.get("name") == key
        for item in deleted
    ):
        raise StorageError(
            "Storage deletion could not be confirmed."
        )

    return True
