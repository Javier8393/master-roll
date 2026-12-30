from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from characters import rules
from characters.models import Character

from .models import Campaign, CampaignEvent
from .permissions import can_manage

EVENTS_IN_DETAIL = 30


class ParticipantSerializer(serializers.Serializer):
    """Summary of a character as seen inside a campaign."""

    id = serializers.IntegerField(source="character.id")
    name = serializers.CharField(source="character.name")
    owner = serializers.CharField(source="character.user.alias")
    owner_id = serializers.IntegerField(source="character.user_id", read_only=True)
    race_name = serializers.CharField(source="character.race.name")
    job_name = serializers.CharField(source="character.job.name")
    specialization_name = serializers.CharField(source="character.specialization.name", default=None)
    level = serializers.IntegerField(source="character.level")
    experience = serializers.IntegerField(source="character.experience")
    xp_to_next_level = serializers.SerializerMethodField()
    current_hp = serializers.SerializerMethodField()
    max_hp = serializers.SerializerMethodField()
    joined_at = serializers.DateTimeField()

    def get_xp_to_next_level(self, link) -> int:
        return rules.xp_to_next_level(link.character.level)

    def get_max_hp(self, link) -> int:
        return rules.max_hp(rules.stat_lines(link.character, self.context["stats"]))

    def get_current_hp(self, link) -> int:
        return rules.current_hp(link.character.current_hp, self.get_max_hp(link))


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = CampaignEvent
        fields = ("id", "kind", "message", "created_at", "character")


class CampaignSerializer(serializers.ModelSerializer):
    master_name = serializers.CharField(source="master.alias", read_only=True)
    participants_count = serializers.IntegerField(read_only=True)
    is_master = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = ("id", "name", "description", "difficulty", "max_characters", "master_name",
                  "participants_count", "is_master", "can_manage", "is_active", "created_at")
        read_only_fields = ("is_active", "created_at")

    def get_is_master(self, obj) -> bool:
        """The user is this campaign's master (a role label, not a permission)."""
        return obj.master_id == self.context["request"].user.id

    def get_can_manage(self, obj) -> bool:
        """The user can edit the campaign and use the master panel."""
        return can_manage(self.context["request"].user, obj)

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("El nombre debe tener al menos 3 caracteres.")
        return value

    def validate_max_characters(self, value):
        if not 1 <= value <= 12:
            raise serializers.ValidationError("Entre 1 y 12 personajes.")
        if self.instance:
            joined = self.instance.character_links.count()
            if value < joined:
                raise serializers.ValidationError(f"Ya hay {joined} personajes en la campaña; no puedes dejar menos plazas.")
        return value


class CampaignDetailSerializer(CampaignSerializer):
    master_id = serializers.IntegerField(read_only=True)
    participants = serializers.SerializerMethodField()
    events = serializers.SerializerMethodField()
    events_total = serializers.SerializerMethodField()

    class Meta(CampaignSerializer.Meta):
        fields = CampaignSerializer.Meta.fields + ("master_id", "participants", "events", "events_total")

    @extend_schema_field(ParticipantSerializer(many=True))
    def get_participants(self, obj):
        return ParticipantSerializer(obj.character_links.all(), many=True, context=self.context).data

    @extend_schema_field(EventSerializer(many=True))
    def get_events(self, obj):
        """The latest entries; older ones are in ``campaigns/{id}/events/?page=N``."""
        return EventSerializer(obj.events.all()[:EVENTS_IN_DETAIL], many=True).data

    def get_events_total(self, obj) -> int:
        return obj.events.count()


class CharacterChoiceSerializer(serializers.Serializer):
    character = serializers.PrimaryKeyRelatedField(queryset=Character.objects.filter(is_active=True))

    def validate_character(self, character):
        if character.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("Ese personaje no es tuyo.")
        return character


class HpChangeSerializer(serializers.Serializer):
    amount = serializers.IntegerField(min_value=1, max_value=9999)
    kind = serializers.ChoiceField(choices=["damage", "heal"])


class ExperienceSerializer(serializers.Serializer):
    amount = serializers.IntegerField(min_value=1, max_value=10000)
