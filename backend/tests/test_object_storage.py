from unittest.mock import patch, MagicMock
from uuid import uuid4

import pytest

from app.services.object_storage_service import (
    StorageError,
    object_key,
    upload_image,
    download_image,
    delete_image,
)


@pytest.fixture
def storage_app(app):

    app.config.update(
        STORAGE_BACKEND="supabase",
        SUPABASE_URL="https://storage.example",
        SUPABASE_SERVICE_ROLE_KEY="test-key",
        SUPABASE_STORAGE_BUCKET="bookease-images",
    )

    with app.app_context():
        yield app


def test_valid_object_key():

    filename = f"{uuid4().hex}.webp"

    assert object_key(
        "avatars", filename
    ) == f"avatars/{filename}"


@pytest.mark.parametrize(
    "filename",
    [
        "../secret.webp",
        "photo.png",
        "/etc/passwd",
        None,
        "",
    ]
)
def test_invalid_object_key(filename):

    assert object_key(
        "avatars", filename
    ) is None


def test_invalid_namespace():

    with pytest.raises(StorageError):
        object_key(
            "../private",
            f"{uuid4().hex}.webp"
        )


@patch("app.services.object_storage_service.requests.request")
def test_upload(mock_request, storage_app):

    mock_request.return_value.status_code = 200

    filename = f"{uuid4().hex}.webp"

    upload_image("avatars", filename, b"image")

    args, kwargs = mock_request.call_args

    assert args[0] == "POST"
    assert args[1].endswith(f"/avatars/{filename}")
    assert kwargs["data"] == b"image"
    assert kwargs["headers"]["x-upsert"] == "false"
    assert kwargs["allow_redirects"] is False


@patch("app.services.object_storage_service.requests.request")
def test_upload_failure(mock_request, storage_app):

    mock_request.return_value.status_code = 500

    with pytest.raises(StorageError):
        upload_image(
            "branding",
            f"{uuid4().hex}.webp",
            b"image"
        )


@patch("app.services.object_storage_service.requests.request")
def test_download(mock_request, storage_app):

    response = MagicMock()
    response.status_code = 200
    response.iter_content.return_value = [b"image"]

    mock_request.return_value = response

    result = download_image(
        "avatars", f"{uuid4().hex}.webp"
    )

    assert result.read() == b"image"


@patch("app.services.object_storage_service.requests.request")
def test_missing_image(mock_request, storage_app):

    mock_request.return_value.status_code = 404

    assert download_image(
        "avatars", f"{uuid4().hex}.webp"
    ) is None


@patch("app.services.object_storage_service.requests.request")
def test_download_failure(mock_request, storage_app):

    mock_request.return_value.status_code = 503

    with pytest.raises(StorageError):
        download_image(
            "avatars", f"{uuid4().hex}.webp"
        )


@patch("app.services.object_storage_service.requests.request")
def test_delete(mock_request, storage_app):

    mock_request.return_value.status_code = 200

    filename = f"{uuid4().hex}.webp"

    assert delete_image("branding", filename)

    args, kwargs = mock_request.call_args

    assert args[0] == "DELETE"

    assert kwargs["json"] == {
        "prefixes": [f"branding/{filename}"]
    }


@patch("app.services.object_storage_service.requests.request")
def test_delete_failure(mock_request, storage_app):

    mock_request.return_value.status_code = 403

    with pytest.raises(StorageError):
        delete_image(
            "branding", f"{uuid4().hex}.webp"
        )
