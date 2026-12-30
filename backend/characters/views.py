from django.db.models import Q
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from . import services
from .models import Character
from .serializers import CharacterSerializer, ChooseSpecializationSerializer, SpendPointsSerializer


class CharacterViewSet(mixins.CreateModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                       mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Players manage their own characters.

    A character can also be read by the master of a campaign it takes part
    in, and by admins. Deleting a character only deactivates it.
    """

    serializer_class = CharacterSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Character.objects.none()
        user = self.request.user
        qs = Character.objects.filter(is_active=True).select_related("race", "job", "user", "specialization").prefetch_related(
            "race__modifiers", "job__modifiers", "allocations", "campaign_links__campaign",
            "race__abilities__stat", "job__abilities__stat", "specialization__abilities__stat", "job__specializations__abilities__stat",
        )
        if self.action == "list":
            return qs.filter(user=user)
        if user.has_admin_access:
            return qs
        if not user.has_master_access:
            return qs.filter(user=user)
        # Masters also read characters in their open campaigns.
        in_my_campaigns = Q(campaign_links__campaign__master=user, campaign_links__campaign__is_active=True)
        return qs.filter(Q(user=user) | in_my_campaigns).distinct()

    def _check_owner(self, character):
        if character.user_id != self.request.user.id:
            raise PermissionDenied("Solo el dueño puede modificar este personaje.")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        self._check_owner(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._check_owner(instance)
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])
        instance.campaign_links.all().delete()

    @extend_schema(responses=CharacterSerializer)
    @action(detail=True, methods=["post"], serializer_class=ChooseSpecializationSerializer)
    def specialize(self, request, pk=None):
        character = self.get_object()
        self._check_owner(character)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        character = services.specialize(character, serializer.validated_data["specialization"])
        return Response(CharacterSerializer(character, context=self.get_serializer_context()).data)

    @action(detail=True, methods=["post"], url_path="spend-points", serializer_class=SpendPointsSerializer)
    def spend_points(self, request, pk=None):
        character = self.get_object()
        self._check_owner(character)
        serializer = SpendPointsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        character = services.spend_points(character, serializer.validated_data["allocations"])
        return Response(CharacterSerializer(character, context=self.get_serializer_context()).data, status=status.HTTP_200_OK)
