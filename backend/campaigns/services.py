"""Business logic of the master panel. Views only validate and call these."""

from django.db import transaction

from characters import rules
from characters.models import Character
from game.models import Stat

from .models import CampaignEvent


def _locked(character_id):
    return Character.objects.select_for_update().prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=character_id)


@transaction.atomic
def change_hp(campaign, character, kind, amount):
    character = _locked(character.pk)
    max_hp = rules.max_hp(rules.stat_lines(character, list(Stat.objects.all())))
    before = character.current_hp
    if kind == "damage":
        character.current_hp = max(before - amount, 0)
        message = f"{character.name} recibe {before - character.current_hp} de daño"
        if character.current_hp == 0:
            message += " y cae inconsciente"
    else:
        character.current_hp = min(before + amount, max_hp)
        message = f"{character.name} recupera {character.current_hp - before} PV"
    character.save(update_fields=["current_hp", "updated_at"])
    CampaignEvent.objects.create(campaign=campaign, character=character, kind=kind, message=message)
    return character


@transaction.atomic
def grant_experience(campaign, character, amount):
    character = _locked(character.pk)
    character.level, character.experience, gained = rules.apply_experience(character.level, character.experience, amount)
    character.save(update_fields=["level", "experience", "updated_at"])
    CampaignEvent.objects.create(
        campaign=campaign, character=character, kind=CampaignEvent.Kind.EXPERIENCE,
        message=f"{character.name} gana {amount} XP",
    )
    if gained:
        CampaignEvent.objects.create(
            campaign=campaign, character=character, kind=CampaignEvent.Kind.LEVEL_UP,
            message=f"{character.name} sube a nivel {character.level} (+{gained * rules.POINTS_PER_LEVEL} puntos)",
        )
    return character
