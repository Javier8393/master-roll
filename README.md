# Master Roll

Aplicación web para gestionar personajes y campañas de rol de mesa. Los jugadores crean personajes (raza, oficio y reparto de puntos) y se unen a campañas; el máster aplica daño, curación y experiencia durante la sesión, y todo queda en el diario de la campaña.

![Panel del máster](docs/img/panel-master.png)

## Qué se puede hacer

| Rol | Funcionalidades |
|---|---|
| **Jugador** (todas las cuentas) | Registro e inicio de sesión · crear personajes en 4 pasos con vista previa de estadísticas y vida · ficha con barras de vida y experiencia · gastar los puntos ganados al subir de nivel · unirse a campañas y abandonarlas · compendio de reglas |
| **Máster** | Crear campañas · panel del máster: daño, curación y experiencia (con subida de nivel automática) · diario de campaña |
| **Administrador** | Conceder o retirar permisos de máster y administrador, desactivar cuentas · editar estadísticas, razas y oficios (API y Django admin) |

Reglas implementadas (de [docs/database-design.md](docs/database-design.md)): estadística final = raza + oficio + puntos; vida máxima = Resistencia × 10; 10 puntos iniciales y 5 por nivel; subir del nivel N cuesta N × 100 XP. Los valores derivados se calculan en el backend y no se guardan.

## Stack

- **Backend:** Python 3.12, Django 5.2 LTS, Django REST Framework, SimpleJWT, PostgreSQL, drf-spectacular (OpenAPI)
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router 7, Axios
- **Calidad:** pytest (35 tests de API y reglas), Vitest, Playwright + axe (16 pruebas end-to-end en escritorio y móvil), GitHub Actions
- **Infraestructura:** Docker Compose

## Puesta en marcha

### Opción A: Docker

```bash
cp .env.example .env        # cambia DJANGO_SECRET_KEY y las credenciales de la base de datos
docker compose up --build
```

Frontend en http://localhost:5173 · API en http://localhost:8000/api/v1/ · documentación interactiva en http://localhost:8000/api/v1/docs/

Con `DEMO_MODE=True` se cargan datos ficticios y la pantalla de entrada ofrece tres cuentas de demostración (jugadora, máster y administrador; contraseña `demo-master-roll`).

### Opción B: sin Docker

Necesitas Python 3.12, Node 20+, pnpm 10 y un PostgreSQL accesible.

```bash
cp .env.example .env        # DB_HOST=localhost y tus credenciales
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo  # datos de demostración (borra personajes y campañas)
python manage.py runserver

cd ../frontend
pnpm install
pnpm dev                    # http://localhost:5173, redirige /api al backend
```

## Pruebas

```bash
cd backend && pytest -q                  # API, permisos y reglas del juego
cd frontend && pnpm test                 # cálculo de la vista previa
cd frontend && pnpm e2e                  # end-to-end: backend y frontend arrancados
```

## API

Todas las rutas van bajo `/api/v1/`. Autenticación con JWT (`Authorization: Bearer <token>`); el token de acceso dura 15 minutos y el de refresco 7 días, que rota y se invalida al cerrar sesión.

| Método | Ruta | Quién | Descripción |
|---|---|---|---|
| POST | `auth/register/`, `auth/login/`, `auth/refresh/`, `auth/logout/` | Público / usuario | Cuenta y sesión (limitado a 20 peticiones/min) |
| GET | `auth/me/` | Usuario | Usuario actual y permisos |
| GET · POST · PATCH · DELETE | `stats/`, `races/`, `jobs/` | Leer: usuario · escribir: admin | Contenido del juego; borrar algo en uso devuelve 409 |
| GET · POST · PATCH · DELETE | `characters/` | Dueño | Personajes propios (borrar = desactivar) |
| POST | `characters/{id}/spend-points/` | Dueño | Gastar puntos de nivel |
| GET · POST · PATCH · DELETE | `campaigns/` | Leer: usuario · crear: máster | Campañas (`?mine=1` para las propias) |
| POST | `campaigns/{id}/join/`, `leave/` | Dueño del personaje | Entrar o salir con un personaje |
| POST | `campaigns/{id}/characters/{cid}/hp/`, `experience/` | Máster de la campaña | Daño/curación y experiencia |
| GET · PATCH | `admin/users/` | Admin | Permisos y activación de cuentas |

El esquema completo está en `/api/v1/schema/` y se puede probar desde `/api/v1/docs/`.

## Estructura

```
master-roll/
├── backend/
│   ├── config/        # settings, URLs, healthcheck
│   ├── users/         # usuario propio, permisos, auth JWT, gestión de usuarios
│   ├── game/          # estadísticas, razas, oficios + comando seed_demo
│   ├── characters/    # personajes, reglas de cálculo (rules.py)
│   └── campaigns/     # campañas, participantes, diario, panel del máster (services.py)
├── frontend/src/
│   ├── api/           # cliente Axios con refresco de token y tipos
│   ├── auth/          # contexto de sesión
│   ├── components/    # UI reutilizable
│   ├── lib/           # reglas para la vista previa, hook useApi
│   └── pages/
└── docs/              # definición, diseño de base de datos, hoja de ruta y decisiones
```

## Estado respecto a la hoja de ruta

Hechas las fases 0-13 salvo la 12 (inventario). Pendientes: inventario y objetos (12), enemigos (14) y funciones avanzadas (15). Detalle y decisiones en [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md).

## Autoría

La definición del proyecto, el diseño de la base de datos, la hoja de ruta y las fases 0-2 son de Javier Galera. Las fases 3-13 se implementaron en diciembre de 2026 en una revisión guiada que sigue ese diseño; el historial de Git separa ambos trabajos.
