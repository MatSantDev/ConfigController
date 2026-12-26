// Lista de passos: cada um fica numa linha; só o passo aberto mostra os controles.
import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react'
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

function pressed(s: Step): string[] {
  const sticks = (['ls', 'rs'] as const).flatMap((k) => {
    const d = directionOf(s[k])
    return d === 0 ? [] : [`${k.toUpperCase()} ${d < 0 ? 'gravado' : DIRECTIONS[d]![0]}`]
  })
  return [...BUTTONS.filter((b) => s.buttons.includes(b)).map((b) => SHORT[b] ?? b), ...sticks]
}

interface Props {
  steps: Step[]
  setSteps: Dispatch<SetStateAction<Step[]>>
  // número do passo aberto
  open: number | null
  onOpen: (i: number | null) => void
  capturing: number | null
  onCapture: (i: number) => void
}

export function MacroSteps({ steps, setSteps, open, onOpen, capturing, onCapture }: Props) {
  const list = useRef<HTMLOListElement>(null)
  // passo novo ou aberto no fim da lista não fica escondido
  useEffect(() => {
    if (open !== null) list.current?.children[open]?.scrollIntoView?.({ block: 'nearest' })
  }, [open, steps.length])

  const setStep = (i: number, patch: Partial<Step>) => setSteps((old) => old.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, by: -1 | 1) => { setSteps((old) => moveStep(old, i, by)); onOpen(i + by) }

  return (
    <ol className="steps" ref={list}>
      {steps.map((s, i) => {
        const keys = pressed(s)
        const isOpen = open === i
        return (
          <li key={i} data-open={isOpen || undefined}>
            <div className="step-head">
              <button type="button" className="step-line" aria-expanded={isOpen} aria-label={`Passo ${i + 1}: ${keys.join(' + ') || 'pausa'}, ${s.ms} ms`} onClick={() => onOpen(isOpen ? null : i)}>
                <span className="step-number">{i + 1}</span>
                <span className="step-keys">{keys.length ? keys.map((k) => <kbd key={k}>{k}</kbd>) : <span className="step-pause">Pausa</span>}</span>
                <span className="step-ms">{`${s.ms} ms`}</span>
                {ICONS.chevron}
              </button>
              {isOpen && (
                <div className="step-actions">
                  <button type="button" aria-label="Subir" title="Subir" disabled={i === 0} onClick={() => move(i, -1)}>{ICONS.up}</button>
                  <button type="button" aria-label="Descer" title="Descer" disabled={i === steps.length - 1} onClick={() => move(i, 1)}>{ICONS.down}</button>
                  <button type="button" aria-label="Duplicar" title="Duplicar" disabled={steps.length >= MAX_STEPS}
                    onClick={() => { setSteps((old) => [...old.slice(0, i + 1), { ...s }, ...old.slice(i + 1)]); onOpen(i + 1) }}>{ICONS.copy}</button>
                  <button type="button" aria-label="Remover" title="Remover" onClick={() => { setSteps((old) => old.filter((_, j) => j !== i)); onOpen(null) }}>{ICONS.trash}</button>
                </div>
              )}
            </div>
            {isOpen && (
              <div className="step-body">
                <div className="chips" role="group" aria-label="Botões apertados neste passo">
                  {BUTTONS.map((b) => (
                    <button type="button" key={b} aria-pressed={s.buttons.includes(b)}
                      onClick={() => setStep(i, { buttons: s.buttons.includes(b) ? s.buttons.filter((x) => x !== b) : [...s.buttons, b] })}>
                      {SHORT[b] ?? b}
                    </button>
                  ))}
                </div>
                <div className="macro-fields">
                  <label>Duração (ms)<input type="number" min={0} max={65535} value={s.ms} onChange={(e) => setStep(i, { ms: Number(e.target.value) })} /></label>
                  {(['ls', 'rs'] as const).map((stick) => {
                    const value = directionOf(s[stick])
                    return (
                      <label key={stick}>
                        {stick === 'ls' ? 'Analógico esq.' : 'Analógico dir.'}
                        <select value={value} onChange={(e) => setStep(i, { [stick]: DIRECTIONS[Number(e.target.value)]![1] })}>
                          {value < 0 && <option value={-1}>Posição gravada</option>}
                          {DIRECTIONS.map(([text], n) => <option key={text} value={n}>{text}</option>)}
                        </select>
                      </label>
                    )
                  })}
                </div>
                <button type="button" onClick={() => onCapture(i)}>{capturing === i ? 'Aperte e solte no controle…' : 'Preencher apertando no controle'}</button>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
