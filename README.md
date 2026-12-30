# Master Roll

Aplicación web para gestionar personajes y campañas de rol de mesa. Los jugadores crean personajes (raza, oficio y reparto de puntos) y se unen a campañas; el máster aplica daño, curación y experiencia durante la sesión, y todo queda en el diario de la campaña.

![Panel del máster](docs/img/panel-master.png)

## Qué se puede hacer

Para registrarte necesitas un **nombre de usuario** único, un **alias** y una **contraseña**. Entra con tu nombre de usuario y contraseña. El alias es el nombre visible en personajes y campañas, y varias personas pueden usar el mismo. Las cuentas existentes reciben su nombre de usuario como alias inicial.

| Rol | Funcionalidades |
|---|---|
| **Jugador** (todas las cuentas) | Registro e inicio de sesión · crear personajes en 4 pasos con vista previa de estadísticas y vida · ficha con barras de vida y experiencia · editar nombre, edad y género · gastar los puntos ganados al subir de nivel · unirse a campañas y abandonarlas · compendio de reglas |
| **Máster** | Crear, editar y cerrar sus campañas · panel del máster: daño, curación y experiencia (con subida de nivel automática), retirar participantes · diario de campaña completo |
| **Administrador** | Todo lo del máster en cualquier campaña · conceder o retirar permisos de máster y administrador, desactivar cuentas (las cuentas se crean con el registro; no se borran) · editar estadísticas, razas y oficios (API y Django admin: el permiso de administrador da acceso a Django admin y retirarlo lo quita) |

La ficha suma raza, oficio, puntos y pasivas. Cada personaje empieza con 10 puntos y recibe 5 por nivel hasta el 10. Desde el nivel 5 su dueño puede elegir una [especialización permanente](docs/reglas-combate.md#especializaciones-de-jugador). El servidor calcula vida, iniciativa, daño base, defensa, reducción y esquiva. Las tiradas y el uso de habilidades activas se resuelven en mesa.

## Stack

- **Backend:** Python 3.12, Django 5.2 LTS, Django REST Framework, SimpleJWT, PostgreSQL, drf-spectacular (OpenAPI)
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router 7, Axios
- **Calidad:** pytest (tests de API, reglas, permisos y concurrencia), ruff, Vitest (reglas y cliente HTTP), Playwright + axe (pruebas end-to-end en escritorio y móvil), GitHub Actions
- **Infraestructura:** Docker Compose

## Puesta en marcha

### Opción A: Docker

```bash
cp .env.example .env        # cambia DJANGO_SECRET_KEY y las credenciales de la base de datos
docker compose up --build
```

Frontend en http://localhost:5173 · API en http://localhost:8000/api/v1/ · documentación interactiva en http://localhost:8000/api/v1/docs/

Arrancar el stack solo aplica migraciones: nunca siembra ni borra datos. Para la demo, pon `DEMO_MODE=True` en `.env` y ejecuta `docker compose exec backend python manage.py seed_demo`; la pantalla de entrada ofrecerá tres cuentas de demostración (jugadora, máster y administrador; contraseña `demo-master-roll`).

### Opción B: sin Docker

Necesitas Python 3.12, Node 20+, pnpm 10 y un PostgreSQL accesible.

```bash
cp .env.example .env        # DB_HOST=localhost, tus credenciales y DJANGO_DEBUG=True para desarrollo
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed_demo  # con DEMO_MODE=True: datos de demostración (ver abajo)
python manage.py runserver

cd ../frontend
pnpm install
pnpm dev                    # http://localhost:5173, redirige /api al backend
```

### Catálogo de juego sin usuarios de demostración

Tras migrar, ejecutar `docker compose exec backend python manage.py seed_catalog` o, desde `backend`, `python manage.py seed_catalog`. Carga los atributos, razas, oficios y las ramas iniciales sin crear usuarios ni campañas. Respeta las habilidades y ramas ya configuradas. En una instalación anterior, revisar primero si hay personajes de nivel superior a 10. El nuevo límite de la base de datos impide migrar esas fichas sin resolverlas previamente.

En **Administración** se accede a especializaciones y habilidades de Django. El catálogo inicial tiene 12 especializaciones y 68 habilidades. Para ver todas las opciones como jugador, abrir **Compendio**.

### Datos de demostración (`seed_demo`)

| Comando | Qué hace |
|---|---|
| `python manage.py seed_demo` | Crea **solo lo que falta**: el catálogo (estadísticas, razas y oficios), las cinco cuentas de demo y sus personajes y campañas de ejemplo. No borra ni modifica nada que ya exista, así que lo que hagan las visitas con las cuentas de demo se conserva. Se puede ejecutar en cada arranque. Necesita `DEMO_MODE=True`. |
| `python manage.py seed_demo --reset` | Reinicio explícito de la demo: borra los personajes y campañas de las cuentas de demo, restaura esas cuentas (mismos ids, así no se cierran sus sesiones; contraseña y permisos) y el catálogo sembrado, y vuelve a cargar los datos de ejemplo. Las cuentas de demo se reconocen por su nombre **y** el correo `@demo.local`: una cuenta real con el mismo nombre nunca se modifica. Nunca toca cuentas, personajes, campañas ni contenido de otros usuarios. Necesita `DEMO_MODE=True` (no basta con `DJANGO_DEBUG`: una base de desarrollo puede tener cuentas reales). |

`--force` se salta esas comprobaciones.

### Producción

`backend/Dockerfile` arranca gunicorn como usuario sin privilegios y no migra al arrancar: ejecuta `sh release.sh` (migraciones y tabla de caché) una vez por despliegue. Variables a revisar: `DJANGO_DEBUG=False`, `NUM_PROXIES` (número de proxies de confianza delante de Django; con 0 se ignora `X-Forwarded-For`) y `CACHE_URL` (caché compartida para que el límite de intentos de login sea común a todos los workers, p. ej. `dbcache://mr_cache`; por defecto es memoria local, un contador por proceso).

## Pruebas

```bash
cd backend && pytest -q && ruff check .  # API, permisos, reglas y concurrencia
cd frontend && pnpm lint && pnpm typecheck && pnpm test
```

### Pruebas end-to-end

Necesitan la API y el frontend arrancados contra una base de datos **solo para pruebas**: antes de cada prueba se restauran sus datos de demo.

```bash
createdb masterroll_e2e
cd backend
DATABASE_URL=postgres://usuario@localhost/masterroll_e2e DEMO_MODE=True python manage.py migrate
DATABASE_URL=postgres://usuario@localhost/masterroll_e2e DEMO_MODE=True python manage.py runserver 8050

cd frontend
MR_BACKEND_URL=http://127.0.0.1:8050 pnpm dev --port 5250
E2E_BASE_URL=http://127.0.0.1:5250 E2E_DATABASE_URL=postgres://usuario@localhost/masterroll_e2e pnpm e2e
```

## API

Todas las rutas van bajo `/api/v1/`. Autenticación con JWT (`Authorization: Bearer <token>`); el token de acceso dura 15 minutos y el de refresco 7 días, que rota y se invalida al cerrar sesión (también con el token de acceso caducado).

Los errores tienen siempre la forma `{"detail": "mensaje"}` y, en los de validación, `{"detail": "...", "fields": {"campo": ["mensaje"]}}`, en español.

| Método | Ruta | Quién | Descripción |
|---|---|---|---|
| POST | `auth/register/`, `auth/login/`, `auth/refresh/`, `auth/logout/` | Público | Cuenta y sesión. Login y registro: 20/min por IP y 20/min por usuario; refresco y logout: 60/min por IP |
| GET | `auth/me/` | Usuario | Usuario actual y permisos |
| GET | `health/` | Público | 200 `{"status": "ok"}` si la API y la base de datos responden; 503 `{"status": "error", "database": "unavailable"}` si la base de datos no |
| GET · POST · PATCH · DELETE | `stats/`, `races/`, `jobs/` | Leer: usuario · escribir: admin | Contenido del juego; borrar algo en uso devuelve 409 |
| GET · POST · PATCH · DELETE | `characters/` | Dueño | Personajes propios (borrar = desactivar) |
| POST | `characters/{id}/spend-points/` | Dueño | Gastar puntos de nivel |
| POST | `characters/{id}/specialize/` | Dueño | Elegir una rama del oficio a partir de nivel 5 con `{"specialization": id}`. La ficha devuelve la elección, el desglose de pasivas y los desbloqueos. |
| GET · POST · PATCH · DELETE | `campaigns/` | Leer: usuario · crear: máster · editar y cerrar: su máster o admin | Campañas (`?mine=1` para las propias; borrar = cerrar) |
| GET | `campaigns/{id}/events/?page=N` | Usuario | Diario completo, paginado de 30 en 30 |
| POST | `campaigns/{id}/join/`, `leave/` | Dueño del personaje | Entrar o salir con un personaje |
| POST · DELETE | `campaigns/{id}/characters/{cid}/hp/`, `experience/` · `campaigns/{id}/characters/{cid}/` | Máster de la campaña o admin | Daño/curación y experiencia · retirar al participante |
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
│   ├── api/           # cliente Axios con refresco de token, servicios por recurso y tipos
│   ├── auth/          # contexto de sesión
│   ├── components/    # UI reutilizable
│   ├── lib/           # reglas para la vista previa, hooks useApi y useAction
│   └── pages/
└── docs/              # definición, diseño de base de datos, hoja de ruta y decisiones
```

## Estado respecto a la hoja de ruta

**Hito 1 completado** · [Hoja de ruta de combate y progresión](docs/roadmap-combate.md) · [Reglas iniciales y ejemplos de cálculo](docs/reglas-combate.md). El próximo paso es el bestiario y la generación de variantes.

Hechas las fases 0-13 salvo la 12 (inventario), con estas diferencias respecto al texto de la hoja de ruta: la gestión de usuarios de la fase 4 no incluye crear ni borrar cuentas desde la administración (se crean con el registro y se desactivan), y el contenido del juego (estadísticas, razas y oficios) se edita con la API o con Django admin, sin pantallas propias en React. Pendientes: inventario y objetos (12, y por tanto dar o quitar objetos de la 13), enemigos (14) y funciones avanzadas (15). Detalle y decisiones en [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md).

## Autoría

La definición del proyecto, el diseño de la base de datos, la hoja de ruta y las fases 0-2 son de Javier Galera. Las fases 3-13 se implementaron en diciembre de 2026 en una revisión guiada que sigue ese diseño, igual que las correcciones posteriores de una auditoría independiente (concurrencia, sesión, seguridad y datos de demo); el historial de Git separa ambos trabajos.
