"""Concurrent requests must not break the campaign rules (audit MR-03)."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from campaigns.models import Campaign
from characters.models import Character

pytestmark = pytest.mark.django_db(transaction=True)


def _client(username):
    client = APIClient()
    client.force_authenticate(get_user_model().objects.get(username=username))
    return client


def test_concurrent_joins_do_not_exceed_capacity(demo_tx, concurrently):
    master = get_user_model().objects.get(username="master")
    campaign = Campaign.objects.create(name="Una plaza", master=master, max_characters=1)
    # Characters of three different players, so the requests do not share a client.
    characters = list(Character.objects.filter(user__username__in=["jugadora", "bruno", "carla"]).values_list("id", "user__username"))

    def join(i):
        character_id, owner = characters[i]
        return _client(owner).post(f"/api/v1/campaigns/{campaign.id}/join/", {"character": character_id}, format="json").status_code

    statuses = concurrently(join, len(characters))
    assert sorted(statuses) == [204] + [400] * (len(characters) - 1), statuses
    assert campaign.character_links.count() == 1


def test_concurrent_duplicate_joins_return_400_not_500(demo_tx, concurrently):
    master = get_user_model().objects.get(username="master")
    campaign = Campaign.objects.create(name="Duplicados", master=master, max_characters=12)
    mira = Character.objects.get(name="Mira Piesligeros")

    def join(_):
        res = _client("jugadora").post(f"/api/v1/campaigns/{campaign.id}/join/", {"character": mira.id}, format="json")
        return res.status_code, res.headers.get("Content-Type", "")

    results = concurrently(join, 6)
    assert sorted(code for code, _ in results) == [204] + [400] * 5, results
    assert all(ctype.startswith("application/json") for code, ctype in results if code != 204)
    assert campaign.character_links.count() == 1
