// Mostra a macro no desenho, no tempo dela. É só animação: nada vai para o controle.
import { useEffect, useRef, useState } from 'react'
import { IDLE } from '../../domain/live-input'
import { playAt, stepInput } from '../../domain/macro-preview'
import type { Cycles, Step } from '../../domain/macros'
import { Pad } from './Pad'
import type { Head } from './Timeline'

const SPEEDS = [[1, 'Normal'], [0.5, '1/2'], [0.25, '1/4']] as const

interface Props {
  steps: readonly Step[]
  cycles: Cycles
  intervalMs: number
  disabled: boolean
  onHead: (head: Head) => void
}

export function MacroPreview({ steps, cycles, intervalMs, disabled, onHead }: Props) {
  const [speed, setSpeed] = useState<number>(1)
  // o que estava na tela ao começar: mudou qualquer coisa, a prévia para
  const [started, setStarted] = useState<Pick<Props, 'steps' | 'cycles' | 'intervalMs'> | null>(null)
  const [index, setIndex] = useState<number | null>(null)
  const playing = started !== null && !disabled && started.steps === steps && started.cycles === cycles && started.intervalMs === intervalMs
  const report = useRef(onHead)
  report.current = onHead
  const rate = useRef(speed)
  rate.current = speed

  useEffect(() => {
    if (!playing) return setStarted(null)
    let elapsed = 0
    let last = performance.now()
    let frame = 0
    const tick = () => {
      const now = performance.now()
      elapsed += (now - last) * rate.current
      last = now
      const at = playAt(steps, cycles, intervalMs, elapsed)
      if (at === 'end') return setStarted(null)
      const head = at === 'pause' ? null : at
      setIndex(head?.index ?? null)
      report.current(head)
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      setIndex(null)
      report.current(null)
    }
  }, [playing])

  const step = index === null ? undefined : steps[index]
  return (
    <div className="macro-preview">
      <div className="row">
        <button type="button" className="small" disabled={disabled} onClick={() => setStarted(playing ? null : { steps, cycles, intervalMs })}>{playing ? 'Parar' : 'Ver prévia'}</button>
        <label>
          Velocidade
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>
        <span className="hint">Só no desenho: nada é enviado ao controle nem ao jogo.</span>
      </div>
      {playing && <Pad input={step ? stepInput(step) : IDLE} />}
    </div>
  )
}
