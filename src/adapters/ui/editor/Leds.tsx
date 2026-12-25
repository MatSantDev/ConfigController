import type { CSSProperties } from 'react'
import { THEMES } from '../../../domain/packet'
import { LedRing } from '../LedRing'
import { THEME_LABEL } from './info'
import { Slider, mark, type Ctx } from './shared'

const PRESETS = ['#7c3aed', '#ff2d75', '#ff8a00', '#ffd60a', '#30d158', '#00c7be', '#0a84ff', '#ffffff']


type ColorKey = 'color' | 'bg_color'

export function Leds({ slot, edit, dirty, theme, onTheme }: Ctx & { theme: number | null; onTheme: (t: number) => void }) {
  const { color, bg_color: bg } = slot.led_dynamic
  const fields: [ColorKey, string][] = [['color', 'Cor do efeito'], ['bg_color', 'Fundo do efeito']]
  return (
    <div className="cards">
      <fieldset className="card wide">
        <legend>Tema de LED (global)</legend>
        <div className="segmented">
          {Object.keys(THEMES).map(Number).map((t) => (
            <label key={t}>
              <input type="radio" name="led-theme" checked={theme === t} onChange={() => onTheme(t)} />
              <span>{THEME_LABEL[t]}</span>
            </label>
          ))}
        </div>
        <p className="hint">O efeito vale para os três perfis. As cores são de cada perfil.</p>
      </fieldset>
      <div className="card">
        <h3>Dinâmico</h3>
        <div className="led-preview" aria-hidden="true" style={{ '--c': color, '--bg': bg } as CSSProperties}><span /><span /></div>
      </div>
      <div className="card">
        {fields.map(([key, label]) => (
          <div key={key} className="color" {...mark(dirty(`led_dynamic/${key}`))}>
            <label htmlFor={`led-${key}`}>{label}</label>
            <div className="color-row">
              <input id={`led-${key}`} type="color" value={slot.led_dynamic[key]} onChange={(e) => edit((s) => void (s.led_dynamic[key] = e.target.value))} />
              <code translate="no">{slot.led_dynamic[key]}</code>
            </div>
            <div className="presets">
              {PRESETS.map((c) => (
                <button key={c} type="button" aria-label={`${label}: ${c}`} style={{ background: c }} onClick={() => edit((s) => void (s.led_dynamic[key] = c))} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <h3>Anel de fogo</h3>
        {fields.map(([key]) => (
          <div key={key} className="color-row" {...mark(dirty(`led_hotwheel/${key}`))}>
            <input id={`hot-${key}`} type="color" value={slot.led_hotwheel[key]} onChange={(e) => edit((s) => void (s.led_hotwheel[key] = e.target.value))} />
            <label htmlFor={`hot-${key}`}>{key === 'color' ? 'Cor' : 'Fundo'}</label>
          </div>
        ))}
        <Slider id="hot-speed" label="Velocidade" max={15} value={slot.led_hotwheel.speed} changed={dirty('led_hotwheel/speed')}
          onChange={(v) => edit((s) => void (s.led_hotwheel.speed = Math.min(15, Math.max(1, v))))} />
      </div>
      <div className="card wide">
        <h3>Cor fixa</h3>
        <div className="color-row">
          <input id="led-single" type="color" value={slot.led_single.colors[0] ?? '#000000'}
            onChange={(e) => edit((s) => void (s.led_single.colors = s.led_single.colors.map(() => e.target.value)))} />
          <label htmlFor="led-single">Cor de todos os LEDs</label>
        </div>
        <div className="led-rings">
          {['Analógico esquerdo', 'Analógico direito'].map((name, ring) => (
            <LedRing key={name} name={name} first={ring * 12} colors={slot.led_single.colors} dirty={(i) => dirty(`led_single/colors/${i}`)}
              onChange={(i, color) => edit((s) => void (s.led_single.colors[i] = color))} />
          ))}
        </div>
      </div>
    </div>
  )
}
