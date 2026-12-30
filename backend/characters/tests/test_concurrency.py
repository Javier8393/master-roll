"""Concurrent requests must not break the character rules (audit MR-02)."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from characters.models import Character
from characters.serializers import CharacterSerializer
from game.models import Specialization, Stat

pytestmark = pytest.mark.django_db(transaction=True)


def test_concurrent_choices_only_unlock_one_path(demo_tx, concurrently):
    mage = Character.objects.get(name="Elandra Vientoalto")
    mage.level = 5
    mage.save()
    user = mage.user
    options = list(Specialization.objects.filter(job=mage.job).values_list("pk", flat=True))

    def choose(i):
        client = APIClient()
        client.force_authenticate(user)
        return client.post(f"/api/v1/characters/{mage.id}/specialize/", {"specialization": options[i]}).status_code

    assert sorted(concurrently(choose, 2)) == [200, 400]


def test_concurrent_spend_points_cannot_overspend(demo_tx, concurrently):
    elandra = Character.objects.get(name="Elandra Vientoalto")  # level 2 after the seed: 5 points free
    stats = list(Stat.objects.values_list("id", flat=True))
    jugadora = get_user_model().objects.get(username="jugadora")

    def spend(i):
        client = APIClient()
        client.force_authenticate(jugadora)
        payload = {"allocations": [{"stat": stats[i], "value": 5}]}
        return client.post(f"/api/v1/characters/{elandra.id}/spend-points/", payload, format="json").status_code

    statuses = concurrently(spend, len(stats))
    assert sorted(statuses) == [200] + [400] * (len(stats) - 1), statuses
    elandra = Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=elandra.pk)
    assert CharacterSerializer(elandra, context={}).data["stat_points_available"] == 0
