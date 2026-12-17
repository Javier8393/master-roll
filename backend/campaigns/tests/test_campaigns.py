import pytest

from campaigns.models import Campaign, CampaignEvent
from characters.models import Character

pytestmark = pytest.mark.django_db


def test_only_masters_create_campaigns(demo, client_for):
    data = {"name": "Nueva campaña", "difficulty": "easy"}
    assert client_for("jugadora").post("/api/v1/campaigns/", data, format="json").status_code == 403
    res = client_for("master").post("/api/v1/campaigns/", data, format="json")
    assert res.status_code == 201 and res.data["master_name"] == "master"


def test_player_joins_and_leaves_with_own_character(demo, client_for):
    campaign = Campaign.objects.get(name="Torneo de Altoroble")
    mira = Character.objects.get(name="Mira Piesligeros")
    client = client_for("jugadora")
    assert client.post(f"/api/v1/campaigns/{campaign.id}/join/", {"character": mira.id}, format="json").status_code == 204
    assert client.post(f"/api/v1/campaigns/{campaign.id}/join/", {"character": mira.id}, format="json").status_code == 400
    detail = client.get(f"/api/v1/campaigns/{campaign.id}/").data
    assert [p["name"] for p in detail["participants"]] == ["Mira Piesligeros"]
    assert client.post(f"/api/v1/campaigns/{campaign.id}/leave/", {"character": mira.id}, format="json").status_code == 204


def test_cannot_join_with_someone_elses_character(demo, client_for):
    campaign = Campaign.objects.get(name="Torneo de Altoroble")
    grukka = Character.objects.get(name="Grukka")
    res = client_for("jugadora").post(f"/api/v1/campaigns/{campaign.id}/join/", {"character": grukka.id}, format="json")
    assert res.status_code == 400


def test_full_campaign_rejects_new_characters(demo, client_for):
    campaign = Campaign.objects.get(name="Sal y acero")
    campaign.max_characters = 2
    campaign.save()
    elandra = Character.objects.get(name="Elandra Vientoalto")
    res = client_for("jugadora").post(f"/api/v1/campaigns/{campaign.id}/join/", {"character": elandra.id}, format="json")
    assert res.status_code == 400


def test_master_panel_damage_and_heal_are_clamped(demo, client_for):
    campaign = Campaign.objects.get(name="La cripta de Valdren")
    kael = Character.objects.get(name="Kael Sombrafría")
    url = f"/api/v1/campaigns/{campaign.id}/characters/{kael.id}/hp/"
    master = client_for("master")
    assert master.post(url, {"kind": "damage", "amount": 9999}, format="json").data["current_hp"] == 0
    healed = master.post(url, {"kind": "heal", "amount": 9999}, format="json").data["current_hp"]
    detail = master.get(f"/api/v1/campaigns/{campaign.id}/").data
    max_hp = next(p["max_hp"] for p in detail["participants"] if p["id"] == kael.id)
    assert healed == max_hp
    assert detail["events"][0]["kind"] == "heal"


def test_experience_levels_up_and_logs_event(demo, client_for):
    campaign = Campaign.objects.get(name="La cripta de Valdren")
    hilda = Character.objects.get(name="Hilda la Serena")  # level 2, 50 XP after the seed
    res = client_for("master").post(f"/api/v1/campaigns/{campaign.id}/characters/{hilda.id}/experience/", {"amount": 150}, format="json")
    assert res.data == {"id": hilda.id, "level": 3, "experience": 0}
    assert CampaignEvent.objects.filter(campaign=campaign, kind="level_up", character=hilda).exists()


def test_only_the_campaign_master_uses_the_panel(demo, client_for):
    campaign = Campaign.objects.get(name="La cripta de Valdren")
    kael = Character.objects.get(name="Kael Sombrafría")
    url = f"/api/v1/campaigns/{campaign.id}/characters/{kael.id}/hp/"
    assert client_for("jugadora").post(url, {"kind": "damage", "amount": 5}, format="json").status_code == 403
    assert client_for("admin").post(url, {"kind": "damage", "amount": 5}, format="json").status_code == 200


def test_panel_rejects_characters_outside_the_campaign(demo, client_for):
    campaign = Campaign.objects.get(name="La cripta de Valdren")
    grukka = Character.objects.get(name="Grukka")
    res = client_for("master").post(f"/api/v1/campaigns/{campaign.id}/characters/{grukka.id}/experience/", {"amount": 10}, format="json")
    assert res.status_code == 404
