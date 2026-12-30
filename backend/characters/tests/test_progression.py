import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import Client

from campaigns.models import Campaign, CampaignEvent
from characters import rules
from characters.models import Character
from game.models import Ability, Job, Specialization, Stat

pytestmark = pytest.mark.django_db


def test_catalog_is_complete_and_preserves_edits(demo, client_for):
    assert Ability.objects.count() == 68
    assert Specialization.objects.count() == 12
    jobs = {j["name"]: j for j in client_for("jugadora").get("/api/v1/jobs/").data}
    assert [a["name"] for a in jobs["Guerrero"]["abilities"]] == ["Golpe poderoso", "Constitución de hierro", "Provocación"]
    assert jobs["Mago"]["abilities"][0]["name"] == "Misil mágico"
    assert {s["name"] for s in jobs["Mago"]["specializations"]} == {f"Mago de {e}" for e in ("fuego", "hielo", "tierra", "viento")}
    for job in jobs.values():
        assert [a["level"] for a in job["abilities"]] == [1, 2, 4]
        assert len(job["specializations"]) == (4 if job["name"] == "Mago" else 2)
        for branch in job["specializations"]:
            assert [a["level"] for a in branch["abilities"]] == [5, 7, 8, 10]
            assert branch["abilities"][-1]["kind"] == "ultimate"
    Ability.objects.filter(name="Misil mágico").update(description="Personalizada")
    users = get_user_model().objects.count()
    call_command("seed_catalog")
    assert get_user_model().objects.count() == users
    assert Ability.objects.get(name="Misil mágico").description == "Personalizada"
    assert Ability.objects.count() == 68


def test_specialization_permissions_and_late_choice(demo, client_for):
    mage = Character.objects.get(name="Elandra Vientoalto")
    path = f"/api/v1/characters/{mage.pk}/"
    player = client_for("jugadora")
    fire = Specialization.objects.get(name="Mago de fuego")
    choice = {"specialization": fire.pk}
    assert player.post(path + "specialize/", choice).status_code == 400
    assert player.patch(path, choice).status_code == 400
    mage.level = 8
    mage.save()
    assert client_for("admin").post(path + "specialize/", choice).status_code == 403
    assert client_for("master").post(path + "specialize/", choice).status_code == 403
    assert player.post(path + "specialize/", {"specialization": Specialization.objects.get(name="Guardián").pk}).status_code == 400
    before = player.get(path).data
    fire.is_active = False
    fire.save()
    assert player.post(path + "specialize/", choice).status_code == 400
    fire.is_active = True
    fire.save()
    res = player.post(path + "specialize/", choice)
    assert res.status_code == 200 and res.data["specialization_name"] == fire.name
    assert res.data["derived"]["magic"] == before["derived"]["magic"] + 10
    assert res.data["specializations"] == []
    skills = {a["name"]: a["unlocked"] for a in res.data["abilities"]}
    assert skills["Misil mágico"] and skills["Bola de fuego"] and not skills["Lluvia de meteoritos"]
    assert "Prisión de hielo" not in skills
    assert player.post(path + "specialize/", choice).status_code == 400
    fire.is_active = False
    fire.save()
    assert player.get(path).data["derived"] == res.data["derived"]


def test_cap_health_and_campaign_agree(demo, client_for):
    c = Character.objects.get(name="Grukka")
    campaign = Campaign.objects.get(name="Sal y acero")
    detail = f"/api/v1/campaigns/{campaign.pk}/"
    xp = f"{detail}characters/{c.pk}/experience/"
    sheet = f"/api/v1/characters/{c.pk}/"
    master, player = client_for("master"), client_for("carla")
    initial = player.get(sheet).data
    assert master.post(xp, {"amount": 40}).data["level"] == 2
    for _ in range(2):
        data = player.get(sheet).data
        assert data["max_hp"] == initial["max_hp"] + 20
        assert data["current_hp"] == initial["current_hp"] + 20
        assert next(s for s in data["stats"] if s["code"] == "endurance")["passive"] == 2
    assert master.post(xp, {"amount": 10000}).data == {"id": c.pk, "level": 10, "experience": 0}
    assert CampaignEvent.objects.filter(character=c, message="Grukka gana 4400 XP").exists()
    count = campaign.events.count()
    assert master.post(xp, {"amount": 1}).status_code == 400
    assert campaign.events.count() == count
    branch = Specialization.objects.get(name="Guardián")
    data = player.post(sheet + "specialize/", {"specialization": branch.pk}).data
    assert data["stat_points_available"] == 45 and data["xp_to_next_level"] == 0
    assert all(a["unlocked"] for a in data["abilities"])
    assert data["max_hp"] == initial["max_hp"] + 70
    participant = next(p for p in master.get(detail).data["participants"] if p["id"] == c.pk)
    for field in ("current_hp", "max_hp", "xp_to_next_level", "specialization_name"):
        assert participant[field] == data[field]


def test_admin_configures_a_new_path_and_passive(demo):
    client = Client()
    url = "/admin/game/specialization/add/"
    client.force_login(get_user_model().objects.get(username="master"))
    assert client.get(url).status_code == 302
    client.force_login(get_user_model().objects.get(username="admin"))
    fields = {
        "name": "Caballero", "description": "Aliado defensivo.", "is_active": "on", "job": Job.objects.get(name="Guerrero").pk,
        "abilities-TOTAL_FORMS": "1", "abilities-INITIAL_FORMS": "0", "abilities-0-kind": "passive", "abilities-0-name": "Vigor",
        "abilities-0-level": "5", "abilities-0-stat": Stat.objects.get(code="endurance").pk, "abilities-0-bonus": "2",
        "abilities-0-description": "Vigor mejorado.", "abilities-0-is_active": "on",
    }
    assert client.post(url, fields).status_code == 302
    assert Ability.objects.get(specialization__name="Caballero").bonus == 2
    fields["job"] = Job.objects.get(name="Mago").pk
    assert client.post(url, fields).status_code == 200
    assert fields["job"] != Specialization.objects.get(name="Caballero").job_id
    assert not Specialization.objects.filter(name="Caballero", job__name="Mago").exists()


def test_catalog_constraints(demo):
    mage = Job.objects.get(name="Mago")
    isolated = Job.objects.create(name="Bardo")
    isolated.specializations.create(name="Poeta")
    assert not isolated.available_branches()
    skill = Ability.objects.get(name="Misil mágico")
    skill.stat = Stat.objects.get(code="luck")
    skill.bonus = 1
    with pytest.raises(ValidationError):
        skill.full_clean()
    skill = Ability.objects.get(name="Ascuas vivas")
    skill.level = 4
    with pytest.raises(ValidationError):
        skill.full_clean()
    skill.level = 5
    skill.job = mage
    with pytest.raises(ValidationError):
        skill.full_clean()


def test_derived_and_levels():
    values = {"strength": 10, "endurance": 10, "dexterity": 9, "agility": 10, "luck": 0}
    lines = [rules.StatLine(i, code, code, value, 0, 0) for i, (code, value) in enumerate(values.items())]
    assert rules.derived_stats(lines) == {"melee": 25, "ranged": 23, "magic": 5, "defense": 10, "reduction": 40, "initiative": 14, "dodge": 29}
    lines.append(rules.StatLine(9, "luck", "Suerte", 50, 0, 0))
    assert rules.derived_stats(lines)["dodge"] == 60
    assert rules.apply_experience(1, 0, 4500) == (10, 0, 9)
    assert rules.apply_experience(10, 0, 100) == (10, 0, 0)
    assert rules.total_points(10) == 55
    assert rules.remaining_xp(1, 0) == 4500
