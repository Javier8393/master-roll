from django.conf import settings
from django.db import models

from characters.models import Character
from game.models import TimeStampedModel


class Campaign(TimeStampedModel):
    class Difficulty(models.TextChoices):
        EASY = "easy", "Fácil"
        NORMAL = "normal", "Normal"
        HARD = "hard", "Difícil"
        DEADLY = "deadly", "Mortal"

    name = models.CharField(max_length=80)
    description = models.TextField(blank=True)
    difficulty = models.CharField(max_length=10, choices=Difficulty.choices, default=Difficulty.NORMAL)
    master = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="mastered_campaigns")
    max_characters = models.PositiveSmallIntegerField(default=6)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(max_characters__gte=1, max_characters__lte=12),
                                   name="campaign_max_characters_range"),
        ]

    def __str__(self) -> str:
        return self.name


class CampaignCharacter(models.Model):
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="character_links")
    character = models.ForeignKey(Character, on_delete=models.CASCADE, related_name="campaign_links")
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["joined_at"]
        constraints = [models.UniqueConstraint(fields=["campaign", "character"], name="unique_campaign_character")]

    def __str__(self) -> str:
        return f"{self.character_id} en {self.campaign_id}"


class CampaignEvent(models.Model):
    """Activity log shown in the campaign so players see what the master did."""

    class Kind(models.TextChoices):
        JOINED = "joined", "Se une"
        LEFT = "left", "Abandona"
        DAMAGE = "damage", "Daño"
        HEAL = "heal", "Curación"
        EXPERIENCE = "experience", "Experiencia"
        LEVEL_UP = "level_up", "Sube de nivel"

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="events")
    character = models.ForeignKey(Character, on_delete=models.SET_NULL, null=True, related_name="+")
    kind = models.CharField(max_length=12, choices=Kind.choices)
    message = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.message
