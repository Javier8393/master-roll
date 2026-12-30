from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from game.models import Job, Race, Specialization, Stat, TimeStampedModel


class Character(TimeStampedModel):
    class Gender(models.TextChoices):
        MALE = "male", "Masculino"
        FEMALE = "female", "Femenino"

    name = models.CharField(max_length=60)
    gender = models.CharField(max_length=10, choices=Gender.choices)
    age = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(1000)])
    level = models.PositiveSmallIntegerField(default=1)
    experience = models.PositiveIntegerField(default=0)
    # Stored because it changes during play; max HP is derived (see rules.py).
    current_hp = models.PositiveIntegerField(default=0)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="characters")
    race = models.ForeignKey(Race, on_delete=models.PROTECT, related_name="characters")
    job = models.ForeignKey(Job, on_delete=models.PROTECT, related_name="characters")
    specialization = models.ForeignKey(Specialization, on_delete=models.PROTECT, null=True, blank=True, related_name="characters")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(level__gte=1), name="character_level_gte_1"),
            models.CheckConstraint(condition=models.Q(level__lte=10), name="character_level_lte_10"),
            models.CheckConstraint(condition=models.Q(specialization__isnull=True) | models.Q(level__gte=5), name="character_branch_level"),
            models.CheckConstraint(condition=models.Q(age__gte=1, age__lte=1000), name="character_age_range"),
        ]

    def __str__(self) -> str:
        return self.name


class CharacterStatAllocation(TimeStampedModel):
    """Permanent points assigned by the player. They can only grow."""

    character = models.ForeignKey(Character, on_delete=models.CASCADE, related_name="allocations")
    stat = models.ForeignKey(Stat, on_delete=models.PROTECT)
    value = models.PositiveSmallIntegerField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["character", "stat"], name="unique_character_stat")]

    def __str__(self) -> str:
        return f"{self.character} {self.stat} +{self.value}"
