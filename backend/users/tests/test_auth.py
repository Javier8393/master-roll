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
    res = anon.post("/api/v1/auth/register/", {"username": "nueva", "email": "Nueva@Ejemplo.com", "password": "una-clave-larga-42"}, format="json")
    assert res.status_code == 201, res.data
    assert res.data["user"]["email"] == "nueva@ejemplo.com"
    login = anon.post("/api/v1/auth/login/", {"username": "nueva", "password": "una-clave-larga-42"}, format="json")
    assert login.status_code == 200
    anon.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
    me = anon.get("/api/v1/auth/me/").data
    assert me["username"] == "nueva" and me["has_master_access"] is False
    assert anon.post("/api/v1/auth/logout/", {"refresh": login.data["refresh"]}, format="json").status_code == 205
    # The refresh token is blacklisted after logout.
    assert anon.post("/api/v1/auth/refresh/", {"refresh": login.data["refresh"]}, format="json").status_code == 401


def test_register_rejects_weak_password_and_duplicate_email(demo, anon):
    weak = anon.post("/api/v1/auth/register/", {"username": "x1", "email": "x1@e.com", "password": "12345678"}, format="json")
    assert weak.status_code == 400
    dup = anon.post("/api/v1/auth/register/", {"username": "x2", "email": "JUGADORA@demo.local", "password": "otra-clave-larga-42"}, format="json")
    assert dup.status_code == 400 and "email" in dup.data


def test_admin_grants_master_and_cannot_demote_self(demo, client_for):
    admin = client_for("admin")
    bruno = User.objects.get(username="bruno")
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
