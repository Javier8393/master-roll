# Master Roll · frontend

React 19 + TypeScript + Vite 6 + Tailwind CSS 4. Puesta en marcha, pruebas y arquitectura general en el [README principal](../README.md).

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo; reenvía `/api`, `/admin` y `/static` a `MR_BACKEND_URL` (por defecto `http://127.0.0.1:8000`) |
| `pnpm lint` · `pnpm typecheck` | ESLint y TypeScript |
| `pnpm test` | Vitest: reglas de la vista previa y cliente HTTP (refresco de tokens, errores) |
| `pnpm build` | Comprobación de tipos y build de producción en `dist/` |
| `pnpm e2e` | Playwright contra servidores ya arrancados (`E2E_BASE_URL`, `E2E_DATABASE_URL`; ver README principal) |

## Estructura de `src/`

- `api/client.ts`: instancia de Axios, tokens, refresco ante un 401 y `parseError` (formato `{detail, fields}` de la API).
- `api/services.ts`: llamadas tipadas por recurso (personajes, campañas, usuarios). Las páginas usan esto en lugar de construir URLs.
- `api/types.ts`: tipos de las respuestas.
- `auth/AuthContext.tsx`: sesión; solo se cierra si el servidor rechaza el token de refresco.
- `lib/useApi.ts` (lecturas con estados de carga/error) y `lib/useAction.ts` (mutaciones con mensaje de resultado).
- `lib/rules.ts`: copia de las reglas para la vista previa; el backend recalcula y manda.

En producción, `VITE_API_URL` apunta al backend si no comparte origen con el frontend.
