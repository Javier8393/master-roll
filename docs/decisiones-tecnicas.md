# Decisiones técnicas (fases 3-13)

Decisiones tomadas al implementar la hoja de ruta. Las marcadas con **[REVISAR]** son huecos del diseño original que hubo que resolver y que conviene confirmar.

## Backend

| Decisión | Motivo |
|---|---|
| `users.User` hereda de `AbstractUser` con `is_master` / `is_admin` y propiedades `has_*_access` | Lo pide `project-definition.md`. Los permisos de DRF (`users/permissions.py`) usan siempre las propiedades, nunca los flags. |
| Un usuario desactivado pierde todos los permisos (`has_*_access` exige `is_active`) | Si no, un admin desactivado seguiría siéndolo en las comprobaciones. |
| Reglas en `characters/rules.py` como funciones puras | Se prueban sin base de datos y son la única fuente de verdad (el frontend solo hace una vista previa). |
| Valores derivados (`stats`, `max_hp`, `stat_points_available`, `xp_to_next_level`) calculados en el serializer | Principio de `database-design.md`: guardar datos de origen, no calculados. |
| **[REVISAR]** Vida máxima mínima de 10 (`MIN_MAX_HP`) | Con Resistencia 0 o negativa la fórmula daba 0 PV. |
| **[REVISAR]** La experiencia cuenta el progreso dentro del nivel actual y se reinicia al subir | La fórmula `xp_to_next_level = nivel × 100` admite las dos lecturas (acumulada o por nivel). |
| Al gastar puntos en Resistencia, la vida actual sube lo mismo que la máxima | Si no, subir Resistencia dejaría al personaje «herido». |
| Raza, oficio y puntos no se pueden cambiar tras crear el personaje | `database-design.md`: los cambios de oficio no entran en la primera versión y los puntos son permanentes. |
| Borrar personajes y campañas = desactivar (`is_active=False`) | Mantiene el historial. Contenido en uso (`PROTECT`) responde 409 con un mensaje claro. |
| Lógica del panel del máster en `campaigns/services.py` con `select_for_update` | Las vistas solo validan; el bloqueo evita que dos peticiones simultáneas pisen la vida o la experiencia. |
| Diario de campaña (`CampaignEvent`) | De la fase 15 («registro de actividad»): da contexto en la demo con poco coste. |
| SimpleJWT: acceso 15 min, refresco 7 días con rotación y lista negra | El cierre de sesión invalida el token de refresco de verdad. |
| Límite de 20 peticiones/min en registro, login y refresco | Frena ataques de fuerza bruta. |
| `drf-spectacular` para OpenAPI + Swagger UI | Documentación de la API generada del código; el CI falla si el esquema tiene avisos. |
| `psycopg` 3 en lugar de `psycopg2-binary` 2.9.9 | La versión fijada no tiene paquetes para Python recientes. |
| `DATABASE_URL` opcional además de `DB_*` | Las plataformas de despliegue dan una sola URL. |
| `DEMO_MODE` | Muestra las cuentas de demo y permite `seed_demo`, que sin él se niega a ejecutarse porque borra datos. |
| `LANGUAGE_CODE = 'es'`, `TIME_ZONE = 'Europe/Madrid'` | Los mensajes de validación llegan en español a la interfaz. |

## Frontend

| Decisión | Motivo |
|---|---|
| Tokens en `localStorage` | Simple y suficiente para un proyecto de aprendizaje. Alternativa más segura frente a XSS: refresh token en cookie `httpOnly` (requiere gestionar CSRF). |
| Interceptor de Axios que refresca el token una sola vez aunque fallen varias peticiones a la vez | Evita condiciones de carrera al caducar el token. |
| Hook `useApi` con `AbortController` | Cancela peticiones al cambiar de página y mantiene los datos anteriores mientras recarga. |
| Proxy de Vite (`/api`, `/admin`, `/static`) en desarrollo | Mismo origen, sin CORS en local. En producción se usa `VITE_API_URL`. |
| Copia de las reglas en `src/lib/rules.ts` | Solo para la vista previa al crear personajes; tiene sus propios tests. |
| Interruptores de permisos optimistas en Administración | Responden al instante y se revierten si la API rechaza el cambio. |
| Accesibilidad: enlace «saltar al contenido», `role="meter"` en barras, `aria-live` en mensajes, objetivos táctiles de 44 px | Comprobado con axe en las pruebas e2e (WCAG 2 AA). |

## Pendiente

- Fase 12 (inventario y objetos), 14 (enemigos) y el resto de la 15.
- Cambio de contraseña y recuperación por email.
- Paginación en listados (hoy los volúmenes son pequeños).
- Confirmar los puntos **[REVISAR]**.
