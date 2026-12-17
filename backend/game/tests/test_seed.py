"""``seed_demo`` contract (audit MR-05 and launcher).

* Without ``--reset`` (run on every start): only creates what is missing and
  never deletes or overwrites existing rows.
* With ``--reset``: wipes and reloads the demo data (demo accounts and
  what they own); data of other accounts is never touched.
"""

import pytest
from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command

from campaigns.models import Campaign
from characters.models import Character
from game.models import Job, Race, Stat

pytestmark = pytest.mark.django_db
User = get_user_model()


def _character(user, name):
    return Character.objects.create(user=user, name=name, gender="male", age=30,
                                    race=Race.objects.get(name="Elfo"), job=Job.objects.get(name="Mago"))


def test_second_run_without_reset_keeps_rows_created_in_between(demo):
    jugadora = User.objects.get(username="jugadora")
    visitor_character = _character(jugadora, "Creado por una visita")
    visitor_campaign = Campaign.objects.create(name="Mesa de una visita", master=User.objects.get(username="master"))
    elandra = Character.objects.get(name="Elandra Vientoalto")
    elandra.current_hp = 3
    elandra.save()
    Stat.objects.filter(code="luck").update(name="Fortuna")

    call_command("seed_demo", force=True, verbosity=0)

    assert Character.objects.filter(pk=visitor_character.pk).exists()
    assert Campaign.objects.filter(pk=visitor_campaign.pk).exists()
    elandra.refresh_from_db()
    assert elandra.current_hp == 3  # existing rows are not overwritten
    assert Stat.objects.get(code="luck").name == "Fortuna"
    assert Character.objects.filter(name="Elandra Vientoalto").count() == 1  # nothing duplicated
    assert Campaign.objects.filter(name="La cripta de Valdren").count() == 1


def test_run_without_reset_creates_what_is_missing(demo):
    Character.objects.filter(name="Grukka").delete()
    Stat.objects.create(name="Cordura", code="sanity")
    call_command("seed_demo", force=True, verbosity=0)
    assert Character.objects.filter(name="Grukka", user__username="carla").exists()
    assert Stat.objects.filter(code="sanity").exists()


def test_reset_reloads_demo_data_and_keeps_real_users_data(demo):
    real = User.objects.create_user("realuser", "real@example.com", "una-clave-larga-42", is_master=True)
    real_character = _character(real, "Real")
    real_campaign = Campaign.objects.create(name="Mesa real", master=real)
    _character(User.objects.get(username="jugadora"), "Basura de la demo")
    demo_ids = dict(User.objects.filter(username__in=["jugadora", "master", "admin"]).values_list("username", "id"))
    User.objects.filter(username="admin").update(is_superuser=True)

    call_command("seed_demo", force=True, reset=True, verbosity=0)

    names = set(Character.objects.filter(user__username="jugadora").values_list("name", flat=True))
    assert names == {"Elandra Vientoalto", "Mira Piesligeros"}
    assert Character.objects.filter(pk=real_character.pk).exists()
    assert Campaign.objects.filter(pk=real_campaign.pk).exists()
    # Demo accounts keep their ids, so open sessions stay valid.
    assert dict(User.objects.filter(username__in=demo_ids).values_list("username", "id")) == demo_ids
    admin = User.objects.get(username="admin")
    assert admin.is_staff and not admin.is_superuser  # public password: never a superuser


def test_refuses_to_run_outside_demo_mode(db, settings):
    settings.DEMO_MODE = False
    with pytest.raises(CommandError):
        call_command("seed_demo", verbosity=0)


def test_reset_refused_unless_demo_mode_or_debug(db, settings):
    settings.DEMO_MODE = False
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("seed_demo", reset=True, verbosity=0)
    settings.DEBUG = True
    call_command("seed_demo", reset=True, verbosity=0)
    assert Character.objects.filter(name="Elandra Vientoalto").exists()
