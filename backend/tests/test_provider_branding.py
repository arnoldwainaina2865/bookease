from io import BytesIO
from pathlib import Path

import pytest
from PIL import Image

from app.extensions import db
from app.models import Provider


def make_image(size=(1200, 800)):
    buffer = BytesIO()

    Image.new(
        "RGB",
        size,
        (35, 78, 61)
    ).save(buffer, format="PNG")

    buffer.seek(0)

    return buffer


def upload(client, headers, kind, image=None):
    return client.post(
        f"/api/provider/branding/{kind}",
        headers=headers,
        data={
            "image": (
                image if image is not None else make_image(),
                "business.png"
            )
        },
        content_type="multipart/form-data"
    )


@pytest.mark.parametrize("kind", ["logo", "cover"])
def test_upload_and_retrieve(
    app, client, provider, provider_headers, kind
):
    response = upload(
        client, provider_headers, kind
    )

    assert response.status_code == 200

    data = response.get_json()["provider"]

    assert data[f"{kind}_url"]

    private_response = client.get(
        data[f"{kind}_url"],
        headers=provider_headers
    )

    assert private_response.status_code == 200

    public_response = client.get(
        f"/api/services/providers/"
        f"{provider['provider_id']}/branding/{kind}"
    )

    assert public_response.status_code == 200
    assert public_response.mimetype == "image/webp"

    with Image.open(BytesIO(public_response.data)) as image:
        assert image.format == "WEBP"

        limit = (
            (512, 512)
            if kind == "logo"
            else (1600, 900)
        )

        assert image.width <= limit[0]
        assert image.height <= limit[1]


def test_replace_logo(
    app, client, provider_headers
):
    first = upload(
        client, provider_headers, "logo"
    )

    second = upload(
        client, provider_headers, "logo"
    )

    assert first.status_code == 200
    assert second.status_code == 200

    assert (
        first.get_json()["provider"]["logo_url"]
        != second.get_json()["provider"]["logo_url"]
    )

    directory = Path(
        app.config["BRANDING_UPLOAD_FOLDER"]
    )

    assert len(list(directory.glob("*.webp"))) == 1


@pytest.mark.parametrize("kind", ["logo", "cover"])
def test_remove_branding(
    app, client, provider, provider_headers, kind
):
    assert upload(
        client, provider_headers, kind
    ).status_code == 200

    response = client.delete(
        f"/api/provider/branding/{kind}",
        headers=provider_headers
    )

    assert response.status_code == 200

    assert (
        response.get_json()["provider"][f"{kind}_url"]
        is None
    )

    public_response = client.get(
        f"/api/services/providers/"
        f"{provider['provider_id']}/branding/{kind}"
    )

    assert public_response.status_code == 404

    directory = Path(
        app.config["BRANDING_UPLOAD_FOLDER"]
    )

    assert not list(directory.glob("*.webp"))


def test_customer_cannot_upload(
    client, customer_headers
):
    response = upload(
        client, customer_headers, "logo"
    )

    assert response.status_code == 403


def test_unauthenticated_upload(client):
    assert upload(
        client, {}, "logo"
    ).status_code == 401


def test_invalid_image(client, provider_headers):
    response = upload(
        client,
        provider_headers,
        "logo",
        BytesIO(b"This is not an image.")
    )

    assert response.status_code == 400


def test_invalid_image_type(client, provider_headers):
    assert upload(
        client, provider_headers, "invalid"
    ).status_code == 404


def test_missing_image(client, provider_headers):
    response = client.post(
        "/api/provider/branding/logo",
        headers=provider_headers
    )

    assert response.status_code == 400


def test_private_preview_requires_authentication(
    client, provider_headers
):
    assert upload(
        client, provider_headers, "logo"
    ).status_code == 200

    response = client.get(
        "/api/provider/branding/logo"
    )

    assert response.status_code == 401


def test_unavailable_business_image_hidden(
    app, client, provider, provider_headers
):
    assert upload(
        client, provider_headers, "logo"
    ).status_code == 200

    with app.app_context():
        business = db.session.get(
            Provider, provider["provider_id"]
        )

        business.is_available = False

        db.session.commit()

    response = client.get(
        f"/api/services/providers/"
        f"{provider['provider_id']}/branding/logo"
    )

    assert response.status_code == 404

    # The owner can still manage their photographs.
    response = client.get(
        "/api/provider/branding/logo",
        headers=provider_headers
    )

    assert response.status_code == 200


def test_public_profile_contains_branding(
    client, provider, provider_headers
):
    assert upload(
        client, provider_headers, "logo"
    ).status_code == 200

    response = client.get(
        f"/api/services/providers/{provider['provider_id']}"
    )

    assert response.status_code == 200

    data = response.get_json()["provider"]

    assert data["logo_url"]
    assert data["cover_url"] is None

    assert "logo_filename" not in data
    assert "cover_filename" not in data


def test_invalid_replacement_preserves_image(
    client, provider_headers
):
    original = upload(
        client, provider_headers, "logo"
    )

    assert original.status_code == 200

    response = upload(
        client,
        provider_headers,
        "logo",
        BytesIO(b"invalid replacement")
    )

    assert response.status_code == 400

    profile = client.get(
        "/api/provider/profile",
        headers=provider_headers
    ).get_json()["provider"]

    assert (
        profile["logo_url"]
        == original.get_json()["provider"]["logo_url"]
    )


def test_oversized_logo(client, provider_headers):
    response = upload(
        client,
        provider_headers,
        "logo",
        BytesIO(b"x" * (5 * 1024 * 1024 + 1))
    )

    assert response.status_code in (400, 413)