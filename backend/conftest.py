import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.db import connections
from rest_framework.test import APIClient


@pytest.fixture(scope="session")
def django_db_setup(django_db_setup, django_db_blocker):
    """Loads the demo data once per test run.

    Regular tests run inside a transaction that is rolled back, so they all
    start from the same data without re-seeding (it used to take most of the
    run time).
    """
    with django_db_blocker.unblock():
        call_command("seed_demo", force=True, verbosity=0)


@pytest.fixture
def demo(db):
    """Demo data (already loaded by ``django_db_setup``)."""


@pytest.fixture
def demo_tx(transactional_db):
    """Demo data for tests that need real commits (concurrency tests).

    pytest-django flushes the database after each transactional test, so the
    data is loaded again here. Transactional tests run after the regular ones.
    """
    call_command("seed_demo", force=True, verbosity=0)
    yield
    # Threads open their own connections; close them so the flush is not blocked.
    connections.close_all()


@pytest.fixture(autouse=True)
def _plain_static_storage(settings):
    # The manifest storage needs `collectstatic`; tests render Django admin pages without it.
    settings.STORAGES = {**settings.STORAGES, "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}


@pytest.fixture(autouse=True)
def _clear_cache():
    # Throttling counters live in the cache: every test starts with a clean slate.
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def client_for(db):
    """Returns an API client authenticated as the given username."""

    def make(username):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.get(username=username))
        return client

    return make


@pytest.fixture
def anon():
    return APIClient()


@pytest.fixture
def concurrently():
    """Runs ``fn(i)`` in ``n`` threads that start at the same time.

    Returns the results in order. Each thread closes its own database
    connection when it finishes.
    """
    import threading

    def run(fn, n):
        barrier = threading.Barrier(n)
        results = [None] * n

        def worker(i):
            try:
                barrier.wait()
                results[i] = fn(i)
            except Exception as exc:  # noqa: BLE001 - reported to the test as a result
                results[i] = exc
            finally:
                connections.close_all()

        threads = [threading.Thread(target=worker, args=(i,)) for i in range(n)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        return results

    return run
