import type { Slot } from '../../core/domain/types'
import { useGamepad } from '../useGamepad'
import { Card, Slider, Toggle } from './widgets'

const pct = (max: number) => (v: number) => `${Math.round((v / max) * 100)}%`
const SIDES = [['left', 'esquerdo', 'L'], ['right', 'direito', 'R']] as const

export function SticksPage({ slot, edit }: { slot: Slot; edit: (fn: (s: Slot) => void) => void }) {
  const { snapshot } = useGamepad()
  const features = slot.special.features
  const feature = (name: string, label: string) =>
    Array.isArray(features) && (
      <Toggle key={name} label={label} checked={features.includes(name)}
        onChange={(on) => edit((s) => void (s.special.features = on ? [...features, name] : features.filter((f) => f !== name)))} />
    )

  // o começo nunca passa do fim
  const range = (sec: 'sticks' | 'triggers', side: 'left' | 'right', max: number) => {
    const start = slot[sec][`${side}_start`]
    const end = slot[sec][`${side}_end`]
    return (
      <>
        <Slider label={sec === 'sticks' ? 'Zona morta' : 'Começa a contar em'} max={max} value={start} show={pct(max)}
          onChange={(v) => edit((s) => void (s[sec][`${side}_start`] = Math.min(v, s[sec][`${side}_end`] - 1)))} />
        <Slider label={sec === 'sticks' ? 'Alcance máximo em' : 'Chega a 100% em'} max={max} value={end} show={pct(max)}
          onChange={(v) => edit((s) => void (s[sec][`${side}_end`] = Math.max(v, s[sec][`${side}_start`] + 1)))} />
      </>
    )
  }

  return (
    <div className="grade">
      {SIDES.map(([side, name, letter]) => {
        const pos = side === 'left' ? snapshot.left : snapshot.right
        return (
          <Card key={side} title={`Analógico ${name}`}>
            <svg className="previa" viewBox="-50 -50 100 100" aria-hidden="true">
              <circle className="fora" r={48} />
              <circle className="alcance" r={(slot.sticks[`${side}_end`] / 128) * 48} />
              <circle className="morta" r={(slot.sticks[`${side}_start`] / 128) * 48} />
              <circle className="ponto" cx={pos.x * 48} cy={pos.y * 48} r={3} />
            </svg>
            {range('sticks', side, 128)}
            {feature(`invert_${letter}S_X`, 'Inverter horizontal')}
            {feature(`invert_${letter}S_Y`, 'Inverter vertical')}
          </Card>
        )
      })}
      {SIDES.map(([side, , letter]) => (
        <Card key={side} title={`Gatilho ${letter}T`}>
          <meter min={0} max={1} value={side === 'left' ? snapshot.lt : snapshot.rt} />
          {range('triggers', side, 255)}
        </Card>
      ))}
      <Card title="Trocas">
        {feature('swap_sticks', 'Trocar os analógicos entre si')}
        {feature('swap_LS_dpad', 'Trocar analógico esquerdo com o direcional')}
        {feature('swap_triggers', 'Trocar os gatilhos entre si')}
        {!Array.isArray(features) && <p className="nota">Opções em formato desconhecido ({features}): ficam como estão.</p>}
      </Card>
    </div>
  )
}
