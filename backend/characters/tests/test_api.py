import pytest

from characters.models import Character
from game.models import Job, Race, Stat

pytestmark = pytest.mark.django_db


def payload(**overrides):
    stats = {s.code: s.id for s in Stat.objects.all()}
    data = {
        "name": "Nyra", "gender": "female", "age": 25,
        "race": Race.objects.get(name="Enano").id, "job": Job.objects.get(name="Guerrero").id,
        "allocations": [{"stat": stats["endurance"], "value": 4}, {"stat": stats["strength"], "value": 6}],
    }
    data.update(overrides)
    return data


def test_requires_authentication(demo, anon):
    assert anon.get("/api/v1/characters/").status_code == 401


def test_create_character_calculates_stats_and_hp(demo, client_for):
    res = client_for("jugadora").post("/api/v1/characters/", payload(), format="json")
    assert res.status_code == 201, res.data
    body = res.data
    endurance = next(s for s in body["stats"] if s["code"] == "endurance")
    # Dwarf +3, Warrior +2, allocated 4.
    assert endurance == {**endurance, "race": 3, "job": 2, "allocated": 4, "total": 9}
    assert body["max_hp"] == 90 and body["current_hp"] == 90
    assert body["level"] == 1 and body["experience"] == 0
    assert body["stat_points_available"] == 0


def test_cannot_spend_more_than_starting_points(demo, client_for):
    stats = Stat.objects.get(code="strength").id
    res = client_for("jugadora").post("/api/v1/characters/", payload(allocations=[{"stat": stats, "value": 11}]), format="json")
    assert res.status_code == 400
    assert "allocations" in res.data["fields"]


def test_rejects_non_playable_race_and_invalid_age(demo, client_for):
    dragon = Race.objects.get(playable=False).id
    res = client_for("jugadora").post("/api/v1/characters/", payload(race=dragon, age=0), format="json")
    assert res.status_code == 400
    assert {"race", "age"} <= set(res.data["fields"])


def test_players_only_list_and_see_their_own_characters(demo, client_for):
    client = client_for("jugadora")
    names = {c["name"] for c in client.get("/api/v1/characters/").data}
    assert names == {"Elandra Vientoalto", "Mira Piesligeros"}
    other = Character.objects.get(name="Grukka")
    assert client.get(f"/api/v1/characters/{other.id}/").status_code == 404


def test_master_can_read_characters_in_their_campaign_but_not_edit(demo, client_for):
    thorgar = Character.objects.get(name="Thorgar Martillo de Hierro")
    master = client_for("master")
    assert master.get(f"/api/v1/characters/{thorgar.id}/").status_code == 200
    assert master.patch(f"/api/v1/characters/{thorgar.id}/", {"name": "Hack"}, format="json").status_code == 403


def test_race_and_job_cannot_change_after_creation(demo, client_for):
    elandra = Character.objects.get(name="Elandra Vientoalto")
    res = client_for("jugadora").patch(f"/api/v1/characters/{elandra.id}/", {"job": Job.objects.get(name="Guerrero").id}, format="json")
    assert res.status_code == 400


def test_spend_points_after_level_up_and_hp_grows(demo, client_for):
    elandra = Character.objects.get(name="Elandra Vientoalto")  # level 2 after the seed: 5 points free
    client = client_for("jugadora")
    before = client.get(f"/api/v1/characters/{elandra.id}/").data
    assert before["stat_points_available"] == 5
    endurance = Stat.objects.get(code="endurance").id
    res = client.post(f"/api/v1/characters/{elandra.id}/spend-points/", {"allocations": [{"stat": endurance, "value": 2}]}, format="json")
    assert res.status_code == 200, res.data
    assert res.data["stat_points_available"] == 3
    assert res.data["max_hp"] == before["max_hp"] + 20
    assert res.data["current_hp"] == before["current_hp"] + 20
    too_many = client.post(f"/api/v1/characters/{elandra.id}/spend-points/", {"allocations": [{"stat": endurance, "value": 4}]}, format="json")
    assert too_many.status_code == 400


def test_delete_only_deactivates(demo, client_for):
    mira = Character.objects.get(name="Mira Piesligeros")
    assert client_for("jugadora").delete(f"/api/v1/characters/{mira.id}/").status_code == 204
    mira.refresh_from_db()
    assert mira.is_active is False
    assert not mira.campaign_links.exists()


def test_current_hp_never_exceeds_max_hp(demo, client_for):
    from game.models import RaceStatModifier

    grukka = Character.objects.get(name="Grukka")  # Orc: endurance +1
    client = client_for("carla")
    before = client.get(f"/api/v1/characters/{grukka.id}/").data
    assert before["current_hp"] == before["max_hp"]
    RaceStatModifier.objects.filter(race__name="Orco", stat__code="endurance").update(value=-5)
    after = client.get(f"/api/v1/characters/{grukka.id}/").data
    assert after["max_hp"] < before["max_hp"]
    assert after["current_hp"] == after["max_hp"]


def test_owner_edits_identity(demo, client_for):
    mira = Character.objects.get(name="Mira Piesligeros")
    res = client_for("jugadora").patch(f"/api/v1/characters/{mira.id}/", {"name": "Mira la Rápida", "age": 28, "gender": "female"}, format="json")
    assert res.status_code == 200, res.data
    assert (res.data["name"], res.data["age"]) == ("Mira la Rápida", 28)


def test_non_playable_race_error_is_readable(demo, client_for):
    dragon = Race.objects.get(playable=False).id
    res = client_for("admin").post("/api/v1/characters/", payload(race=dragon), format="json")
    assert res.status_code == 400
    assert res.data["fields"]["race"] == ["Esta raza no está disponible para personajes."]
