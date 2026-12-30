import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function D20({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M32 3 58 18v28L32 61 6 46V18Z" fill="currentColor" opacity=".15" />
      <path d="M32 3 58 18v28L32 61 6 46V18Zm0 0L18 26h28L32 3ZM6 18l12 8-12 20m52-28-12 8 12 20M18 26l14 35 14-35M18 26 6 46h52L46 26" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <text x="32" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor" fontFamily="Cinzel, serif">20</text>
    </svg>
  )
}

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-slate-400">
      <span className="size-5 animate-spin rounded-full border-2 border-brand-400 border-t-transparent" aria-hidden="true" />
      {label}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 border-ember-500/40 p-4 text-ember-500">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn-ghost" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <D20 className="size-12 text-brand-500/70" />
      <h3 className="text-lg">{title}</h3>
      {children && <p className="max-w-md text-slate-400">{children}</p>}
      {action}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'gold' | 'arcane' | 'ember' | 'moss' }) {
  const tones = {
    neutral: 'border-night-600 text-slate-300',
    brand: 'border-brand-500/50 text-brand-300',
    gold: 'border-gold-500/50 text-gold-300',
    arcane: 'border-arcane-400/50 text-arcane-400',
    ember: 'border-ember-500/50 text-ember-500',
    moss: 'border-moss-500/50 text-moss-500',
  }
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

export function Meter({ value, max, tone, label, compact }: { value: number; max: number; tone: string; label: string; compact?: boolean }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div>
      <div className={`flex justify-between text-slate-400 ${compact ? 'text-xs' : 'text-sm'}`}>
        <span>{label}</span>
        <span className="font-mono tabular-nums text-slate-200">
          {value} / {max}
        </span>
      </div>
      <div
        className={`mt-1 overflow-hidden rounded-full bg-night-700 ${compact ? 'h-1.5' : 'h-2.5'}`}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div className={`h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function Field({ label, error, children, hint, id }: { label: string; error?: string; children: ReactNode; hint?: string; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-ember-500">
          {error}
        </p>
      )}
    </div>
  )
}

export function PageHeader({ eyebrow, title, children, back }: { eyebrow?: string; title: string; children?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && (
          <Link to={back.to} className="mb-3 inline-flex min-h-11 items-center text-sm text-slate-400 hover:text-brand-300">
            ← {back.label}
          </Link>
        )}
        {eyebrow && <p className="eyebrow break-words">{eyebrow}</p>}
        <h1 className="mt-1 text-3xl sm:text-4xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  )
}

