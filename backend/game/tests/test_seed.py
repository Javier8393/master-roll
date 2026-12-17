"""``seed_demo`` only manages demo data (audit MR-05)."""

import pytest
from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command

from campaigns.models import Campaign
from characters.models import Character
from game.models import Job, Race, Stat

pytestmark = pytest.mark.django_db
User = get_user_model()


def test_reseeding_keeps_data_of_real_users(demo):
    real = User.objects.create_user("realuser", "real@example.com", "una-clave-larga-42", is_master=True)
    elf, mage = Race.objects.get(name="Elfo"), Job.objects.get(name="Mago")
    character = Character.objects.create(user=real, name="Real", gender="male", age=30, race=elf, job=mage)
    campaign = Campaign.objects.create(name="Mesa real", master=real)
    homebrew = Stat.objects.create(name="Cordura", code="sanity")
    demo_ids = dict(User.objects.filter(username__in=["jugadora", "master", "admin"]).values_list("username", "id"))

    call_command("seed_demo", force=True, verbosity=0)

    assert Character.objects.filter(pk=character.pk).exists()
    assert Campaign.objects.filter(pk=campaign.pk).exists()
    assert Stat.objects.filter(pk=homebrew.pk).exists()
    # Demo accounts keep their ids, so open sessions stay valid.
    assert dict(User.objects.filter(username__in=demo_ids).values_list("username", "id")) == demo_ids


def test_reseeding_restores_demo_data(demo):
    Character.objects.filter(user__username="jugadora").delete()
    Character.objects.create(user=User.objects.get(username="jugadora"), name="Basura", gender="male", age=3,
                             race=Race.objects.get(name="Elfo"), job=Job.objects.get(name="Mago"))
    call_command("seed_demo", force=True, verbosity=0)
    names = set(Character.objects.filter(user__username="jugadora").values_list("name", flat=True))
    assert names == {"Elandra Vientoalto", "Mira Piesligeros"}
    assert Character.objects.count() == 7 and Campaign.objects.count() == 3


def test_reset_flag_is_explicit(demo):
    real = User.objects.create_user("realuser", "real@example.com", "una-clave-larga-42")
    Character.objects.create(user=real, name="Real", gender="male", age=30, race=Race.objects.get(name="Elfo"), job=Job.objects.get(name="Mago"))
    call_command("seed_demo", force=True, reset=True, verbosity=0)
    assert not Character.objects.filter(user=real).exists()
    assert User.objects.filter(pk=real.pk).exists()  # accounts are never deleted


def test_refuses_to_run_outside_demo_mode(db, settings):
    settings.DEMO_MODE = False
    with pytest.raises(CommandError):
        call_command("seed_demo", verbosity=0)
