FROM python:3.12-slim

WORKDIR /app

# Prevents Python from writing .pyc cache files
ENV PYTHONDONTWRITEBYTECODE=1
# Ensures logs appear immediately without buffering
ENV PYTHONUNBUFFERED=1

RUN pip install --upgrade pip

# Copy dependencies first to leverage Docker layer caching
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

EXPOSE 8000

# Production command (Render, Railway, Fly.io...). docker-compose.yml
# overrides it with runserver for development.
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py collectstatic --noinput && gunicorn config.wsgi --bind 0.0.0.0:${PORT:-8000} --workers 2"]
