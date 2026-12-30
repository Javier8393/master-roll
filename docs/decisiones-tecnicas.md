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
| Unirse a una campaña bloquea la fila de la campaña; gastar puntos bloquea la del personaje (`characters/services.py`) | Con dos peticiones a la vez, las comprobaciones de plazas, duplicados y puntos disponibles se hacían fuera de la transacción y se saltaban (auditoría). La restricción única de participante queda como red de seguridad y responde 400, nunca 500. |
| Restricciones en la base de datos: plazas 1-12, nivel ≥ 1, edad 1-1000, nombre de usuario único sin distinguir mayúsculas, nombre de estadística único | La base de datos protege los datos aunque falle una validación. «Puntos disponibles ≥ 0» no se puede expresar como CHECK (depende de varias filas y del nivel) y no se guarda (principio de no guardar valores derivados): lo garantiza el bloqueo anterior. |
| Solo el máster que sigue siendo máster (o un admin) controla su campaña | Un máster degradado conservaba el control. El serializer expone `can_manage` para que la interfaz no lo calcule. |
| Cerrar una campaña conserva participantes y diario, pero desaparece de las fichas | Mantiene el historial sin enlaces rotos. |
| El código de una estadística no se puede cambiar y la vida actual se limita a la máxima al leerla | Las reglas buscan Resistencia por su código (`endurance`); cambiar contenido podía dejar personajes con más vida que la máxima. |
| `is_admin` es la única fuente de verdad: `is_staff` lo sigue y retirarlo quita también `is_superuser` (`User.save`); los admins tienen permisos sobre la app `game` en Django admin sin ser superusuarios | Alternativa más sencilla que reescribir en React la gestión de estadísticas, razas y oficios, que Django admin ya resuelve (con modificadores en línea). Antes, un admin nombrado desde la app no podía entrar en Django admin y uno degradado seguía siendo superusuario. |
| Formato de error único `{detail, fields}` en español (`config/exceptions.py`) | Los 404 y los errores de SimpleJWT llegaban en inglés y con formas distintas; los 500 eran páginas HTML. |
| `seed_demo` sin `--reset` solo crea lo que falta y nunca borra ni modifica; `--reset` restaura únicamente los datos de las cuentas de demo y el catálogo sembrado | Antes borraba todos los personajes y campañas de cualquier usuario cada vez que arrancaba Docker con `DEMO_MODE=True`. El lanzador local lo ejecuta en cada arranque. |
| `health/` hace un `SELECT 1` y responde 503 si la base de datos no está disponible | Sin eso, la API se anunciaba «en línea» con PostgreSQL caído. Sin autenticación ni límite de peticiones para los monitores. |
| Diario de campaña (`CampaignEvent`) | De la fase 15 («registro de actividad»): da contexto en la demo con poco coste. |
| SimpleJWT: acceso 15 min, refresco 7 días con rotación y lista negra | El cierre de sesión invalida el token de refresco de verdad. |
| El cierre de sesión no exige token de acceso: la credencial es el propio token de refresco | Con el acceso caducado, el logout fallaba y el token de refresco seguía vivo 7 días. Quien tiene un token de refresco puede usarlo igualmente, así que poder revocarlo no da nada nuevo (como la revocación de tokens del RFC 7009). |
| Límite de intentos: login y registro 20/min por IP, login 20/min por nombre de usuario, refresco 60/min por IP; `NUM_PROXIES` (0 por defecto) y `CACHE_URL` | Con la configuración anterior bastaba con cambiar `X-Forwarded-For` para saltárselo. **Limitación:** con la caché por defecto (memoria local) cada proceso cuenta por separado; en producción con varios workers hay que usar una caché compartida (`dbcache://` o Redis). El límite por usuario permite a un atacante bloquear temporalmente el login de una cuenta concreta: es el precio de frenar ataques distribuidos. |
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
| Proxy de Vite (`/api`, `/admin`, `/static`) en desarrollo | Mismo origen, sin CORS en local. En producción se usa `VITE_API_URL`. La página de administración de React vive en `/administracion` para no chocar con `/admin` (Django admin). |
| Solo un 401 del endpoint de refresco cierra la sesión | Un error de red o un 500 al arrancar mantiene los tokens y muestra «Reintentar». El refresco se comparte entre peticiones y, con Web Locks, entre pestañas (los tokens de refresco rotan). |
| Servicios por recurso (`src/api/services.ts`) y hook `useAction` | Las páginas no construyen URLs ni repiten el patrón de mensaje/ocupado/error. |
| Copia de las reglas en `src/lib/rules.ts` | Solo para la vista previa al crear personajes; tiene sus propios tests. |
| Interruptores de permisos optimistas en Administración | Responden al instante y se revierten si la API rechaza el cambio. |
| Accesibilidad: enlace «saltar al contenido», `role="meter"` en barras, `aria-live` en mensajes, objetivos táctiles de 44 px | Comprobado con axe en las pruebas e2e (WCAG 2 AA). |

## Pendiente

- Fase 12 (inventario y objetos), 14 (enemigos) y el resto de la 15.
- Cambio de contraseña y recuperación de acceso sin depender del correo electrónico.
- Paginación en los listados principales (hoy los volúmenes son pequeños; el diario de campaña ya está paginado).
- Pantallas propias en React para editar estadísticas, razas y oficios (hoy, Django admin).
- Confirmar los puntos **[REVISAR]**.
