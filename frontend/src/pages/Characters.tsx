import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Character } from '../api/types'
import CharacterCard from '../components/CharacterCard'
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui'
import { useApi } from '../lib/useApi'

type Sort = 'recent' | 'level' | 'name'

export default function Characters() {
  const { data, error, loading, reload } = useApi<Character[]>('/characters/')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('recent')

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (data ?? []).filter((c) => !q || `${c.name} ${c.race_name} ${c.job_name}`.toLowerCase().includes(q))
    if (sort === 'level') list.sort((a, b) => b.level - a.level || b.experience - a.experience)
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'es'))
    return list
  }, [data, query, sort])

  return (
    <>
      <PageHeader eyebrow="Tu grupo" title="Personajes">
        <Link to="/personajes/nuevo" className="btn-primary">+ Nuevo personaje</Link>
      </PageHeader>
      {data && data.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="q">Buscar personaje</label>
          <input id="q" className="input max-w-xs" placeholder="Buscar por nombre, raza u oficio" value={query} onChange={(e) => setQuery(e.target.value)} />
          <label className="sr-only" htmlFor="sort">Ordenar</label>
          <select id="sort" className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recent">Más recientes</option>
            <option value="level">Mayor nivel</option>
            <option value="name">Nombre</option>
          </select>
        </div>
      )}
      {loading && <Spinner />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data?.length === 0 && (
        <EmptyState title="Aún no tienes personajes" action={<Link to="/personajes/nuevo" className="btn-primary">Crear personaje</Link>} />
      )}
      {data && data.length > 0 && visible.length === 0 && <p className="text-slate-400">Ningún personaje coincide con «{query}».</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => <CharacterCard key={c.id} character={c} />)}
      </div>
    </>
  )
}
