// O passo aberto: ações e controles, iguais na lista e na linha do tempo.
import type { Dispatch, SetStateAction } from 'react'
import { MAX_STEPS, STEP_BUTTONS, type Step } from '../../domain/macros'
import { moveStep } from '../../input/recorder'
import { ICONS } from './icons'

const SHORT: Record<string, string> = { Select: '−', Start: '+', Up: '▲', Down: '▼', Left: '◀', Right: '▶' }

const DIRECTIONS: [string, [number, number]][] = [
  ['Parado', [127, 127]], ['↑', [127, 0]], ['↓', [127, 255]], ['←', [0, 127]], ['→', [255, 127]],
  ['↖', [0, 0]], ['↗', [255, 0]], ['↙', [0, 255]], ['↘', [255, 255]],
]
const directionOf = (p: readonly number[]) => DIRECTIONS.findIndex(([, d]) => d[0] === p[0] && d[1] === p[1])

// a ordem do controle, não a dos bits
const ORDER = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Up', 'Down', 'Left', 'Right', 'L3', 'R3', 'Select', 'Start']
const BUTTONS = [...ORDER.filter((b) => STEP_BUTTONS.includes(b)), ...STEP_BUTTONS.filter((b) => !ORDER.includes(b))]

export function pressed(s: Step): string[] {
  const sticks = (['ls', 'rs'] as const).flatMap((k) => {
    const d = directionOf(s[k])
    return d === 0 ? [] : [`${k.toUpperCase()} ${d < 0 ? 'gravado' : DIRECTIONS[d]![0]}`]
  })
  return [...BUTTONS.filter((b) => s.buttons.includes(b)).map((b) => SHORT[b] ?? b), ...sticks]
}

export const stepLabel = (s: Step, i: number) => `Passo ${i + 1}: ${pressed(s).join(' + ') || 'pausa'}, ${s.ms} ms`

export interface StepsProps {
  steps: Step[]
  setSteps: Dispatch<SetStateAction<Step[]>>
  // número do passo aberto
  open: number | null
  onOpen: (i: number | null) => void
  capturing: number | null
  // ausente = a tela não preenche o passo pelo controle
  onCapture?: (i: number) => void
}

export function StepActions({ step: s, index: i, count, setSteps, onOpen, sideways = false }: { step: Step; index: number; count: number; sideways?: boolean } & Pick<StepsProps, 'setSteps' | 'onOpen'>) {
  const move = (by: -1 | 1) => { setSteps((old) => moveStep(old, i, by)); onOpen(i + by) }
  const [before, after] = sideways ? ['Mover para antes', 'Mover para depois'] : ['Subir', 'Descer']
  const turned = sideways ? 'sideways' : undefined
  return (
    <div className="step-actions">
      <button type="button" className={turned} aria-label={before} title={before} disabled={i === 0} onClick={() => move(-1)}>{ICONS.up}</button>
      <button type="button" className={turned} aria-label={after} title={after} disabled={i === count - 1} onClick={() => move(1)}>{ICONS.down}</button>
      <button type="button" aria-label="Duplicar" title="Duplicar" disabled={count >= MAX_STEPS}
        onClick={() => { setSteps((old) => [...old.slice(0, i + 1), { ...s }, ...old.slice(i + 1)]); onOpen(i + 1) }}>{ICONS.copy}</button>
      <button type="button" aria-label="Remover" title="Remover" onClick={() => { setSteps((old) => old.filter((_, j) => j !== i)); onOpen(null) }}>{ICONS.trash}</button>
    </div>
  )
}

export function StepBody({ step: s, index: i, setSteps, capturing, onCapture }: { step: Step; index: number } & Pick<StepsProps, 'setSteps' | 'capturing' | 'onCapture'>) {
  const setStep = (patch: Partial<Step>) => setSteps((old) => old.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <div className="step-body">
      <div className="chips" role="group" aria-label="Botões apertados neste passo">
        {BUTTONS.map((b) => (
          <button type="button" key={b} aria-pressed={s.buttons.includes(b)}
            onClick={() => setStep({ buttons: s.buttons.includes(b) ? s.buttons.filter((x) => x !== b) : [...s.buttons, b] })}>
            {SHORT[b] ?? b}
          </button>
        ))}
      </div>
      <div className="macro-fields">
        <label>Duração (ms)<input type="number" min={0} max={65535} value={s.ms} onChange={(e) => setStep({ ms: Number(e.target.value) })} /></label>
        {(['ls', 'rs'] as const).map((stick) => {
          const value = directionOf(s[stick])
          return (
            <label key={stick}>
              {stick === 'ls' ? 'Analógico esq.' : 'Analógico dir.'}
              <select value={value} onChange={(e) => setStep({ [stick]: DIRECTIONS[Number(e.target.value)]![1] })}>
                {value < 0 && <option value={-1}>Posição gravada</option>}
                {DIRECTIONS.map(([text], n) => <option key={text} value={n}>{text}</option>)}
              </select>
            </label>
          )
        })}
      </div>
      {onCapture && <button type="button" onClick={() => onCapture(i)}>{capturing === i ? 'Aperte e solte no controle…' : 'Preencher apertando no controle'}</button>}
    </div>
  )
}
