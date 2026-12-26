import { Fragment, useState } from 'react'
import type { MacroDraft } from '../../../domain/macros'
import { COMBO_KEYS, KEYCODES, comboCode, type BUTTONS } from '../../../domain/record'
import { canTrigger, isStick, macroOf, stickMacro } from '../../../domain/stick-macro'
import type { ProfileIndex } from '../../../domain/values'
import type { InputId } from '../../../input/snapshot'
import { ICONS } from '../icons'
import { functionName } from '../names'
import { TurboCard, type Turbo } from '../TurboCard'
import { mark, type Ctx } from './shared'
import { StickMacro } from './StickMacro'

const KEY_NAMES = [...new Set(Object.values(KEYCODES))]
type Button = (typeof BUTTONS)[number]
// P1/P2 são as borboletas de trás, P3/P4 os botões pequenos do lado do LB/RB (docs/PROTOCOL.md)
const GROUPS: [string, Button[]][] = [
  ['Frente', ['A', 'B', 'X', 'Y']], ['Ombros e gatilhos', ['LB', 'RB', 'LT', 'RT', 'P3', 'P4']], ['D-pad', ['Up', 'Down', 'Left', 'Right']],
  ['Centro', ['Select', 'Start', 'Star', 'Home']], ['Clique dos analógicos', ['L3', 'R3']], ['Traseiros', ['P1', 'P2']],
]
const ALIAS: Partial<Record<Button, [string, string]>> = { P1: ['PR', 'P1'], P2: ['PL', 'P2'], P3: ['L4', 'P3'], P4: ['R4', 'P4'] }

type ButtonsProps = Ctx & { onMacros: () => void; turbos: Turbo[]; onTurboPick: (id: InputId, button: string | null) => void; marked: boolean
  profile: ProfileIndex; unsaved: boolean; onSaveMacro: (draft: MacroDraft) => void }

const buttonName = (b: string) => ALIAS[b as Button]?.[0] ?? b

export function Buttons({ slot, edit, dirty, onMacros, turbos, onTurboPick, marked, profile, unsaved, onSaveMacro }: ButtonsProps) {
  const [open, setOpen] = useState<Button | null>(null)
  // função escolhida que depende de gravar ou apagar uma macro
  const [pick, setPick] = useState<{ button: Button; key: string } | null>(null)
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
            const alias = ALIAS[b]
            const macro = macroOf(slot, b)
            const stick = stickMacro(slot, b)
            const picked = pick?.button === b ? pick.key : null
            const value = picked ?? stick?.key ?? (slot.mapping[b] as string)
            const needsMacro = canTrigger(b) && (isStick(value) ? stick?.key !== value : !!stick)
            const names = canTrigger(b) ? KEY_NAMES : KEY_NAMES.filter((k) => !isStick(k))
            const choose = (key: string) => {
              if (isStick(key) || stick) return setPick({ button: b, key })
              setPick(null)
              edit((s) => void (s.mapping[b] = key))
            }
            return (
              <Fragment key={b}>
              <div className="remap" translate="no" {...mark(dirty(`mapping/${b}`))}>
                <label htmlFor={`map-${b}`} className="key">{alias ? <>{alias[0]} <small>({alias[1]})</small></> : b}</label>
                <span className="to" aria-hidden="true">{ICONS.arrow}</span>
                <select id={`map-${b}`} value={value} onChange={(e) => choose(e.target.value)}>
                  {(names.includes(value) ? names : [value, ...names]).map((k) => <option key={k} value={k}>{functionName(k)}</option>)}
                </select>
                <button type="button" className="combo" aria-label={`Combinar ${alias?.[0] ?? b}`} aria-expanded={open === b} disabled={isStick(value) || !!stick}
                  title="Mandar mais de um botão" onClick={() => setOpen(open === b ? null : b)}>+</button>
              </div>
              {needsMacro && (
                <StickMacro slot={slot} profile={profile} button={b} label={alias?.[0] ?? b} wanted={value} unsaved={unsaved}
                  onSave={onSaveMacro} onCancel={picked ? () => setPick(null) : undefined} />
              )}
              {macro && (
                <button type="button" className="macro-badge" onClick={onMacros}>
                  {`Macro ${macro.index + 1} ativa em ${alias?.[0] ?? b}${macro.name ? `: ${macro.name}` : ''}`}
                </button>
              )}
              {marked && turbos.some((t) => t.button === b) && <p className="turbo-badge">{`Turbo ligado em ${alias?.[0] ?? b}`}</p>}
              {open === b && !isStick(value) && !stick && (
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
