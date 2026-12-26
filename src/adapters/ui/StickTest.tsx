// Drift (analógico solto) e alcance (girando pela borda) dos dois analógicos.
import { useEffect, useRef, useState } from 'react'
import { TOUCHED, addDrift, type DriftEntry } from '../../domain/drift-log'
import { addSample, circleResult, emptyCircle, suggestDeadZone } from '../../domain/stick-test'
import type { Snapshot } from '../../input/snapshot'
import { DriftHistory, readDrift, writeDrift } from './DriftHistory'

const REST_MS = 2000
const SIDES = [['left', 'Analógico esquerdo'], ['right', 'Analógico direito']] as const
type Sides = { left: number; right: number }

interface Props {
  snapshot: Snapshot
  // há um controle mandando sinal
  ready: boolean
  // zona morta gravada no perfil ativo; null = não conectado
  dead: Sides | null
}

const distance = (p: { x: number; y: number }) => Math.hypot(p.x, p.y)

// um arco por fatia já percorrida, na distância máxima vista nela
function trail(bins: readonly number[]): string {
  const step = (2 * Math.PI) / bins.length
  return bins.map((r, i) => {
    if (!r) return ''
    const d = Math.min(r, 1.1) * 46
    const at = (a: number) => `${(d * Math.cos(a)).toFixed(1)} ${(d * Math.sin(a)).toFixed(1)}`
    return `M${at(i * step)}A${d.toFixed(1)} ${d.toFixed(1)} 0 0 1 ${at((i + 1) * step)}`
  }).join('')
}

function restText(rest: number) {
  const seen = `Maior desvio parado: ${Math.round(rest * 100)}%.`
  return rest > 0 ? `${seen} Zona morta sugerida: ${suggestDeadZone(rest)}.` : `${seen} Nenhum drift.`
}

export function StickTest({ snapshot, ready, dead }: Props) {
  const [circle, setCircle] = useState(() => ({ left: emptyCircle(), right: emptyCircle() }))
  const [measuring, setMeasuring] = useState(false)
  const [rest, setRest] = useState<Sides | null>(null)
  const [touched, setTouched] = useState(false)
  const [log, setLog] = useState(readDrift)
  const [unsaved, setUnsaved] = useState(false)
  const peak = useRef<Sides>({ left: 0, right: 0 })
  const deadNow = useRef(dead)
  deadNow.current = dead

  function keep(list: DriftEntry[]) {
    try {
      writeDrift(list)
      setLog(list)
      setUnsaved(false)
    } catch {
      setUnsaved(true)
    }
  }

  useEffect(() => {
    setCircle((c) => ({ left: addSample(c.left, snapshot.left.x, snapshot.left.y), right: addSample(c.right, snapshot.right.x, snapshot.right.y) }))
    peak.current = { left: Math.max(peak.current.left, distance(snapshot.left)), right: Math.max(peak.current.right, distance(snapshot.right)) }
  }, [snapshot])

  useEffect(() => {
    if (!measuring) return
    const timer = setTimeout(() => {
      setMeasuring(false)
      const { left, right } = peak.current
      if (Math.max(left, right) > TOUCHED) return setTouched(true)
      setRest({ left, right })
      keep(addDrift(readDrift(), { t: Date.now(), left, right, dead: deadNow.current }))
    }, REST_MS)
    return () => clearTimeout(timer)
  }, [measuring])

  function measure() {
    peak.current = { left: distance(snapshot.left), right: distance(snapshot.right) }
    setRest(null)
    setTouched(false)
    setMeasuring(true)
  }

  return (
    <section className="card stick-test" aria-labelledby="stick-test-title">
      <h3 id="stick-test-title">Teste dos analógicos</h3>
      <p className="hint">Alcance: gire cada analógico pela borda, devagar, até fechar o círculo. Drift: solte os dois e clique em Medir parado.</p>
      {dead && (dead.left > 0 || dead.right > 0) && (
        <p className="warn">{`O controle está gravado com zona morta ${Math.max(dead.left, dead.right)}: drift menor que isso aparece como zero. Para medir o drift de verdade, grave zona morta 0 em Analógicos, meça e depois grave a sugerida.`}</p>
      )}
      <div className="stick-test-sides">
        {SIDES.map(([side, name]) => {
          const result = circleResult(circle[side])
          return (
            <div key={side}>
              <h4>{name}</h4>
              <svg className="preview-stick" viewBox="-52 -52 104 104" aria-hidden="true">
                <circle className="outer" r={46} />
                <path className="trail" d={trail(circle[side])} />
                <circle className="live" r={5} cx={snapshot[side].x * 46} cy={snapshot[side].y * 46} />
              </svg>
              <p>{result.min === null ? `Volta: ${result.coverage}% coberta` : `Alcance: mínimo ${result.min}%, médio ${result.avg}%`}</p>
              {rest && <p>{restText(rest[side])}</p>}
            </div>
          )
        })}
      </div>
      <div className="row">
        <button type="button" disabled={!ready || measuring} onClick={measure}>{measuring ? 'Medindo… não toque' : 'Medir parado'}</button>
        <button type="button" onClick={() => { setCircle({ left: emptyCircle(), right: emptyCircle() }); setRest(null); setTouched(false) }}>Limpar</button>
      </div>
      {touched && <p className="warn" role="alert">Um analógico foi mexido durante a medição. Solte os dois e meça de novo: esta não foi guardada.</p>}
      {unsaved && <p className="warn" role="alert">Não foi possível guardar o histórico neste PC. O resultado acima vale, mas a lista não mudou.</p>}
      <DriftHistory list={log} onRemove={(gone) => keep(readDrift().filter((e) => e.t !== gone.t))} />
    </section>
  )
}
