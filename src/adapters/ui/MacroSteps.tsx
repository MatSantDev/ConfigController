// Lista de passos: cada um fica numa linha; só o passo aberto mostra os controles.
import { useEffect, useRef } from 'react'
import { ICONS } from './icons'
import { StepActions, StepBody, pressed, stepLabel, type StepsProps } from './StepEditor'

export function MacroSteps({ steps, setSteps, open, onOpen, capturing, onCapture }: StepsProps) {
  const list = useRef<HTMLOListElement>(null)
  // passo novo ou aberto no fim da lista não fica escondido
  useEffect(() => {
    if (open !== null) list.current?.children[open]?.scrollIntoView?.({ block: 'nearest' })
  }, [open, steps.length])

  return (
    <ol className="steps" ref={list}>
      {steps.map((s, i) => {
        const keys = pressed(s)
        const isOpen = open === i
        return (
          <li key={i} data-open={isOpen || undefined}>
            <div className="step-head">
              <button type="button" className="step-line" aria-expanded={isOpen} aria-label={stepLabel(s, i)} onClick={() => onOpen(isOpen ? null : i)}>
                <span className="step-number">{i + 1}</span>
                <span className="step-keys">{keys.length ? keys.map((k) => <kbd key={k}>{k}</kbd>) : <span className="step-pause">Pausa</span>}</span>
                <span className="step-ms">{`${s.ms} ms`}</span>
                {ICONS.chevron}
              </button>
              {isOpen && <StepActions step={s} index={i} count={steps.length} setSteps={setSteps} onOpen={onOpen} />}
            </div>
            {isOpen && <StepBody step={s} index={i} setSteps={setSteps} capturing={capturing} onCapture={onCapture} />}
          </li>
        )
      })}
    </ol>
  )
}
