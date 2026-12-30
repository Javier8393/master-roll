from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.response import Response

from users.permissions import IsGameAdminOrReadOnly

from .models import Job, Race, Stat
from .serializers import JobSerializer, RaceSerializer, StatSerializer


class GameContentViewSet(viewsets.ModelViewSet):
    """Players see active content; admins see and manage everything.

    Content in use cannot be deleted: the API answers 409 and the admin
    should deactivate it instead.
    """

    permission_classes = [IsGameAdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        if getattr(self, "swagger_fake_view", False):
            return qs
        if not self.request.user.has_admin_access or self.request.query_params.get("active") == "1":
            qs = qs.filter(is_active=True)
        return qs

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Está en uso y no se puede borrar. Desactívalo en su lugar."},
                status=status.HTTP_409_CONFLICT,
            )


class StatViewSet(GameContentViewSet):
    queryset = Stat.objects.all()
    serializer_class = StatSerializer


class RaceViewSet(GameContentViewSet):
    queryset = Race.objects.prefetch_related("modifiers__stat", "abilities__stat")
    serializer_class = RaceSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        if not getattr(self, "swagger_fake_view", False) and not self.request.user.has_admin_access:
            qs = qs.filter(playable=True)
        return qs


class JobViewSet(GameContentViewSet):
    queryset = Job.objects.prefetch_related("modifiers__stat", "abilities__stat", "specializations__abilities__stat")
    serializer_class = JobSerializer
