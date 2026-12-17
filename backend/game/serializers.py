from django.db import transaction
from rest_framework import serializers

from .models import Job, JobStatModifier, Race, RaceStatModifier, Stat


class StatSerializer(serializers.ModelSerializer):
    class Meta:
        model = Stat
        fields = ("id", "name", "code", "description", "is_active", "order")

    def validate_code(self, value):
        # characters/rules.py (and the frontend preview) find Endurance by its code.
        if self.instance and value != self.instance.code:
            raise serializers.ValidationError("El código no se puede cambiar: las reglas del juego dependen de él.")
        return value


class ModifierSerializer(serializers.Serializer):
    stat = serializers.PrimaryKeyRelatedField(queryset=Stat.objects.all())
    stat_code = serializers.CharField(source="stat.code", read_only=True)
    stat_name = serializers.CharField(source="stat.name", read_only=True)
    value = serializers.IntegerField(min_value=-20, max_value=20)


class _ContentWithModifiersSerializer(serializers.ModelSerializer):
    """Races and jobs are edited together with their stat modifiers."""

    modifiers = ModifierSerializer(many=True, required=False)
    modifier_model = None
    owner_field = None

    def validate_modifiers(self, value):
        stats = [m["stat"] for m in value]
        if len(stats) != len(set(stats)):
            raise serializers.ValidationError("Cada estadística solo puede aparecer una vez.")
        existing = set()
        if self.instance:
            existing = set(self.instance.modifiers.values_list("stat_id", flat=True))
        for stat in stats:
            if not stat.is_active and stat.id not in existing:
                raise serializers.ValidationError(f"La estadística {stat.name} está desactivada.")
        return value

    def _save_modifiers(self, instance, modifiers):
        if modifiers is None:
            return
        instance.modifiers.all().delete()
        self.modifier_model.objects.bulk_create(
            self.modifier_model(**{self.owner_field: instance}, stat=m["stat"], value=m["value"]) for m in modifiers
        )

    @transaction.atomic
    def create(self, validated_data):
        modifiers = validated_data.pop("modifiers", [])
        instance = super().create(validated_data)
        self._save_modifiers(instance, modifiers)
        return instance

    @transaction.atomic
    def update(self, instance, validated_data):
        modifiers = validated_data.pop("modifiers", None)
        instance = super().update(instance, validated_data)
        self._save_modifiers(instance, modifiers)
        return instance


class RaceSerializer(_ContentWithModifiersSerializer):
    modifier_model = RaceStatModifier
    owner_field = "race"

    class Meta:
        model = Race
        fields = ("id", "name", "description", "racial_skill", "playable", "is_active", "modifiers")


class JobSerializer(_ContentWithModifiersSerializer):
    modifier_model = JobStatModifier
    owner_field = "job"

    class Meta:
        model = Job
        fields = ("id", "name", "description", "job_skill", "is_active", "modifiers")
