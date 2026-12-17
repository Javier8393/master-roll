"""Configurable game content managed by admins (docs/database-design.md).

Content is deactivated instead of deleted: references use PROTECT so that
existing characters always stay valid.
"""

from django.core.exceptions import ValidationError
from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Stat(TimeStampedModel):
    name = models.CharField(max_length=50, unique=True)
    # Fixed once created: the game rules refer to stats by code (e.g. "endurance").
    code = models.SlugField(max_length=30, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]

    def __str__(self) -> str:
        return self.name


class Race(TimeStampedModel):
    name = models.CharField(max_length=60, unique=True)
    description = models.TextField(blank=True)
    racial_skill = models.TextField(blank=True)
    playable = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Job(TimeStampedModel):
    name = models.CharField(max_length=60, unique=True)
    description = models.TextField(blank=True)
    job_skill = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class StatModifier(TimeStampedModel):
    stat = models.ForeignKey(Stat, on_delete=models.PROTECT)
    value = models.SmallIntegerField()

    class Meta:
        abstract = True

    def clean(self):
        # Inactive statistics cannot be assigned to new content.
        if self.stat_id and not self.pk and not self.stat.is_active:
            raise ValidationError({"stat": "Esta estadística está desactivada."})


class RaceStatModifier(StatModifier):
    race = models.ForeignKey(Race, on_delete=models.CASCADE, related_name="modifiers")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["race", "stat"], name="unique_race_stat")]

    def __str__(self) -> str:
        return f"{self.race} {self.stat} {self.value:+d}"


class JobStatModifier(StatModifier):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="modifiers")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["job", "stat"], name="unique_job_stat")]

    def __str__(self) -> str:
        return f"{self.job} {self.stat} {self.value:+d}"
