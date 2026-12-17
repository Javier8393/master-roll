import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// In development and local preview the frontend and the API share an origin:
// Vite forwards /api/, /admin/ and /static/ to Django, so no CORS is needed.
// The trailing slash matters: keys are prefixes, and "/admin" would also send
// the React page /administracion to Django.
// In production set VITE_API_URL to the backend URL instead.
const backend = process.env.MR_BACKEND_URL ?? 'http://127.0.0.1:8000'
const proxy = Object.fromEntries(['/api/', '/admin/', '/static/'].map((path) => [path, { target: backend, changeOrigin: false }]))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
})
