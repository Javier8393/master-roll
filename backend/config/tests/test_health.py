"""The health check must report the database, not only the process."""

from unittest import mock

import pytest
from django.db import OperationalError

pytestmark = pytest.mark.django_db


def test_health_ok_when_the_database_answers(anon):
    res = anon.get("/api/v1/health/")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_health_503_when_the_database_is_down(anon):
    with mock.patch("config.views.connection.cursor", side_effect=OperationalError("connection refused")):
        res = anon.get("/api/v1/health/")
    assert res.status_code == 503
    assert res.json() == {"status": "error", "database": "unavailable"}


def test_health_ignores_invalid_credentials(anon):
    # Public and unauthenticated: a stale token in the client must not turn it into a 401.
    anon.credentials(HTTP_AUTHORIZATION="Bearer expired.token.value")
    assert anon.get("/api/v1/health/").status_code == 200
