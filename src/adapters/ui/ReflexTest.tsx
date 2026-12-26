// Teste de reflexo: um botão acende no desenho e conta quanto tempo a pessoa leva para apertar.
import { useEffect, useReducer, useRef, useState } from 'react'
import { IDLE, type LivePart } from '../../domain/live-input'
import { IDLE_REFLEX, REFLEX_BUTTONS, ROUNDS, average, reflexStep, type Reflex } from '../../domain/reflex'
import { newlyActive, type InputId, type Snapshot } from '../../input/snapshot'
import { NAMES } from './labels'
import { Pad } from './Pad'

const RECORD_KEY = 'reflexo-recorde'
const WAIT_MS = 1000
const EXTRA_MS = 2000

// os analógicos não contam: um pouco de drift atrapalharia a rodada
const buttons = (ids: Iterable<InputId>) => [...ids].filter((id) => id !== 'LStick' && id !== 'RStick')
const readRecord = () => Number(localStorage.getItem(RECORD_KEY)) || null

function toInput(target: Reflex['target']) {
  if (target === null) return IDLE
  if (target === 'LT') return { ...IDLE, lt: 1 }
  if (target === 'RT') return { ...IDLE, rt: 1 }
  return { ...IDLE, pressed: [target satisfies LivePart] }
}

function message({ phase, target, early, times }: Reflex) {
  if (phase === 'lit') return `Aperte: ${NAMES[target!]}`
  if (early) return 'Cedo demais! Espere o botão acender.'
  const last = times.at(-1)
  return last === undefined ? 'Espere um botão acender…' : `${last} ms. Espere o próximo…`
}

export function ReflexTest({ snapshot, ready }: { snapshot: Snapshot; ready: boolean }) {
  const [s, dispatch] = useReducer(reflexStep, IDLE_REFLEX)
  const [record, setRecord] = useState(readRecord)
  const previous = useRef(snapshot)
  const running = s.phase !== 'idle' && s.phase !== 'done'

  useEffect(() => {
    const ids = buttons(newlyActive(previous.current, snapshot))
    previous.current = snapshot
    if (ids.length) dispatch({ type: 'press', ids, t: performance.now() })
  }, [snapshot])

  useEffect(() => {
    if (s.phase === 'release' && !buttons(snapshot.active).length) dispatch({ type: 'released' })
  }, [s.phase, snapshot])

  useEffect(() => {
    if (s.phase !== 'wait') return
    let frame = 0
    const target = REFLEX_BUTTONS[Math.floor(Math.random() * REFLEX_BUTTONS.length)]!
    const timer = setTimeout(() => {
      // o relógio parte do quadro em que o botão acende
      frame = requestAnimationFrame(() => dispatch({ type: 'lit', target, t: performance.now() }))
    }, WAIT_MS + Math.random() * EXTRA_MS)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [s.phase])

  // sem foco o navegador para de ler o controle
  useEffect(() => {
    if (!running) return
    const stop = () => dispatch({ type: 'cancel' })
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [running])

  useEffect(() => { if (!ready) dispatch({ type: 'cancel' }) }, [ready])

  useEffect(() => {
    if (s.phase !== 'done' || s.misses) return
    const now = average(s.times)
    const best = readRecord()
    if (best !== null && best <= now) return
    setRecord(now)
    // sem espaço, o recorde vale só até fechar
    try {
      localStorage.setItem(RECORD_KEY, String(now))
    } catch {}
  }, [s.phase])

  return (
    <section className="card check reflex" aria-labelledby="reflex-title">
      <div className="check-head">
        <h3 id="reflex-title">Teste de reflexo</h3>
        {running && <b>{`Rodada ${s.times.length + 1} de ${ROUNDS}`}</b>}
        <button type="button" disabled={!running && !ready} onClick={() => dispatch({ type: running ? 'cancel' : 'start' })}>
          {running ? 'Parar' : s.phase === 'done' ? 'Jogar de novo' : 'Começar'}
        </button>
      </div>
      {running && (
        <>
          <p className="reflex-now" role="status">{message(s)}</p>
          <Pad input={toInput(s.target)} />
        </>
      )}
      {s.phase === 'done' && (
        <>
          <p className="reflex-now" role="status">{`Média: ${average(s.times)} ms · melhor: ${Math.min(...s.times)} ms`}</p>
          <p>{`${s.times.map((t) => `${t} ms`).join(' · ')}${s.misses ? ` · ${s.misses} ${s.misses === 1 ? 'erro' : 'erros'}` : ''}`}</p>
        </>
      )}
      {record !== null && <p>{`Recorde (média sem erros): ${record} ms`}</p>}
      <p className="hint">Aperte o botão que acender no desenho, {ROUNDS} vezes. O tempo inclui o atraso da tela e do controle, então serve para comparar com você mesmo. Se você remapeou um botão, vale a função nova dele.</p>
    </section>
  )
}
