"""Character operations that must be atomic."""

from django.db import transaction
from django.db.models import Sum
from rest_framework.exceptions import ValidationError

from game.models import Stat

from . import rules
from .models import Character, CharacterStatAllocation


def _with_stats(character_id):
    return Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=character_id)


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
    new_max = rules.max_hp(rules.stat_lines(character, stats))
    if new_max > old_max:
        current = rules.current_hp(character.current_hp, old_max)
        character.current_hp = min(current + new_max - old_max, new_max)
        character.save(update_fields=["current_hp", "updated_at"])
    return character
