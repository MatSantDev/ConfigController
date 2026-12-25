import { Fragment, useState } from 'react'
import { isPresent, triggerName } from '../../../domain/macros'
import { COMBO_KEYS, KEYCODES, comboCode, type BUTTONS } from '../../../domain/record'
import type { InputId } from '../../../input/snapshot'
import { ICONS } from '../icons'
import { functionName } from '../names'
import { TurboCard, type Turbo } from '../TurboCard'
import { mark, type Ctx } from './shared'

const KEY_NAMES = [...new Set(Object.values(KEYCODES))]
type Button = (typeof BUTTONS)[number]
// P1/P2 são as borboletas de trás, P3/P4 os botões pequenos do lado do LB/RB (docs/PROTOCOL.md)
const GROUPS: [string, Button[]][] = [
  ['Frente', ['A', 'B', 'X', 'Y']], ['Ombros e gatilhos', ['LB', 'RB', 'LT', 'RT', 'P3', 'P4']], ['D-pad', ['Up', 'Down', 'Left', 'Right']],
  ['Centro', ['Select', 'Start', 'Star', 'Home']], ['Clique dos analógicos', ['L3', 'R3']], ['Traseiros', ['P1', 'P2']],
]
const ALIAS: Partial<Record<Button, [string, string]>> = { P1: ['PR', 'P1'], P2: ['PL', 'P2'], P3: ['L4', 'P3'], P4: ['R4', 'P4'] }

type ButtonsProps = Ctx & { onMacros: () => void; turbos: Turbo[]; onTurboPick: (id: InputId, button: string | null) => void; marked: boolean }

const buttonName = (b: string) => ALIAS[b as Button]?.[0] ?? b

export function Buttons({ slot, edit, dirty, onMacros, turbos, onTurboPick, marked }: ButtonsProps) {
  const [open, setOpen] = useState<Button | null>(null)
  // macro q o controle realmente toca neste botão (Menu é o mesmo botão que Start)
  const macroOn = (b: Button) => {
    const { flag, records, total_cnt } = slot.macros
    if (flag !== 'enabled') return null
    const i = records.findIndex((m, at) => at < total_cnt && isPresent(m) && triggerName(m).replace('Menu', 'Start') === b)
    return i < 0 ? null : { number: i + 1, name: records[i]!.name }
  }
  // liga/desliga uma saída no combo; a ordem é sempre a do controle
  const toggle = (b: Button, key: string) => edit((s) => {
    const value = s.mapping[b] as string
    const parts = value in COMBO_KEYS || comboCode(value) !== null ? value.split('+') : []
    const next = Object.keys(COMBO_KEYS).filter((k) => (k === key ? !parts.includes(k) : parts.includes(k)))
    s.mapping[b] = next.join('+') || 'None'
  })
  return (
    <div className="groups">
      <TurboCard turbos={turbos} label={buttonName} onPick={onTurboPick} />
      {GROUPS.map(([group, buttons]) => (
        <fieldset key={group} className="card">
          <legend>{group}</legend>
          {buttons.map((b) => {
            const value = slot.mapping[b] as string
            const alias = ALIAS[b]
            const macro = macroOn(b)
            return (
              <Fragment key={b}>
              <div className="remap" translate="no" {...mark(dirty(`mapping/${b}`))}>
                <label htmlFor={`map-${b}`} className="key">{alias ? <>{alias[0]} <small>({alias[1]})</small></> : b}</label>
                <span className="to" aria-hidden="true">{ICONS.arrow}</span>
                <select id={`map-${b}`} value={value} onChange={(e) => edit((s) => void (s.mapping[b] = e.target.value))}>
                  {(KEY_NAMES.includes(value) ? KEY_NAMES : [value, ...KEY_NAMES]).map((k) => <option key={k} value={k}>{functionName(k)}</option>)}
                </select>
                <button type="button" className="combo" aria-label={`Combinar ${alias?.[0] ?? b}`} aria-expanded={open === b}
                  title="Mandar mais de um botão" onClick={() => setOpen(open === b ? null : b)}>+</button>
              </div>
              {macro && (
                <button type="button" className="macro-badge" onClick={onMacros}>
                  {`Macro ${macro.number} ativa em ${alias?.[0] ?? b}${macro.name ? `: ${macro.name}` : ''}`}
                </button>
              )}
              {marked && turbos.some((t) => t.button === b) && <p className="turbo-badge">{`Turbo ligado em ${alias?.[0] ?? b}`}</p>}
              {open === b && (
                <div className="chips" role="group" aria-label={`Combo de ${alias?.[0] ?? b}`}>
                  {Object.keys(COMBO_KEYS).map((k) => (
                    <button key={k} type="button" aria-label={`${alias?.[0] ?? b}: ${k}`} aria-pressed={value.split('+').includes(k)} onClick={() => toggle(b, k)}>
                      {functionName(k)}
                    </button>
                  ))}
                </div>
              )}
              </Fragment>
            )
          })}
        </fieldset>
      ))}
    </div>
  )
}
