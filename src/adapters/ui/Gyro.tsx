import type { Slot } from '../../domain/types'

const KEYS: [string, string][] = [['0x00004000', 'LT'], ['0x00008000', 'RT'], ['0x00000400', 'LB'], ['0x00000800', 'RB'], ['0x00000002', 'L3'], ['0x00000004', 'R3']]

export function Segmented<T extends string | number>({ name, value, options, onChange }: {
  name: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void
}) {
  return (
    <div className="segmented">
      {options.map(([v, text]) => (
        <label key={v}>
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  )
}

export function gyroType(g: Slot['sixaxis']): number {
  return g.flag === 'enabled' && (g.mapping_type === 1 || g.mapping_type === 2) ? g.mapping_type : 0
}

// ao ligar, completa os campos que ainda não têm valor válido
export function setGyroType(s: Slot, v: number) {
  const g = s.sixaxis
  g.flag = v ? 'enabled' : 'disabled'
  if (!v) return
  g.mapping_type = v
  if (g.trigger_mode !== 1 && g.trigger_mode !== 2) g.trigger_mode = 1
  if (!(g.sensitivity >= 1 && g.sensitivity <= 10)) g.sensitivity = 10
  if (!(g.dead_compensate <= 100)) g.dead_compensate = 40
  if (!KEYS.some(([code]) => code === g.keys_map)) g.keys_map = '0x00008000'
}

export const GYRO_KEYS = KEYS
