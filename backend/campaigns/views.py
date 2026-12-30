from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from game.models import Stat
from users.permissions import IsMaster

from . import services
from .models import Campaign, CampaignCharacter
from .permissions import can_manage
from .serializers import (
    EVENTS_IN_DETAIL,
    CampaignDetailSerializer,
    CampaignSerializer,
    CharacterChoiceSerializer,
    EventSerializer,
    ExperienceSerializer,
    HpChangeSerializer,
)


class EventPagination(PageNumberPagination):
    # Same size as the detail, so page 2 starts right after what the detail shows.
    page_size = EVENTS_IN_DETAIL


class CampaignViewSet(viewsets.ModelViewSet):
    """Any player can browse campaigns and join with a character.

    Only masters create campaigns, and only the campaign's master (while
    still a master) or an admin can edit it or use the master panel actions.
    """

    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = Campaign.objects.filter(is_active=True).select_related("master").annotate(
            participants_count=Count("character_links", distinct=True)
        )
        if getattr(self, "swagger_fake_view", False):
            return qs
        if self.request.query_params.get("mine") == "1":
            user = self.request.user
            qs = qs.filter(Q(master=user) | Q(character_links__character__user=user)).distinct()
        if self.action == "retrieve":
            qs = qs.prefetch_related(
                "character_links__character__race__modifiers", "character_links__character__job__modifiers",
                "character_links__character__allocations", "character_links__character__user",
                "character_links__character__race__abilities",
                "character_links__character__job__abilities",
                "character_links__character__specialization__abilities",
                "character_links__character__race", "character_links__character__job",
            )
        return qs

    def get_serializer_class(self):
        return CampaignDetailSerializer if self.action == "retrieve" else CampaignSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action == "retrieve":
            context["stats"] = list(Stat.objects.all())
        return context

    def get_permissions(self):
        if self.action == "create":
            return [IsMaster()]
        return super().get_permissions()

    def _require_master(self, campaign):
        if not can_manage(self.request.user, campaign):
            raise PermissionDenied("Solo el máster de la campaña puede hacer esto.")

    def perform_create(self, serializer):
        serializer.save(master=self.request.user)

    def update(self, request, *args, **kwargs):
        # Lock the campaign so that lowering the places cannot race with a join.
        with transaction.atomic():
            list(Campaign.objects.select_for_update().filter(pk=kwargs["pk"]).values_list("pk"))
            return super().update(request, *args, **kwargs)

    def perform_update(self, serializer):
        self._require_master(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        """Closing a campaign hides it; participants and log are kept as history."""
        self._require_master(instance)
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])

    def _chosen_character(self, request):
        serializer = CharacterChoiceSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data["character"]

    @action(detail=True, methods=["post"], serializer_class=CharacterChoiceSerializer)
    def join(self, request, pk=None):
        campaign = self.get_object()
        services.join(campaign, self._chosen_character(request))
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], serializer_class=CharacterChoiceSerializer)
    def leave(self, request, pk=None):
        campaign = self.get_object()
        character = self._chosen_character(request)
        if not services.leave(campaign, character, f"{character.name} abandona la campaña"):
            raise ValidationError({"character": ["Este personaje no está en la campaña."]})
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"], serializer_class=EventSerializer, pagination_class=EventPagination)
    def events(self, request, pk=None):
        """Full campaign log, newest first, in pages."""
        campaign = self.get_object()
        page = self.paginate_queryset(campaign.events.all())
        return self.get_paginated_response(EventSerializer(page, many=True).data)

    def _participant(self, campaign, character_id):
        link = get_object_or_404(CampaignCharacter.objects.select_related("character"), campaign=campaign, character_id=character_id)
        return link.character

    @action(detail=True, methods=["delete"], url_path=r"characters/(?P<character_id>\d+)", serializer_class=CharacterChoiceSerializer)
    def remove_participant(self, request, pk=None, character_id=None):
        """The master removes a character from the campaign."""
        campaign = self.get_object()
        self._require_master(campaign)
        character = self._participant(campaign, character_id)
        if not services.leave(campaign, character, f"{character.name} es retirado de la campaña por el máster"):
            raise NotFound("Este personaje no está en la campaña.")
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path=r"characters/(?P<character_id>\d+)/hp", serializer_class=HpChangeSerializer)
    def hp(self, request, pk=None, character_id=None):
        campaign = self.get_object()
        self._require_master(campaign)
        serializer = HpChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        character = services.change_hp(campaign, self._participant(campaign, character_id), **serializer.validated_data)
        return Response({"id": character.id, "current_hp": character.current_hp})

    @action(detail=True, methods=["post"], url_path=r"characters/(?P<character_id>\d+)/experience", serializer_class=ExperienceSerializer)
    def experience(self, request, pk=None, character_id=None):
        campaign = self.get_object()
        self._require_master(campaign)
        serializer = ExperienceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        character = services.grant_experience(campaign, self._participant(campaign, character_id), serializer.validated_data["amount"])
        return Response({"id": character.id, "level": character.level, "experience": character.experience})
