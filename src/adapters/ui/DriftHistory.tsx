// Histórico das medições de drift: gráfico das comparáveis e a lista de todas.
import { useState, type PointerEvent } from 'react'
import { comparable, parseDrift, serializeDrift, type DriftEntry } from '../../domain/drift-log'

const KEY = 'historico-drift'
const W = 600
const H = 140
const SHOWN = 10
const SIDES = [['left', 'Esquerdo'], ['right', 'Direito']] as const

export function readDrift(): DriftEntry[] {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  try {
    return parseDrift(raw)
  } catch {
    // guarda uma cópia: a próxima medição escreveria por cima
    try {
      localStorage.setItem(`${KEY}-ilegivel`, raw)
    } catch {}
    return []
  }
}

export const writeDrift = (list: readonly DriftEntry[]) => localStorage.setItem(KEY, serializeDrift(list))

const when = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

function note({ dead }: DriftEntry) {
  if (dead === null) return 'zona morta desconhecida'
  const most = Math.max(dead.left, dead.right)
  return most > 0 ? `zona morta ${most}` : ''
}

function Chart({ list }: { list: readonly DriftEntry[] }) {
  const [at, setAt] = useState<DriftEntry | null>(null)
  const from = list[0]!.t
  const span = list.at(-1)!.t - from || 1
  // sempre de 0 a pelo menos 10%: uma variação minúscula não pode parecer enorme
  const top = Math.max(0.1, Math.ceil(Math.max(...list.flatMap((e) => [e.left, e.right])) * 20) / 20)
  const x = (e: DriftEntry) => ((e.t - from) / span) * W
  const y = (v: number) => H - (v / top) * H

  function hover(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const t = from + ((e.clientX - box.left) / box.width) * span
    setAt(list.reduce((best, m) => (Math.abs(m.t - t) < Math.abs(best.t - t) ? m : best)))
  }

  return (
    <figure className="battery-chart drift-chart">
      <p className="drift-legend">{SIDES.map(([side, name]) => <span key={side} data-side={side}>{name}</span>)}</p>
      <div className="battery-plot">
        <span className="battery-axis" aria-hidden="true"><i>{pct(top)}</i><i>{pct(top / 2)}</i><i>0%</i></span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Drift dos analógicos ao longo do tempo" onPointerMove={hover} onPointerLeave={() => setAt(null)}>
          {[0, top / 2, top].map((v) => <line key={v} className="grid" x1={0} x2={W} y1={y(v)} y2={y(v)} />)}
          {at && <line className="cross" x1={x(at)} x2={x(at)} y1={0} y2={H} />}
          {SIDES.map(([side]) => (
            <g key={side} data-side={side}>
              <polyline points={list.map((e) => `${x(e).toFixed(1)},${y(e[side]).toFixed(1)}`).join(' ')} />
              {/* traço de comprimento zero com ponta redonda: continua redondo mesmo com o desenho esticado */}
              {list.map((e) => <path key={e.t} className="dot" d={`M${x(e).toFixed(1)} ${y(e[side]).toFixed(1)}h0.01`} />)}
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="hint">{at ? `${when(at.t)}: esquerdo ${pct(at.left)}, direito ${pct(at.right)}` : `De ${when(from)} a ${when(list.at(-1)!.t)}, só com zona morta 0. Cada medição varia um pouco: olhe a tendência.`}</figcaption>
    </figure>
  )
}

export function DriftHistory({ list, onRemove }: { list: readonly DriftEntry[]; onRemove: (entry: DriftEntry) => void }) {
  const [all, setAll] = useState(false)
  if (!list.length) return null
  // o relógio do PC pode ter voltado entre duas medições
  const good = list.filter(comparable).sort((a, b) => a.t - b.t)
  const newest = [...list].reverse()
  return (
    <div className="drift-history">
      <h4>Histórico de drift</h4>
      {good.length > 1 ? <Chart list={good} /> : <p className="hint">O gráfico aparece com duas medições feitas com zona morta 0 e o controle conectado.</p>}
      <table className="battery-uses">
        <thead><tr><th>Quando</th><th>Esquerdo</th><th>Direito</th><th /></tr></thead>
        <tbody>
          {(all ? newest : newest.slice(0, SHOWN)).map((e) => (
            <tr key={e.t}>
              <td>{when(e.t)}{note(e) && <small>{` · ${note(e)}`}</small>}</td>
              <td>{pct(e.left)}</td>
              <td>{pct(e.right)}</td>
              <td><button type="button" className="small" aria-label={`Apagar a medição de ${when(e.t)}`} onClick={() => onRemove(e)}>Apagar</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.length > SHOWN && <button type="button" className="small" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Mostrar todas (${list.length})`}</button>}
    </div>
  )
}
