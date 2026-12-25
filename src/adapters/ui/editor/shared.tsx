// peças usadas por mais de um painel
import type { CSSProperties } from 'react'
import type { Slot } from '../../../domain/types'

export interface Ctx {
  slot: Slot
  edit: (fn: (s: Slot) => void) => void
  dirty: (path: string) => boolean
}

export const mark = (on: boolean) => (on ? { 'data-changed': '' } : {})

interface SliderProps {
  id: string
  label: string
  max: number
  value: number
  changed: boolean
  onChange: (v: number) => void
}

export function Slider({ id, label, max, value, changed, onChange }: SliderProps) {
  const set = (e: { target: { value: string } }) => onChange(Number(e.target.value))
  return (
    <div className="slider" {...mark(changed)}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={0} max={max} value={value} onChange={set} style={{ '--p': `${(Math.min(value, max) / max) * 100}%` } as CSSProperties} />
      <input type="number" aria-label={`${label} (valor)`} min={0} max={max} value={value} onChange={set} />
    </div>
  )
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

// features fica num campo só (máscara); formato desconhecido não vira toggle pra não estragar o q tá lá
export function Features({ slot, edit, list }: Ctx & { list: [string, string][] }) {
  const features = slot.special.features
  if (!Array.isArray(features)) return null
  return (
    <div className="switches">
      {list.map(([f, label]) => (
        <Switch key={f} label={label} checked={features.includes(f)}
          onChange={(on) => edit((s) => void (s.special.features = on ? [...features, f] : features.filter((x) => x !== f)))} />
      ))}
    </div>
  )
}

type Side = 'left' | 'right'
export const SIDES: [Side, string, string][] = [['left', 'L', 'esquerdo'], ['right', 'R', 'direito']]
