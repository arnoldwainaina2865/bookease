import pytest


PROFILE_URL = "/api/provider/profile"


def test_provider_can_save_coordinates(client, provider_headers):
    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": -1.2676,
            "longitude": 36.8108,
        },
    )

    assert response.status_code == 200

    profile = response.get_json()["provider"]

    assert profile["latitude"] == -1.2676
    assert profile["longitude"] == 36.8108

    response = client.get(
        PROFILE_URL,
        headers=provider_headers,
    )

    assert response.status_code == 200

    profile = response.get_json()["provider"]

    assert profile["latitude"] == -1.2676
    assert profile["longitude"] == 36.8108


@pytest.mark.parametrize("payload", [
    {"latitude": -1.2},
    {"longitude": 36.8},
    {"latitude": None, "longitude": 36.8},
    {"latitude": -1.2, "longitude": None},
    {"latitude": 91, "longitude": 36.8},
    {"latitude": -91, "longitude": 36.8},
    {"latitude": -1.2, "longitude": 181},
    {"latitude": -1.2, "longitude": -181},
    {"latitude": True, "longitude": 36.8},
    {"latitude": -1.2, "longitude": False},
    {"latitude": "-1.2", "longitude": 36.8},
    {"latitude": -1.2, "longitude": "36.8"},
    {"latitude": [], "longitude": 36.8},
    {"latitude": {}, "longitude": 36.8},
    {"latitude": float("nan"), "longitude": 36.8},
    {"latitude": -1.2, "longitude": float("inf")},
])
def test_invalid_coordinates(
    client, provider_headers, payload
):
    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json=payload,
    )

    assert response.status_code == 400


def test_provider_can_remove_coordinates(
    client, provider_headers
):
    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": -1.2,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 200

    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": None,
            "longitude": None,
        },
    )

    assert response.status_code == 200

    profile = response.get_json()["provider"]

    assert profile["latitude"] is None
    assert profile["longitude"] is None


def test_customer_cannot_update_provider_location(
    client, customer_headers
):
    response = client.put(
        PROFILE_URL,
        headers=customer_headers,
        json={
            "latitude": -1.2,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 403


def test_unauthenticated_location_update(client):
    response = client.put(
        PROFILE_URL,
        json={
            "latitude": -1.2,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 401


def test_coordinates_visible_on_public_profile(
    client, provider_headers, provider
):
    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": -1.2,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 200

    provider_id = provider["provider_id"]

    response = client.get(
        f"/api/services/providers/{provider_id}"
    )

    assert response.status_code == 200

    profile = response.get_json()["provider"]

    assert profile["latitude"] == -1.2
    assert profile["longitude"] == 36.8

    assert "user_id" not in profile
    assert "business_phone" not in profile


def test_invalid_update_preserves_saved_coordinates(
    client, provider_headers
):
    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": -1.2,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 200

    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": 100,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 400

    response = client.get(
        PROFILE_URL,
        headers=provider_headers,
    )

    profile = response.get_json()["provider"]

    assert profile["latitude"] == -1.2
    assert profile["longitude"] == 36.8


def test_text_update_preserves_coordinates(
    client, provider_headers
):
    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={
            "latitude": -1.2,
            "longitude": 36.8,
        },
    )

    assert response.status_code == 200

    response = client.put(
        PROFILE_URL,
        headers=provider_headers,
        json={"description": "Updated business description"},
    )

    assert response.status_code == 200

    profile = response.get_json()["provider"]

    assert profile["latitude"] == -1.2
    assert profile["longitude"] == 36.8
