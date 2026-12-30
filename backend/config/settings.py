from datetime import timedelta
from pathlib import Path

import environ

# ─── Paths ────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent

# ─── Environment variables ────────────────────────────────
# django-environ reads values from the .env file.
# env() calls below will raise an error if a required variable is missing.
env = environ.Env(
    DJANGO_DEBUG=(bool, False),
    DB_PORT=(int, 5432),
    DEMO_MODE=(bool, False),
)
environ.Env.read_env(BASE_DIR.parent / '.env')

# ─── Security ─────────────────────────────────────────────
SECRET_KEY = env('DJANGO_SECRET_KEY')
DEBUG = env('DJANGO_DEBUG')
ALLOWED_HOSTS = env.list('DJANGO_ALLOWED_HOSTS', default=['localhost', '127.0.0.1'])

# ─── Applications ─────────────────────────────────────────
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third-party
    'rest_framework',
    'corsheaders',
    'rest_framework_simplejwt.token_blacklist',
    'drf_spectacular',
    # Local apps
    'users',
    'game',
    'characters',
    'campaigns',
]

AUTH_USER_MODEL = 'users.User'

# ─── Middleware ────────────────────────────────────────────
# corsheaders middleware must be placed before CommonMiddleware.
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# ─── Database ─────────────────────────────────────────────
# Platforms such as Render or Railway provide a single DATABASE_URL;
# local development and Docker Compose use the DB_* variables.
if env('DATABASE_URL', default=None):
    DATABASES = {'default': env.db('DATABASE_URL')}
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': env('DB_NAME'),
            'USER': env('DB_USER'),
            'PASSWORD': env('DB_PASSWORD'),
            'HOST': env('DB_HOST'),
            'PORT': env('DB_PORT'),
        }
    }
DATABASES['default']['CONN_MAX_AGE'] = 60

# ─── Password validation ──────────────────────────────────
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# ─── Internationalization ─────────────────────────────────
LANGUAGE_CODE = 'es'
TIME_ZONE = 'Europe/Madrid'
USE_I18N = True
USE_TZ = True

# ─── Static files ─────────────────────────────────────────
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}

# ─── Default primary key ──────────────────────────────────
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ─── Cache ────────────────────────────────────────────────
# Throttling counters live in the cache. The default (local memory) is per
# process: with several gunicorn workers each one keeps its own counters.
# In production use a shared cache, e.g. CACHE_URL=dbcache://mr_cache
# (run `manage.py createcachetable`, done by release.sh) or a Redis URL.
CACHES = {'default': env.cache_url('CACHE_URL', default='locmemcache://')}

# ─── Django REST Framework ────────────────────────────────
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_THROTTLE_RATES': {
        # Login and register attempts per client IP.
        'auth': env('AUTH_THROTTLE_RATE', default='20/min'),
        # Login attempts per username, whatever the IP (slows down guessing one password).
        'login_user': env('LOGIN_USER_THROTTLE_RATE', default='20/min'),
        # Token refreshes per IP: normal use, kept apart from the login budget.
        'refresh': env('REFRESH_THROTTLE_RATE', default='60/min'),
    },
    # Number of trusted reverse proxies in front of Django. With 0, the client
    # IP is REMOTE_ADDR and X-Forwarded-For is ignored, so a client cannot
    # fake its address to dodge the throttling. Behind one proxy (nginx,
    # Render...) set it to 1.
    'NUM_PROXIES': env.int('NUM_PROXIES', default=0),
    'DEFAULT_PAGINATION_CLASS': None,
    'EXCEPTION_HANDLER': 'config.exceptions.exception_handler',
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=15),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
}

SPECTACULAR_SETTINGS = {
    'TITLE': 'Master Roll API',
    'DESCRIPTION': 'API REST para gestionar personajes y campañas de rol de mesa.',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
    'ENUM_NAME_OVERRIDES': {
        'AbilityKindEnum': 'game.models.Ability.Kind',
        'CampaignEventKindEnum': 'campaigns.models.CampaignEvent.Kind',
    },
}

# Demo mode: shows the one-click demo accounts on the login page.
DEMO_MODE = env('DEMO_MODE')

# ─── CORS ─────────────────────────────────────────────────
CORS_ALLOWED_ORIGINS = env.list('CORS_ALLOWED_ORIGINS', default=[])
CSRF_TRUSTED_ORIGINS = env.list('CSRF_TRUSTED_ORIGINS', default=[])

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = env.bool('SECURE_SSL_REDIRECT', default=True)
    # The container healthcheck calls the app over plain HTTP from inside.
    SECURE_REDIRECT_EXEMPT = [r'^api/v1/health/$']
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30
    SECURE_HSTS_INCLUDE_SUBDOMAINS = env.bool('SECURE_HSTS_INCLUDE_SUBDOMAINS', default=True)
    # Preloading is a commitment for the whole domain: opt in explicitly.
    SECURE_HSTS_PRELOAD = env.bool('SECURE_HSTS_PRELOAD', default=False)
    SECURE_CONTENT_TYPE_NOSNIFF = True

# ─── Logging ──────────────────────────────────────────────
# Everything goes to the console (Docker and hosting platforms collect it).
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'simple': {'format': '{asctime} {levelname} {name}: {message}', 'style': '{'},
    },
    'handlers': {
        'console': {'class': 'logging.StreamHandler', 'formatter': 'simple'},
    },
    'root': {'handlers': ['console'], 'level': env('LOG_LEVEL', default='INFO')},
    'loggers': {
        'django.db.backends': {'level': 'WARNING'},
    },
}
