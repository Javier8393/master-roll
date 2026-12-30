import type { Stat } from '../api/types'

interface Line {
  stat: Stat
  race: number
  job: number
  allocated: number
  passive: number
  total: number
}

/** Stat table with +/- buttons. Used to create a character and to spend level-up points. */
export default function StatAllocator({ lines, extra, onChange, left }: {
  lines: Line[]
  extra: Record<number, number>
  onChange: (statId: number, value: number) => void
  left: number
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Estadísticas: raza, oficio, puntos y total</caption>
        <thead className="text-xs text-slate-400">
          <tr>
            <th scope="col" className="py-2 text-left font-medium">Estadística</th>
            <th scope="col" className="hidden px-2 font-medium sm:table-cell">Raza</th>
            <th scope="col" className="hidden px-2 font-medium sm:table-cell">Oficio</th>
            <th scope="col" className="px-2 font-medium">Puntos</th>
            <th scope="col" className="px-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const value = extra[line.stat.id] ?? 0
            return (
              <tr key={line.stat.id} className="border-t border-night-700/70">
                <th scope="row" className="py-1.5 text-left font-medium text-slate-200">
                  <span title={line.stat.description}>{line.stat.name}</span>
                  <span className="block text-xs font-normal text-slate-400 sm:hidden">Raza {fmt(line.race)} · Oficio {fmt(line.job)}</span>
                  {line.passive !== 0 && <span className="block text-xs text-arcane-400">Pasivas {fmt(line.passive)}</span>}
                </th>
                <td className={`hidden px-2 text-center font-mono sm:table-cell ${line.race < 0 ? 'text-ember-500' : line.race ? 'text-moss-500' : 'text-slate-500'}`}>{fmt(line.race)}</td>
                <td className={`hidden px-2 text-center font-mono sm:table-cell ${line.job < 0 ? 'text-ember-500' : line.job ? 'text-moss-500' : 'text-slate-500'}`}>{fmt(line.job)}</td>
                <td className="px-2">
                  <div className="flex items-center justify-center gap-1">
                    <button type="button" className="btn-ghost size-11 p-0" aria-label={`Quitar un punto de ${line.stat.name}`} disabled={value === 0} onClick={() => onChange(line.stat.id, value - 1)}>−</button>
                    <span className="w-8 text-center font-mono tabular-nums" aria-live="polite">{line.allocated}</span>
                    <button type="button" className="btn-ghost size-11 p-0" aria-label={`Añadir un punto a ${line.stat.name}`} disabled={left <= 0} onClick={() => onChange(line.stat.id, value + 1)}>+</button>
                  </div>
                </td>
                <td className="px-2 text-right font-display text-lg text-brand-300 tabular-nums">{line.total}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function fmt(n: number) {
  return n > 0 ? `+${n}` : n === 0 ? '·' : String(n)
}
