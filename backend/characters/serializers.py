from django.db import transaction
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from game.models import Job, Race, Stat

from . import rules
from .models import Character, CharacterStatAllocation


def all_stats():
    """Every stat, active or not: inactive ones still count for existing characters."""
    return list(Stat.objects.all())


class AllocationInputSerializer(serializers.Serializer):
    stat = serializers.PrimaryKeyRelatedField(queryset=Stat.objects.filter(is_active=True))
    value = serializers.IntegerField(min_value=0, max_value=100)


def validate_allocations(allocations):
    stats = [a["stat"] for a in allocations]
    if len(stats) != len(set(stats)):
        raise serializers.ValidationError("Cada estadística solo puede aparecer una vez.")
    return allocations


class StatLineSerializer(serializers.Serializer):
    stat = serializers.IntegerField()
    code = serializers.CharField()
    name = serializers.CharField()
    race = serializers.IntegerField()
    job = serializers.IntegerField()
    allocated = serializers.IntegerField()
    total = serializers.IntegerField()


class CampaignRefSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()


class CharacterSerializer(serializers.ModelSerializer):
    race = serializers.PrimaryKeyRelatedField(
        queryset=Race.objects.filter(is_active=True, playable=True),
        error_messages={"does_not_exist": "Esta raza no está disponible para personajes."},
    )
    job = serializers.PrimaryKeyRelatedField(
        queryset=Job.objects.filter(is_active=True),
        error_messages={"does_not_exist": "Este oficio no está disponible."},
    )
    race_name = serializers.CharField(source="race.name", read_only=True)
    job_name = serializers.CharField(source="job.name", read_only=True)
    owner = serializers.CharField(source="user.username", read_only=True)
    allocations = AllocationInputSerializer(many=True, write_only=True, required=False)
    stats = serializers.SerializerMethodField()
    current_hp = serializers.SerializerMethodField()
    max_hp = serializers.SerializerMethodField()
    stat_points_available = serializers.SerializerMethodField()
    xp_to_next_level = serializers.SerializerMethodField()
    campaigns = serializers.SerializerMethodField()

    class Meta:
        model = Character
        fields = (
            "id", "name", "gender", "age", "level", "experience", "xp_to_next_level", "current_hp", "max_hp",
            "race", "race_name", "job", "job_name", "owner", "stats", "stat_points_available", "allocations",
            "campaigns", "created_at", "updated_at",
        )
        read_only_fields = ("level", "experience", "created_at", "updated_at")

    # The calculated values are cached per object to avoid repeating queries.
    def _lines(self, obj):
        cache = self.context.setdefault("_lines", {})
        if obj.pk not in cache:
            stats = self.context.get("stats") or all_stats()
            self.context["stats"] = stats
            cache[obj.pk] = rules.stat_lines(obj, stats)
        return cache[obj.pk]

    @extend_schema_field(StatLineSerializer(many=True))
    def get_stats(self, obj):
        return [
            {"stat": line.stat_id, "code": line.code, "name": line.name, "race": line.race, "job": line.job,
             "allocated": line.allocated, "total": line.total}
            for line in self._lines(obj)
        ]

    def get_max_hp(self, obj) -> int:
        return rules.max_hp(self._lines(obj))

    def get_current_hp(self, obj) -> int:
        return rules.current_hp(obj.current_hp, self.get_max_hp(obj))

    def get_stat_points_available(self, obj) -> int:
        return rules.total_points(obj.level) - sum(line.allocated for line in self._lines(obj))

    def get_xp_to_next_level(self, obj) -> int:
        return rules.xp_to_next_level(obj.level)

    @extend_schema_field(CampaignRefSerializer(many=True))
    def get_campaigns(self, obj):
        # Closed campaigns keep their participants as history but are not shown.
        return [{"id": cc.campaign_id, "name": cc.campaign.name} for cc in obj.campaign_links.all() if cc.campaign.is_active]

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("El nombre debe tener al menos 2 caracteres.")
        return value

    def validate_allocations(self, value):
        validate_allocations(value)
        spent = sum(a["value"] for a in value)
        if spent > rules.STARTING_POINTS:
            raise serializers.ValidationError(f"Solo puedes repartir {rules.STARTING_POINTS} puntos al crear el personaje.")
        return value

    def validate(self, attrs):
        if self.instance and ("race" in attrs or "job" in attrs or "allocations" in attrs):
            changed = [f for f in ("race", "job") if f in attrs and attrs[f] != getattr(self.instance, f)]
            if changed or "allocations" in attrs:
                raise serializers.ValidationError("La raza, el oficio y los puntos no se pueden cambiar después de crear el personaje.")
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        allocations = validated_data.pop("allocations", [])
        character = Character.objects.create(**validated_data)
        CharacterStatAllocation.objects.bulk_create(
            CharacterStatAllocation(character=character, stat=a["stat"], value=a["value"]) for a in allocations if a["value"]
        )
        character = Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=character.pk)
        character.current_hp = rules.max_hp(rules.stat_lines(character, all_stats()))
        character.save(update_fields=["current_hp"])
        return character


class SpendPointsSerializer(serializers.Serializer):
    """Adds points earned by levelling up. Allocated points are permanent."""

    allocations = AllocationInputSerializer(many=True)

    def validate_allocations(self, value):
        validate_allocations(value)
        if not any(a["value"] for a in value):
            raise serializers.ValidationError("Asigna al menos un punto.")
        # The available points are checked in services.spend_points, under a lock.
        return value
