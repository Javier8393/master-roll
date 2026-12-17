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


def test_reset_refused_without_demo_mode_even_with_debug(db, settings):
    settings.DEMO_MODE = False
    settings.DEBUG = True  # a development database may hold real accounts
    with pytest.raises(CommandError):
        call_command("seed_demo", reset=True, verbosity=0)
    settings.DEMO_MODE = True
    call_command("seed_demo", reset=True, verbosity=0)
    assert Character.objects.filter(name="Elandra Vientoalto").exists()


def test_real_account_with_a_demo_username_is_never_taken_over(demo, settings):
    settings.DEMO_MODE = True
    # The session already holds the demo: move the demo «admin» out of the way
    # so a real account can own that username, as on a development database.
    User.objects.filter(username="admin").update(username="admin-demo-anterior", email="anterior@demo.local")
    boss = User.objects.create_superuser(username="admin", email="boss@company.io", password="una-clave-real-larga")
    call_command("seed_demo", verbosity=0)
    Campaign.objects.create(name="Campaña real", master=boss)
    call_command("seed_demo", reset=True, verbosity=0)
    boss.refresh_from_db()
    assert boss.email == "boss@company.io" and boss.is_superuser and boss.check_password("una-clave-real-larga")
    assert Campaign.objects.filter(name="Campaña real", master=boss).exists()
    assert not User.objects.filter(email="admin@demo.local").exists()
    assert User.objects.filter(username="jugadora", email="jugadora@demo.local").exists()


def test_recreating_a_closed_sample_campaign_does_not_change_existing_characters(demo, settings):
    settings.DEMO_MODE = True
    from characters.models import Character as C
    before = {c.name: (c.level, c.experience, c.current_hp) for c in C.objects.all()}
    Campaign.objects.filter(name="La cripta de Valdren").update(is_active=False)
    call_command("seed_demo", verbosity=0)
    call_command("seed_demo", verbosity=0)
    after = {c.name: (c.level, c.experience, c.current_hp) for c in C.objects.all()}
    assert after == before


def test_reset_survives_stats_renamed_by_an_admin(demo, settings):
    settings.DEMO_MODE = True
    Stat.objects.filter(code="strength").update(name="Potencia")
    Stat.objects.filter(code="luck").update(name="Fuerza")
    call_command("seed_demo", reset=True, verbosity=0)
    assert Stat.objects.get(code="strength").name == "Fuerza"
    assert Stat.objects.get(code="luck").name == "Suerte"
