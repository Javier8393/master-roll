FROM python:3.12-slim

WORKDIR /app

# Prevents Python from writing .pyc cache files
ENV PYTHONDONTWRITEBYTECODE=1
# Ensures logs appear immediately without buffering
ENV PYTHONUNBUFFERED=1

RUN pip install --no-cache-dir --upgrade pip

# Copy dependencies first to leverage Docker layer caching
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Static files are collected at build time (no database needed).
RUN DJANGO_SECRET_KEY=build-only DATABASE_URL=sqlite:////tmp/build.sqlite3 python manage.py collectstatic --noinput

# Run as an unprivileged user.
RUN useradd --create-home --uid 10001 app && chown -R app /app
USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import os, urllib.request as u; h = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost').split(',')[0].strip().lstrip('.') or 'localhost'; u.urlopen(u.Request(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/api/v1/health/', headers={'Host': h}), timeout=4)"

# Production command (Render, Railway, Fly.io...). Migrations are NOT run
# here: run `sh release.sh` once per deploy. docker-compose.yml overrides
# this with runserver for development.
CMD ["sh", "-c", "gunicorn config.wsgi --bind 0.0.0.0:${PORT:-8000} --workers 2"]
