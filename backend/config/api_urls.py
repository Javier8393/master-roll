from django.conf import settings
from django.urls import include, path
from drf_spectacular.utils import extend_schema
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter

from campaigns.views import CampaignViewSet
from characters.views import CharacterViewSet
from game.demo import DEMO_LOGIN_ACCOUNTS, DEMO_PASSWORD
from game.views import JobViewSet, RaceViewSet, StatViewSet
from users.views import AdminUserViewSet, LoginView, LogoutView, MeView, RefreshView, RegisterView

from .views import health_check

router = DefaultRouter()
router.register("stats", StatViewSet)
router.register("races", RaceViewSet)
router.register("jobs", JobViewSet)
router.register("characters", CharacterViewSet, basename="character")
router.register("campaigns", CampaignViewSet, basename="campaign")
router.register("admin/users", AdminUserViewSet)


@extend_schema(responses=None, description="Cuentas de demostración (solo con DEMO_MODE).")
@api_view(["GET"])
@permission_classes([AllowAny])
def demo_info(request):
    """Tells the frontend whether to show the demo accounts."""
    if not settings.DEMO_MODE:
        return Response({"enabled": False})
    return Response({
        "enabled": True,
        "accounts": [{**account, "password": DEMO_PASSWORD} for account in DEMO_LOGIN_ACCOUNTS],
    })


urlpatterns = [
    path("health/", health_check, name="health-check"),
    path("demo/", demo_info, name="demo-info"),
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/refresh/", RefreshView.as_view(), name="token-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("schema/", SpectacularAPIView.as_view(permission_classes=[AllowAny]), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema", permission_classes=[AllowAny]), name="docs"),
    path("", include(router.urls)),
]
