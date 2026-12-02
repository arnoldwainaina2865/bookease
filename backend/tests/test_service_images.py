
from io import BytesIO

import pytest
from PIL import Image


@pytest.fixture
def service_id(client, provider_headers):
    response = client.post(
        "/api/provider/services",
        headers=provider_headers,
        json={
            "name": "Photograph test service",
            "description": "Service image testing",
            "price": 500,
            "duration_minutes": 30
        }
    )

    assert response.status_code == 201
    return response.get_json()["service"]["id"]


def make_image(color="green", size=(1600, 1200)):
    buffer = BytesIO()

    Image.new("RGB", size, color).save(
        buffer,
        format="PNG"
    )

    buffer.seek(0)

    return {
        "image": (buffer, "service.png")
    }


def upload_image(client, headers, service_id, color="green"):
    return client.post(
        f"/api/provider/services/{service_id}/image",
        headers=headers,
        data=make_image(color),
        content_type="multipart/form-data"
    )


def test_upload_and_public_image(
    client, provider_headers, service_id
):
    response = upload_image(
        client, provider_headers, service_id
    )

    assert response.status_code == 200

    service = response.get_json()["service"]

    assert service["image_url"]

    public = client.get(
        f"/api/services/{service_id}/image"
    )

    assert public.status_code == 200
    assert public.mimetype == "image/webp"

    with Image.open(BytesIO(public.data)) as image:
        assert image.format == "WEBP"
        assert image.width <= 1200
        assert image.height <= 900


def test_replace_image(
    client, provider_headers, service_id
):
    first = upload_image(
        client, provider_headers, service_id
    )

    second = upload_image(
        client, provider_headers, service_id, "blue"
    )

    assert first.status_code == 200
    assert second.status_code == 200

    assert (
        first.get_json()["service"]["image_url"]
        != second.get_json()["service"]["image_url"]
    )


def test_remove_image(
    client, provider_headers, service_id
):
    assert upload_image(
        client, provider_headers, service_id
    ).status_code == 200

    response = client.delete(
        f"/api/provider/services/{service_id}/image",
        headers=provider_headers
    )

    assert response.status_code == 200
    assert response.get_json()["service"]["image_url"] is None

    assert client.get(
        f"/api/services/{service_id}/image"
    ).status_code == 404


def test_private_image_requires_authentication(
    client, provider_headers, service_id
):
    assert upload_image(
        client, provider_headers, service_id
    ).status_code == 200

    url = f"/api/provider/services/{service_id}/image"

    assert client.get(url).status_code == 401

    assert client.get(
        url,
        headers=provider_headers
    ).status_code == 200


def test_customer_cannot_upload(
    client, customer_headers, service_id
):
    response = upload_image(
        client, customer_headers, service_id
    )

    assert response.status_code == 403


def test_unauthenticated_upload(client, service_id):
    response = upload_image(
        client, {}, service_id
    )

    assert response.status_code == 401


def test_invalid_image_preserves_existing_image(
    client, provider_headers, service_id
):
    original = upload_image(
        client, provider_headers, service_id
    )

    assert original.status_code == 200

    response = client.post(
        f"/api/provider/services/{service_id}/image",
        headers=provider_headers,
        data={
            "image": (
                BytesIO(b"invalid image"),
                "invalid.png"
            )
        },
        content_type="multipart/form-data"
    )

    assert response.status_code == 400

    public = client.get(
        f"/api/services/{service_id}"
    )

    assert public.status_code == 200

    original_version = (
        original.get_json()["service"]["image_url"]
        .split("?v=")[1]
    )

    assert public.get_json()["service"][
        "image_url"
    ].endswith(original_version)


def test_missing_image(
    client, provider_headers, service_id
):
    response = client.post(
        f"/api/provider/services/{service_id}/image",
        headers=provider_headers,
        data={},
        content_type="multipart/form-data"
    )

    assert response.status_code == 400


def test_inactive_service_image_hidden(
    client, provider_headers, service_id
):
    assert upload_image(
        client, provider_headers, service_id
    ).status_code == 200

    response = client.put(
        f"/api/provider/services/{service_id}",
        headers=provider_headers,
        json={"is_active": False}
    )

    assert response.status_code == 200

    assert client.get(
        f"/api/services/{service_id}/image"
    ).status_code == 404

    assert client.get(
        f"/api/provider/services/{service_id}/image",
        headers=provider_headers
    ).status_code == 200


def test_public_service_contains_image_url(
    client, provider_headers, service_id
):
    assert upload_image(
        client, provider_headers, service_id
    ).status_code == 200

    response = client.get(
        f"/api/services/{service_id}"
    )

    assert response.status_code == 200

    image_url = response.get_json()["service"]["image_url"]

    assert image_url.startswith(
        f"/api/services/{service_id}/image"
    )


def test_oversized_image(
    client, provider_headers, service_id
):
    response = client.post(
        f"/api/provider/services/{service_id}/image",
        headers=provider_headers,
        data={
            "image": (
                BytesIO(b"x" * (6 * 1024 * 1024)),
                "large.png"
            )
        },
        content_type="multipart/form-data"
    )

    assert response.status_code == 413
