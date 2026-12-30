import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api, parseError } from '../api/client'
import type { DemoAccount } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { D20, Field } from '../components/ui'

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden lg:block">
        <D20 className="size-20 text-brand-400 drop-shadow-[0_0_25px_rgb(236_53_70/0.35)]" />
        <p className="eyebrow mt-8">Gestor de campañas de rol de mesa</p>
        <h1 className="mt-3 text-5xl leading-tight">Tu mesa de rol, sin hojas de papel perdidas.</h1>
        <ul className="mt-8 space-y-3 text-slate-300">
          <li>⚔️ Crea personajes con raza, oficio y puntos de estadística.</li>
          <li>📜 Únete a campañas y sigue su historial de sesión.</li>
          <li>🎲 Como máster, aplica daño, curación y experiencia en tiempo de juego.</li>
        </ul>
      </section>
      <section className="card mx-auto w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3 lg:hidden">
          <D20 className="size-10 text-brand-400" />
          <span className="font-display text-xl font-bold">Master Roll</span>
        </div>
        <h2 className="text-2xl">{title}</h2>
        <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  )
}

export function LoginPage() {
  const { user, login, loggedOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // After an explicit logout, the next person starts on the dashboard.
  const from = loggedOut ? '/' : ((location.state as { from?: string } | null)?.from ?? '/')
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [demo, setDemo] = useState<DemoAccount[]>([])

  useEffect(() => {
    api.get('/demo/').then(({ data }) => data.enabled && setDemo(data.accounts)).catch(() => {})
  }, [])

  if (user) return <Navigate to={from} replace />

  async function enter(username: string, password: string, key: string) {
    setBusy(key)
    setError(null)
    try {
      await login(username, password)
      navigate(from, { replace: true })
    } catch (err) {
      // The API answers wrong credentials with "Usuario o contraseña incorrectos.".
      setError(parseError(err).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <AuthShell title="Entrar" subtitle={demo.length > 0 ? 'Accede con tu cuenta o prueba una cuenta de demostración.' : 'Accede con tu cuenta.'}>
      {demo.length > 0 && (
        <div className="mb-6">
          <p className="label">Probar sin registrarse</p>
          <div className="grid gap-2">
            {demo.map((account) => (
              <button
                key={account.username}
                type="button"
                className="btn-ghost h-auto justify-start py-2.5 text-left"
                disabled={busy !== null}
                onClick={() => enter(account.username, account.password, account.username)}
              >
                <D20 className="size-6 shrink-0 text-brand-400" />
                <span>
                  <span className="block">Entrar como {account.label}</span>
                  <span className="block text-xs font-normal text-slate-400">{account.description}</span>
                </span>
                {busy === account.username && <span className="ml-auto text-xs text-slate-400">Entrando…</span>}
              </button>
            ))}
          </div>
          <p className="my-5 flex items-center gap-3 text-xs text-slate-500 before:h-px before:flex-1 before:bg-night-700 after:h-px after:flex-1 after:bg-night-700">o con tu cuenta</p>
        </div>
      )}
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          enter(form.username, form.password, 'form')
        }}
      >
        <Field id="username" label="Nombre de usuario">
          <input id="username" className="input" autoComplete="username" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </Field>
        <Field id="password" label="Contraseña">
          <input id="password" type="password" className="input" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {error && <p role="alert" className="text-sm text-ember-500">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy !== null}>
          {busy === 'form' ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        ¿No tienes cuenta? <Link to="/registro" className="text-brand-300 underline">Regístrate</Link>
      </p>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', alias: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage(null)
    try {
      await register(form.username, form.alias, form.password)
      navigate('/', { replace: true })
    } catch (err) {
      const { message, fields } = parseError(err)
      setErrors(fields)
      setMessage(message)
    } finally {
      setBusy(false)
    }
  }

  const field = (name: 'username' | 'alias' | 'password', label: string, type: string, auto: string, hint?: string) => (
    <Field id={name} label={label} error={errors[name]} hint={hint}>
      <input
        id={name}
        type={type}
        className="input"
        autoComplete={auto}
        required
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : hint ? `${name}-hint` : undefined}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      />
    </Field>
  )

  return (
    <AuthShell title="Crear cuenta" subtitle="Todas las cuentas empiezan como jugador.">
      <form className="space-y-4" onSubmit={submit} noValidate>
        {field('username', 'Nombre de usuario', 'text', 'username', 'Debe ser único. Lo usarás para iniciar sesión.')}
        {field('alias', 'Alias', 'text', 'nickname', 'Es el nombre que verán los demás. Puede repetirse.')}
        {field('password', 'Contraseña', 'password', 'new-password', 'Mínimo 8 caracteres, que no sea solo números ni una contraseña común.')}
        {message && !Object.keys(errors).some((k) => k in form) && <p role="alert" className="text-sm text-ember-500">{message}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        ¿Ya tienes cuenta? <Link to="/entrar" className="text-brand-300 underline">Entra</Link>
      </p>
    </AuthShell>
  )
}
