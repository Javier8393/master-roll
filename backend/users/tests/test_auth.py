import pytest
from django.contrib.auth import get_user_model

pytestmark = pytest.mark.django_db
User = get_user_model()


def test_permission_properties_follow_the_design():
    player = User(username="p", is_master=False, is_admin=False)
    master = User(username="m", is_master=True)
    admin = User(username="a", is_admin=True)
    assert player.has_player_access and not player.has_master_access and not player.has_admin_access
    assert master.has_master_access and not master.has_admin_access
    assert admin.has_master_access and admin.has_admin_access
    inactive = User(username="x", is_admin=True, is_active=False)
    assert not inactive.has_admin_access


def test_register_login_me_and_logout(anon):
    res = anon.post("/api/v1/auth/register/", {"username": "nueva", "alias": "  Luna Azul  ", "password": "una-clave-larga-42"}, format="json")
    assert res.status_code == 201, res.data
    assert res.data["user"]["alias"] == "Luna Azul"
    assert "email" not in res.data["user"]
    assert anon.post("/api/v1/auth/login/", {"username": "Luna Azul", "password": "una-clave-larga-42"}, format="json").status_code == 401
    login = anon.post("/api/v1/auth/login/", {"username": "nueva", "password": "una-clave-larga-42"}, format="json")
    assert login.status_code == 200
    anon.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
    me = anon.get("/api/v1/auth/me/").data
    assert me["username"] == "nueva" and me["has_master_access"] is False
    assert me["alias"] == "Luna Azul" and "email" not in me
    assert anon.post("/api/v1/auth/logout/", {"refresh": login.data["refresh"]}, format="json").status_code == 205
    # The refresh token is blacklisted after logout.
    assert anon.post("/api/v1/auth/refresh/", {"refresh": login.data["refresh"]}, format="json").status_code == 401


def test_register_rejects_weak_password(anon):
    weak = anon.post("/api/v1/auth/register/", {"username": "x1", "alias": "Luna", "password": "12345678"}, format="json")
    assert weak.status_code == 400


@pytest.mark.parametrize("extra", [{}, {"alias": "   "}, {"alias": "a" * 151}])
def test_registration_requires_an_alias(anon, extra):
    data = {"username": "x2", "password": "otra-clave-larga-42", **extra}
    res = anon.post("/api/v1/auth/register/", data, format="json")
    assert res.status_code == 400 and "alias" in res.data["fields"]


def test_admin_grants_master_and_cannot_demote_self(demo, client_for):
    admin = client_for("admin")
    bruno = User.objects.get(username="bruno")
    profile = admin.get(f"/api/v1/admin/users/{bruno.id}/").data
    assert profile["alias"] == bruno.alias and "email" not in profile
    assert admin.patch(f"/api/v1/admin/users/{bruno.id}/", {"is_master": True}, format="json").status_code == 200
    bruno.refresh_from_db()
    assert bruno.has_master_access
    me = User.objects.get(username="admin")
    assert admin.patch(f"/api/v1/admin/users/{me.id}/", {"is_admin": False}, format="json").status_code == 400
    assert client_for("master").get("/api/v1/admin/users/").status_code == 403


def test_demo_endpoint_is_hidden_when_demo_mode_is_off(anon, settings):
    settings.DEMO_MODE = False
    assert anon.get("/api/v1/demo/").data == {"enabled": False}


def test_api_docs_are_public(anon, db):
    assert anon.get("/api/v1/schema/").status_code == 200


LOGIN = "/api/v1/auth/login/"
WRONG = {"username": "jugadora", "password": "incorrecta"}


def test_login_throttle_ignores_spoofed_forwarded_for(demo, anon):
    """MR-04: a client cannot reset its counter by changing X-Forwarded-For."""
    # A different username each time, so only the per-IP limit applies.
    statuses = [
        anon.post(LOGIN, {"username": f"nadie{i}", "password": "x"}, format="json", HTTP_X_FORWARDED_FOR=f"10.0.0.{i}").status_code
        for i in range(21)
    ]
    assert statuses[:20] == [401] * 20
    assert statuses[20] == 429


def test_login_throttle_per_username_across_ips(demo, anon):
    """MR-04: guessing one account's password from many addresses is limited too."""
    statuses = [anon.post(LOGIN, WRONG, format="json", REMOTE_ADDR=f"10.0.1.{i}").status_code for i in range(21)]
    assert statuses[20] == 429


def test_refresh_does_not_consume_the_login_budget(demo, anon):
    good = anon.post(LOGIN, {"username": "jugadora", "password": "demo-master-roll"}, format="json").data
    for _ in range(20):
        anon.post(LOGIN, WRONG, format="json")
    assert anon.post(LOGIN, WRONG, format="json").status_code == 429
    assert anon.post("/api/v1/auth/refresh/", {"refresh": good["refresh"]}, format="json").status_code == 200


def test_throttled_message_is_in_spanish(demo, anon):
    for _ in range(21):
        res = anon.post(LOGIN, WRONG, format="json")
    assert res.status_code == 429
    assert res.data["detail"].startswith("Demasiados intentos")


def test_wrong_credentials_message_is_in_spanish(demo, anon):
    res = anon.post(LOGIN, WRONG, format="json")
    assert res.status_code == 401
    assert res.data == {"detail": "Usuario o contraseña incorrectos."}


def test_logout_with_expired_access_token_revokes_refresh(demo, anon):
    """MR-08: logging out must work even when the access token has expired."""
    tokens = anon.post(LOGIN, {"username": "jugadora", "password": "demo-master-roll"}, format="json").data
    anon.credentials(HTTP_AUTHORIZATION="Bearer expired.token.value")
    assert anon.post("/api/v1/auth/logout/", {"refresh": tokens["refresh"]}, format="json").status_code == 205
    anon.credentials()
    res = anon.post("/api/v1/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
    assert res.status_code == 401
    assert res.data["detail"] == "La sesión ha caducado o no es válida. Vuelve a entrar."


def test_usernames_are_unique_ignoring_case(demo, anon):
    """MR-18: «Jugadora» cannot impersonate «jugadora»."""
    res = anon.post("/api/v1/auth/register/", {"username": "Jugadora", "alias": "Otra", "password": "otra-clave-larga-42"}, format="json")
    assert res.status_code == 400
    assert res.data["fields"]["username"] == ["Ya existe una cuenta con ese nombre de usuario."]


def test_alias_can_repeat_and_registration_does_not_store_email(anon):
    for name in ("uno", "dos"):
        data = {"username": name, "alias": "Luna Azul", "password": "otra-clave-larga-42", "email": "ignored@demo.local"}
        res = anon.post("/api/v1/auth/register/", data, format="json")
        assert res.status_code == 201, res.data
    assert User.objects.filter(alias="Luna Azul", email="").count() == 2


def test_shared_alias_does_not_give_ownership(demo, client_for):
    from campaigns.models import Campaign
    from characters.models import Character

    User.objects.filter(username__in=["master", "jugadora"]).update(alias="Luna Azul")
    master = client_for("master")
    mage = Character.objects.get(name="Elandra Vientoalto")
    url = f"/api/v1/characters/{mage.pk}/"
    sheet = master.get(url).data
    assert sheet["owner"] == "Luna Azul" and sheet["owner_id"] == mage.user_id
    assert master.patch(url, {"name": "Otro nombre"}, format="json").status_code == 403
    campaign = Campaign.objects.get(name="La cripta de Valdren")
    detail = master.get(f"/api/v1/campaigns/{campaign.pk}/").data
    assert detail["master_name"] == "Luna Azul" and detail["master_id"] == campaign.master_id
    participant = next(p for p in detail["participants"] if p["id"] == mage.pk)
    assert participant["owner"] == "Luna Azul" and participant["owner_id"] == mage.user_id
    assert participant["owner_id"] != detail["master_id"]


def _django_admin_status(username):
    from django.test import Client

    client = Client()
    client.force_login(User.objects.get(username=username))
    return client.get("/admin/game/stat/").status_code


def test_granting_admin_gives_access_to_content_management(demo, client_for):
    """MR-06: a promoted admin can manage stats, races and jobs in Django admin."""
    bruno = User.objects.get(username="bruno")
    assert client_for("admin").patch(f"/api/v1/admin/users/{bruno.id}/", {"is_admin": True}, format="json").status_code == 200
    bruno.refresh_from_db()
    assert bruno.is_staff and not bruno.is_superuser
    assert _django_admin_status("bruno") == 200


def test_revoking_admin_removes_django_admin_access(demo, client_for):
    """MR-06: revoking admin also removes staff and superuser rights."""
    carla = User.objects.get(username="carla")
    carla.is_admin = carla.is_superuser = True
    carla.save()
    assert _django_admin_status("carla") == 200
    assert client_for("admin").patch(f"/api/v1/admin/users/{carla.id}/", {"is_admin": False}, format="json").status_code == 200
    carla.refresh_from_db()
    assert not carla.is_staff and not carla.is_superuser
    assert _django_admin_status("carla") == 302


def test_createsuperuser_is_a_game_admin(db):
    user = User.objects.create_superuser("root", alias="Dirección", password="una-clave-larga-42")
    assert user.is_admin and user.is_staff and user.is_superuser


def test_django_admin_creates_users_without_email(client):
    client.force_login(User.objects.create_superuser("root", alias="Dirección", password="una-clave-larga-42"))
    url = "/admin/users/user/add/"
    fields = client.get(url).context["adminform"].form.fields
    assert "alias" in fields and "email" not in fields
    data = {"username": "nuevo", "alias": "Dirección", "password1": "otra-clave-larga-42", "password2": "otra-clave-larga-42"}
    assert client.post(url, data).status_code == 302
    user = User.objects.get(username="nuevo")
    assert user.alias == "Dirección" and user.check_password(data["password1"])
    fields = client.get(f"/admin/users/user/{user.pk}/change/").context["adminform"].form.fields
    assert "alias" in fields and "email" not in fields


def test_unhandled_errors_return_json(rf):
    from config.exceptions import exception_handler

    response = exception_handler(RuntimeError("boom"), {"view": None, "request": rf.get("/")})
    assert response.status_code == 500
    assert response.data == {"detail": "Error interno del servidor."}
