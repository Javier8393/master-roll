"""Business logic of the master panel. Views only validate and call these."""

from django.db import IntegrityError, transaction
from rest_framework.exceptions import ValidationError

from characters import rules
from characters.models import Character
from characters.services import update_health
from game.models import Stat

from .models import Campaign, CampaignCharacter, CampaignEvent


def _locked(character_id):
    return Character.objects.select_for_update().prefetch_related(
        "race__modifiers", "job__modifiers", "allocations", "race__abilities", "job__abilities", "specialization__abilities"
    ).get(pk=character_id)


@transaction.atomic
def join(campaign, character):
    """Adds a character to a campaign.

    The campaign row is locked, so concurrent joins are serialised: the
    capacity and duplicate checks always see the committed participants.
    """
    campaign = Campaign.objects.select_for_update().get(pk=campaign.pk)
    if CampaignCharacter.objects.filter(campaign=campaign, character=character).exists():
        raise ValidationError({"character": ["Este personaje ya está en la campaña."]})
    if campaign.character_links.count() >= campaign.max_characters:
        raise ValidationError("La campaña está completa.")
    try:
        with transaction.atomic():
            CampaignCharacter.objects.create(campaign=campaign, character=character)
    except IntegrityError:
        # Safety net: the unique constraint still answers 400, never 500.
        raise ValidationError({"character": ["Este personaje ya está en la campaña."]}) from None
    CampaignEvent.objects.create(campaign=campaign, character=character, kind=CampaignEvent.Kind.JOINED,
                                 message=f"{character.name} se une a la campaña")


@transaction.atomic
def leave(campaign, character, message):
    """Removes a character from a campaign. Returns False if it was not in it."""
    campaign = Campaign.objects.select_for_update().get(pk=campaign.pk)
    deleted, _ = campaign.character_links.filter(character=character).delete()
    if deleted:
        CampaignEvent.objects.create(campaign=campaign, character=character, kind=CampaignEvent.Kind.LEFT, message=message)
    return bool(deleted)


@transaction.atomic
def change_hp(campaign, character, kind, amount):
    character = _locked(character.pk)
    max_hp = rules.max_hp(rules.stat_lines(character, list(Stat.objects.all())))
    # Content changes (e.g. a lower Endurance modifier) can leave HP above the maximum.
    before = min(character.current_hp, max_hp)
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
    amount = min(amount, rules.remaining_xp(character.level, character.experience))
    if not amount:
        raise ValidationError("El personaje ya ha alcanzado el nivel máximo.")
    stats = list(Stat.objects.all())
    old_max = rules.max_hp(rules.stat_lines(character, stats))
    character.level, character.experience, gained = rules.apply_experience(character.level, character.experience, amount)
    if gained:
        update_health(character, old_max, stats)
    character.save(update_fields=["level", "experience", "current_hp", "updated_at"])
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
