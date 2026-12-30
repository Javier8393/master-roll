"""Character operations that must be atomic."""

from django.db import transaction
from django.db.models import Sum
from rest_framework.exceptions import ValidationError

from game.models import Specialization, Stat

from . import rules
from .models import Character, CharacterStatAllocation


def _with_stats(character_id):
    return Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=character_id)


def update_health(character, old_max, stats):
    new_max = rules.max_hp(rules.stat_lines(character, stats))
    current = rules.current_hp(character.current_hp, old_max)
    character.current_hp = min(current + max(0, new_max - old_max), new_max)


@transaction.atomic
def specialize(character, branch_id):
    character = Character.objects.select_for_update().get(pk=character.pk)
    if not character.is_active:
        raise ValidationError("Este personaje ya no está activo.")
    if character.level < rules.SPECIALIZATION_LEVEL:
        raise ValidationError("Necesitas alcanzar el nivel 5 para especializarte.")
    if character.specialization_id:
        raise ValidationError("Este personaje ya ha elegido su especialización.")
    branch = Specialization.objects.select_for_update().filter(pk=branch_id, job_id=character.job_id, is_active=True).first()
    if not branch or branch not in character.job.available_branches():
        raise ValidationError("Esa especialización no está disponible para tu oficio.")
    stats = list(Stat.objects.all())
    old_max = rules.max_hp(rules.stat_lines(character, stats))
    character.specialization = branch
    update_health(character, old_max, stats)
    character.save(update_fields=["specialization", "current_hp", "updated_at"])
    return character


@transaction.atomic
def spend_points(character, allocations):
    """Adds level-up points. Allocated points are permanent.

    The character row is locked first, so concurrent requests (or a level
    change by the master, which locks it too) are serialised and the
    available points are always computed from committed data.
    """
    Character.objects.select_for_update().filter(pk=character.pk).values_list("pk").get()
    character = _with_stats(character.pk)
    spent = character.allocations.aggregate(total=Sum("value"))["total"] or 0
    available = rules.total_points(character.level) - spent
    if sum(a["value"] for a in allocations) > available:
        raise ValidationError({"allocations": [f"Solo tienes {available} puntos disponibles."]})

    stats = list(Stat.objects.all())
    old_max = rules.max_hp(rules.stat_lines(character, stats))
    for a in allocations:
        if not a["value"]:
            continue
        alloc, _ = CharacterStatAllocation.objects.get_or_create(character=character, stat=a["stat"], defaults={"value": 0})
        alloc.value += a["value"]
        alloc.save(update_fields=["value", "updated_at"])
    character = _with_stats(character.pk)
    # Raising Endurance raises max HP; current HP grows by the same amount.
    before = character.current_hp
    update_health(character, old_max, stats)
    if before != character.current_hp:
        character.save(update_fields=["current_hp", "updated_at"])
    return character
