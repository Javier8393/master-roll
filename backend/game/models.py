"""Configurable game content managed by admins (docs/database-design.md).

Content is deactivated instead of deleted: references use PROTECT so that
existing characters always stay valid.
"""

from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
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

    def available_branches(self):
        branches = [s for s in self.specializations.all() if s.is_active]
        return branches if 2 <= len(branches) <= 4 else []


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


class Specialization(TimeStampedModel):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="specializations", verbose_name="oficio")
    name = models.CharField("nombre", max_length=60)
    description = models.TextField("estilo de juego")
    is_active = models.BooleanField(
        "disponible", default=True, help_text="Se ofrecen entre dos y cuatro ramas activas por oficio. Desactivar conserva las fichas existentes."
    )

    class Meta:
        verbose_name = "especialización"
        verbose_name_plural = "especializaciones"
        ordering = ["name"]
        constraints = [models.UniqueConstraint(fields=["job", "name"], name="unique_branch_per_job")]

    def __str__(self):
        return f"{self.job} · {self.name}"

    def clean(self):
        if not self.job_id:
            return
        if self.pk and Specialization.objects.filter(pk=self.pk).exclude(job_id=self.job_id).exists():
            raise ValidationError({"job": "El oficio de una especialización existente no se puede cambiar."})
        if self.is_active and Specialization.objects.filter(job_id=self.job_id, is_active=True).exclude(pk=self.pk).count() >= 4:
            raise ValidationError({"is_active": "Ya hay cuatro especializaciones activas en este oficio."})


class Ability(TimeStampedModel):
    class Kind(models.TextChoices):
        ACTIVE = "active", "Activa"
        PASSIVE = "passive", "Pasiva"
        ULTIMATE = "ultimate", "Definitiva"

    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="abilities", verbose_name="oficio común", null=True, blank=True)
    specialization = models.ForeignKey(
        Specialization, on_delete=models.CASCADE, related_name="abilities", verbose_name="especialización", null=True, blank=True
    )
    race = models.ForeignKey(Race, on_delete=models.CASCADE, related_name="abilities", verbose_name="raza", null=True, blank=True)
    name = models.CharField("nombre", max_length=80)
    description = models.TextField("efecto")
    level = models.PositiveSmallIntegerField("nivel", default=1, validators=[MinValueValidator(1), MaxValueValidator(10)])
    kind = models.CharField("tipo", max_length=10, choices=Kind.choices)
    target = models.CharField("objetivo", max_length=80, blank=True)
    duration = models.CharField("duración", max_length=80, blank=True)
    uses = models.PositiveSmallIntegerField("usos por sesión", null=True, blank=True, validators=[MinValueValidator(1)])
    stat = models.ForeignKey(Stat, on_delete=models.PROTECT, verbose_name="atributo automático", null=True, blank=True)
    bonus = models.SmallIntegerField("modificador", default=0, help_text="Solo en pasivas de atributo. Para efectos de mesa usa 0.")
    is_active = models.BooleanField("disponible", default=True)

    class Meta:
        verbose_name = "habilidad"
        verbose_name_plural = "habilidades"
        ordering = ["level", "name"]
        constraints = [
            models.CheckConstraint(condition=(
                models.Q(job__isnull=False, race__isnull=True, specialization__isnull=True, level__range=(1, 4))
                | models.Q(job__isnull=True, race__isnull=True, specialization__isnull=False, level__range=(5, 10))
                | models.Q(job__isnull=True, race__isnull=False, specialization__isnull=True, level=1)
            ), name="ability_origin_and_level"),
            models.CheckConstraint(condition=(
                models.Q(stat__isnull=True, bonus=0) | (models.Q(kind="passive", stat__isnull=False) & ~models.Q(bonus=0))
            ), name="passive_stat_bonus"),
            *[models.UniqueConstraint(fields=[source, "name"], name=f"unique_ability_per_{source}") for source in ("job", "race", "specialization")],
        ]

    def __str__(self):
        return f"Nv. {self.level} · {self.name}"

    def clean(self):
        # Inline forms can refer to an unsaved parent.
        if sum(getattr(self, field, None) is not None for field in ("job", "race", "specialization")) != 1:
            raise ValidationError("Elige un único origen (raza, oficio común o especialización).")
        if self.level is not None:
            if self.race and self.level != 1:
                raise ValidationError({"level": "Las habilidades raciales se aprenden al nivel 1."})
            if self.job and self.level >= 5:
                raise ValidationError({"level": "El oficio común abarca los niveles 1 a 4."})
            if self.specialization and self.level < 5:
                raise ValidationError({"level": "Las especializaciones empiezan al nivel 5."})
            if self.kind == self.Kind.ULTIMATE and self.level != 10:
                raise ValidationError({"level": "La definitiva se aprende al nivel 10."})
        if self.stat_id and (self.kind != self.Kind.PASSIVE or not self.bonus):
            raise ValidationError({"stat": "Selecciona un atributo solo para una pasiva con modificador distinto de cero."})
        if self.bonus and not self.stat_id:
            raise ValidationError({"bonus": "Elige el atributo de la pasiva."})
        if self.stat_id and not self.stat.is_active and not Ability.objects.filter(pk=self.pk, stat_id=self.stat_id).exists():
            raise ValidationError({"stat": "Esta estadística está desactivada."})
        if self.kind == self.Kind.PASSIVE and self.uses:
            raise ValidationError({"uses": "Una pasiva no tiene límite de usos."})
