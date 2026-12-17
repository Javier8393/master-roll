import pytest
from django.core.management import call_command
from rest_framework.test import APIClient


@pytest.fixture
def demo(db, settings):
    settings.DEMO_MODE = True
    call_command("seed_demo", verbosity=0)


@pytest.fixture
def client_for(db):
    """Returns an API client authenticated as the given username."""
    from django.contrib.auth import get_user_model

    def make(username):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.get(username=username))
        return client

    return make


@pytest.fixture
def anon():
    return APIClient()
