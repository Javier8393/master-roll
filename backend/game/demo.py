"""Demo accounts shared by ``seed_demo`` and the ``/api/v1/demo/`` endpoint."""

DEMO_PASSWORD = "demo-master-roll"

# Demo accounts are recognised by this email domain, never by username alone.
DEMO_EMAIL_DOMAIN = "@demo.local"

# Accounts offered on the login page when DEMO_MODE is on.
DEMO_LOGIN_ACCOUNTS = [
    {"username": "jugadora", "label": "Jugadora", "description": "Crea personajes y únete a campañas."},
    {"username": "master", "label": "Máster", "description": "Dirige campañas: daño, curación y experiencia."},
    {"username": "admin", "label": "Administrador", "description": "Gestiona razas, oficios, estadísticas y usuarios."},
]
