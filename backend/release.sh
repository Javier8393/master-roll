#!/bin/sh
# Release step: run ONCE per deploy (e.g. Render "pre-deploy command",
# `docker compose run --rm backend sh release.sh`), not on every container
# start, so several replicas do not race to migrate the database.
set -e
python manage.py migrate --noinput
# Creates the throttling cache table when CACHE_URL uses dbcache://; no-op otherwise.
python manage.py createcachetable
