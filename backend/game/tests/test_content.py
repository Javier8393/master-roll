import pytest

from game.models import Race, Stat

pytestmark = pytest.mark.django_db


def test_players_read_only_active_playable_content(demo, client_for):
    client = client_for("jugadora")
    races = client.get("/api/v1/races/").data
    assert "Dragón antiguo" not in [r["name"] for r in races]
    assert client.post("/api/v1/stats/", {"name": "Mana", "code": "mana"}, format="json").status_code == 403


def test_admin_creates_race_with_modifiers(demo, client_for):
    stats = {s.code: s.id for s in Stat.objects.all()}
    data = {"name": "Gnomo", "description": "Inventores.", "modifiers": [{"stat": stats["intelligence"], "value": 2}, {"stat": stats["strength"], "value": -1}]}
    res = client_for("admin").post("/api/v1/races/", data, format="json")
    assert res.status_code == 201, res.data
    assert sorted(m["value"] for m in res.data["modifiers"]) == [-1, 2]


def test_duplicate_modifier_is_rejected(demo, client_for):
    strength = Stat.objects.get(code="strength").id
    data = {"name": "Gnomo", "modifiers": [{"stat": strength, "value": 1}, {"stat": strength, "value": 2}]}
    assert client_for("admin").post("/api/v1/races/", data, format="json").status_code == 400


def test_inactive_stat_cannot_be_used_in_new_content(demo, client_for):
    luck = Stat.objects.get(code="luck")
    luck.is_active = False
    luck.save()
    data = {"name": "Gnomo", "modifiers": [{"stat": luck.id, "value": 1}]}
    assert client_for("admin").post("/api/v1/races/", data, format="json").status_code == 400


def test_race_in_use_cannot_be_deleted(demo, client_for):
    elf = Race.objects.get(name="Elfo")
    assert client_for("admin").delete(f"/api/v1/races/{elf.id}/").status_code == 409


def test_deactivated_stat_stays_visible_in_existing_characters(demo, client_for):
    luck = Stat.objects.get(code="luck")
    luck.is_active = False
    luck.save()
    from characters.models import Character

    mira = Character.objects.get(name="Mira Piesligeros")
    stats = client_for("jugadora").get(f"/api/v1/characters/{mira.id}/").data["stats"]
    assert "luck" in [s["code"] for s in stats]


def test_stat_code_cannot_change_because_rules_depend_on_it(demo, client_for):
    endurance = Stat.objects.get(code="endurance")
    admin = client_for("admin")
    res = admin.patch(f"/api/v1/stats/{endurance.id}/", {"code": "resistencia"}, format="json")
    assert res.status_code == 400
    assert "code" in res.data["fields"]
    assert admin.patch(f"/api/v1/stats/{endurance.id}/", {"name": "Aguante"}, format="json").status_code == 200


def test_stat_names_are_unique(demo, client_for):
    res = client_for("admin").post("/api/v1/stats/", {"name": "Fuerza", "code": "fuerza2"}, format="json")
    assert res.status_code == 400
    assert "name" in res.data["fields"]
