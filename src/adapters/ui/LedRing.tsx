import { ledArcStart } from '../../domain/led'

// Os 12 LEDs de um analógico em roda, na mesma posição do desenho do controle (Pad.tsx).
interface Props {
  name: string
  first: number
  colors: readonly string[]
  dirty: (i: number) => boolean
  onChange: (i: number, color: string) => void
}

export function LedRing({ name, first, colors, dirty, onChange }: Props) {
  return (
    <fieldset className="led-ring">
      <legend>{name}</legend>
      <div className="led-circle">
        <span className="led-stick" aria-hidden="true" />
        {colors.slice(first, first + 12).map((c, i) => {
          // meio do arco que o desenho usa
          const a = ((ledArcStart(i) + 11) * Math.PI) / 180
          return (
            <input key={i} type="color" aria-label={`LED ${first + i + 1}`} title={`LED ${first + i + 1}`} value={c}
              style={{ left: `${50 + 41 * Math.cos(a)}%`, top: `${50 - 41 * Math.sin(a)}%` }}
              {...(dirty(first + i) && { 'data-changed': '' })} onChange={(e) => onChange(first + i, e.target.value)} />
          )
        })}
      </div>
    </fieldset>
  )
}
