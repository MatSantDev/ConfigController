import type { Slot } from '../../core/domain/types'
import { Card, Choice, Slider, Toggle } from './widgets'

const percent = (v: number) => `${v}%`
const THEMES = [[2, 'Dinâmico'], [3, 'Anel de fogo'], [4, 'Cor fixa'], [5, 'Desligado']] as const

export function RumbleLedPage({ slot, edit, theme, setTheme }: {
  slot: Slot; edit: (fn: (s: Slot) => void) => void; theme: number | null; setTheme: (t: number) => void
}) {
  const features = slot.special.features
  const color = (label: string, value: string, set: (s: Slot, c: string) => void) => (
    <label className="campo">
      {label}
      <input type="color" value={value} onChange={(e) => edit((s) => set(s, e.target.value))} />
    </label>
  )

  return (
    <div className="grade">
      <Card title="Vibração">
        {(['left', 'right'] as const).map((side) => (
          <Slider key={side} label={`Motor ${side === 'left' ? 'esquerdo' : 'direito'}`} max={100} show={percent}
            value={Math.round((slot.rumble[side] ?? 1) * 100)} onChange={(v) => edit((s) => void (s.rumble[side] = v / 100))} />
        ))}
      </Card>
      <Card title="Vibração nos gatilhos">
        {Array.isArray(features) && (
          <Toggle label="Ativar" checked={features.includes('trigger_rumble')}
            onChange={(on) => edit((s) => void (s.special.features = on ? [...features, 'trigger_rumble'] : features.filter((f) => f !== 'trigger_rumble')))} />
        )}
        {([['left', 'LT'], ['right', 'RT']] as const).flatMap(([side, name]) =>
          ([['start', 'início'], ['end', 'fim']] as const).map(([edge, text]) => (
            <Slider key={side + edge} label={`${name} ${text}`} min={1} max={100} show={percent} value={slot.xinput_rumble[`${side}_${edge}`]}
              onChange={(v) => edit((s) => void (s.xinput_rumble[`${side}_${edge}`] = v))} />
          )),
        )}
      </Card>
      <Card title="Luzes dos analógicos">
        <Choice label="Efeito (vale para os três perfis)" value={theme ?? -1} options={THEMES} onChange={setTheme} />
        {color('Dinâmico: cor', slot.led_dynamic.color, (s, c) => void (s.led_dynamic.color = c))}
        {color('Dinâmico: fundo', slot.led_dynamic.bg_color, (s, c) => void (s.led_dynamic.bg_color = c))}
        {color('Anel de fogo: cor', slot.led_hotwheel.color, (s, c) => void (s.led_hotwheel.color = c))}
        {color('Anel de fogo: fundo', slot.led_hotwheel.bg_color, (s, c) => void (s.led_hotwheel.bg_color = c))}
        <Slider label="Anel de fogo: velocidade" min={1} max={15} value={slot.led_hotwheel.speed} onChange={(v) => edit((s) => void (s.led_hotwheel.speed = v))} />
        {color('Cor fixa', slot.led_single.colors[0] ?? '#000000', (s, c) => void (s.led_single.colors = s.led_single.colors.map(() => c)))}
      </Card>
    </div>
  )
}
