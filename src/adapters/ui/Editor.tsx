// Edição staged do perfil escolhido, um painel por categoria: nada aqui fala com o controle, só despacha pro reducer.
import { Fragment, useState, type CSSProperties, type Dispatch, type ReactNode } from 'react'
import type { Snapshot } from '../../application/config-session'
import { PIDS, THEMES } from '../../domain/packet'
import { isPresent, triggerName } from '../../domain/macros'
import { COMBO_KEYS, KEYCODES, comboCode, defaultSlot } from '../../domain/record'
import { resetSection, type Section } from '../../domain/reset'
import { LibraryCard } from './Library'
import { LiveStick } from './LiveStick'
import { RumbleTest } from './RumbleTest'
import { TurboCard, outputName, type Turbo } from './TurboCard'
import { turboSources } from '../../domain/turbo'
import { LedRing } from './LedRing'
import type { InputId } from '../../input/snapshot'
import type { BUTTONS } from '../../domain/record'
import type { SavedProfile } from '../../domain/library'
import type { ConfigDoc, Slot } from '../../domain/types'
import { gamepadModeName, profileIndex, profileLabel } from '../../domain/values'
import { GYRO_KEYS, Segmented, gyroType, setGyroType } from './Gyro'
import { ICONS } from './icons'
import { functionName } from './names'
import type { PanelKey } from './pad-geometry'
import type { Action, State } from './state'
import { useGamepad } from './useGamepad'

const PANELS: [PanelKey, string][] = [['buttons', 'Botões'], ['sticks', 'Analógicos'], ['triggers', 'Gatilhos'], ['rumble', 'Vibração'],
  ['leds', 'Luzes'], ['gyro', 'Giroscópio'], ['macros', 'Macros'], ['profile', 'Perfil']]
const THEME_LABEL: Readonly<Record<number, string>> = { 2: 'Dinâmico', 3: 'Anel de fogo', 4: 'Cor fixa', 5: 'Desligado' }
export const themeLabel = (t: number | null) => THEME_LABEL[t ?? -1] ?? 'desconhecido'
export const firmware = ({ info }: Snapshot) => `${(info.firmware / 100).toFixed(2)}${info.beta ? ` beta ${info.beta}` : ''}`

const KEY_NAMES = [...new Set(Object.values(KEYCODES))]
type Button = (typeof BUTTONS)[number]
// P1/P2 são as borboletas de trás, P3/P4 os botões pequenos do lado do LB/RB (docs/PROTOCOL.md)
const GROUPS: [string, Button[]][] = [
  ['Frente', ['A', 'B', 'X', 'Y']], ['Ombros e gatilhos', ['LB', 'RB', 'LT', 'RT', 'P3', 'P4']], ['D-pad', ['Up', 'Down', 'Left', 'Right']],
  ['Centro', ['Select', 'Start', 'Star', 'Home']], ['Clique dos analógicos', ['L3', 'R3']], ['Traseiros', ['P1', 'P2']],
]
const ALIAS: Partial<Record<Button, [string, string]>> = { P1: ['PR', 'P1'], P2: ['PL', 'P2'], P3: ['L4', 'P3'], P4: ['R4', 'P4'] }
// categorias q têm um padrão próprio; macros e perfil não
const RESETTABLE: Partial<Record<PanelKey, Section>> = { buttons: 'buttons', sticks: 'sticks', triggers: 'triggers', rumble: 'rumble', leds: 'leds', gyro: 'gyro' }
const PRESETS = ['#7c3aed', '#ff2d75', '#ff8a00', '#ffd60a', '#30d158', '#00c7be', '#0a84ff', '#ffffff']

interface Props {
  state: State
  dispatch: Dispatch<Action>
  panel: PanelKey
  onPanel: (p: PanelKey) => void
  changed: ReadonlySet<string>
  // macros e backup gravam direto, por isso vêm prontos de quem tem a sessão
  macros?: ReactNode
  backup?: ReactNode
  autoSave: boolean
  onAutoSave: (on: boolean) => void
  turbo: ReadonlySet<InputId>
  // o botão que a pessoa disse ser o do turbo, quando mais de um manda a mesma saída
  turboPicks: ReadonlyMap<InputId, string>
  onTurboPick: (id: InputId, button: string | null) => void
  // perfil que o controle está usando agora
  activeSlot: number
  onSave: () => void
}

export function Editor({ state, dispatch, panel, onPanel, changed, macros, backup, autoSave, onAutoSave, turbo, turboPicks, onTurboPick, activeSlot, onSave }: Props) {
  const doc = state.doc as ConfigDoc
  const n = state.profile
  const slot = doc.slots[n]
  const edit = (fn: (s: Slot) => void) => dispatch({ type: 'edit', fn: (d) => fn(d.slots[n]) })
  const ctx: Ctx = { slot, edit, dirty: (path) => changed.has(`slots/${n}/${path}`) }
  const title = (PANELS.find(([k]) => k === panel) as [PanelKey, string])[1]
  const empty = (
    <div className="empty">
      <p>Este perfil está vazio no controle.</p>
      <button type="button" className="primary" onClick={() => dispatch({ type: 'edit', fn: (d) => void (d.slots[n] = defaultSlot(d, n, profileLabel(n)).slots[n]) })}>
        Criar com os padrões do app
      </button>
    </div>
  )
  // vale o que está gravado no perfil ativo, não o que está só na tela
  const recorded = (state.snap as Snapshot).record.toDoc()
  const playing = activeSlot < 3 ? recorded.slots[activeSlot] : undefined
  const turbos: Turbo[] = [...turbo].map((id) => {
    const output = outputName(id, recorded.gamepad_mode)
    const candidates = turboSources(playing?.flag === 'enabled' ? playing.mapping : null, output)
    const pick = turboPicks.get(id)
    const button = candidates.length === 1 ? candidates[0]! : pick && candidates.includes(pick) ? pick : null
    return { id, output, candidates, button }
  })
  const body: Record<PanelKey, () => ReactNode> = {
    buttons: () => <Buttons {...ctx} turbos={turbos} onTurboPick={onTurboPick} marked={activeSlot > 2 || activeSlot === n} onMacros={() => onPanel('macros')} />,
    sticks: () => <Ranges {...ctx} sec="sticks" />,
    triggers: () => <Ranges {...ctx} sec="triggers" />,
    leds: () => <Leds {...ctx} theme={state.theme} onTheme={(t) => dispatch({ type: 'theme', theme: t })} />,
    profile: () => <Profile {...ctx} state={state} backup={backup} autoSave={autoSave} onAutoSave={onAutoSave} onCopy={(to) => dispatch({ type: 'copy', to })} onApply={(saved) => dispatch({ type: 'apply', saved })} onDefaults={() => dispatch({ type: 'edit', fn: (d) => void (d.slots[n] = defaultSlot(d, n, d.slots[n].name).slots[n]) })} />,
    rumble: () => <Rumble {...ctx} />,
    gyro: () => <Gyro {...ctx} dirtyGyro={[...changed].some((p) => p.startsWith(`slots/${n}/sixaxis/`))} onSave={onSave} />,
    macros: () => macros,
  }

  return (
    <>
      <div className="tiles" role="group" aria-label="Categorias">
        {PANELS.map(([key, name]) => (
          <button key={key} type="button" className="tile" aria-pressed={key === panel} onClick={() => onPanel(key)}>
            {ICONS[key]}<span>{name}</span>
          </button>
        ))}
      </div>
      <section key={panel} className="panel" aria-labelledby="panel-title">
        <h2 id="panel-title">{title}</h2>
        {RESETTABLE[panel] && slot.flag === 'enabled' && (
          <button type="button" className="reset-section" onClick={() => edit((s) => resetSection(s, RESETTABLE[panel]!, doc.gamepad_mode))}>
            {`Voltar ${title.toLowerCase()} ao padrão`}
          </button>
        )}
        {slot.flag !== 'enabled' && panel !== 'macros' && empty}
        {(slot.flag === 'enabled' || panel === 'profile' || panel === 'macros') && body[panel]()}
      </section>
    </>
  )
}

interface Ctx {
  slot: Slot
  edit: (fn: (s: Slot) => void) => void
  dirty: (path: string) => boolean
}

const mark = (on: boolean) => (on ? { 'data-changed': '' } : {})

type ButtonsProps = Ctx & { onMacros: () => void; turbos: Turbo[]; onTurboPick: (id: InputId, button: string | null) => void; marked: boolean }

const buttonName = (b: string) => ALIAS[b as Button]?.[0] ?? b

function Buttons({ slot, edit, dirty, onMacros, turbos, onTurboPick, marked }: ButtonsProps) {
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

interface SliderProps {
  id: string
  label: string
  max: number
  value: number
  changed: boolean
  onChange: (v: number) => void
}

function Slider({ id, label, max, value, changed, onChange }: SliderProps) {
  const set = (e: { target: { value: string } }) => onChange(Number(e.target.value))
  return (
    <div className="slider" {...mark(changed)}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={0} max={max} value={value} onChange={set} style={{ '--p': `${(Math.min(value, max) / max) * 100}%` } as CSSProperties} />
      <input type="number" aria-label={`${label} (valor)`} min={0} max={max} value={value} onChange={set} />
    </div>
  )
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

// features fica num campo só (máscara); formato desconhecido não vira toggle pra não estragar o q tá lá
function Features({ slot, edit, list }: Ctx & { list: [string, string][] }) {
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

function UnknownFeatures({ slot }: Ctx) {
  const features = slot.special.features
  return Array.isArray(features) ? null : <p className="hint">Opções extras em formato desconhecido ({features}), ficam como estão.</p>
}

type Side = 'left' | 'right'
type Sec = 'sticks' | 'triggers'
const SIDES: [Side, string, string][] = [['left', 'L', 'esquerdo'], ['right', 'R', 'direito']]
const RANGES: Record<Sec, { max: number; unit: string; start: string; end: string; both: [string, string][] }> = {
  sticks: { max: 128, unit: 'S', start: 'zona morta', end: 'alcance', both: [['swap_sticks', 'Trocar analógicos'], ['swap_LS_dpad', 'Trocar LS com d-pad']] },
  triggers: { max: 255, unit: 'T', start: 'início', end: 'fim', both: [['swap_triggers', 'Trocar gatilhos'], ['trigger_rumble', 'Vibração nos gatilhos']] },
}

// analógicos e gatilhos têm a mesma forma: início/fim por lado, mais as features dos dois
function Ranges({ sec, ...ctx }: Ctx & { sec: Sec }) {
  const { slot, edit, dirty } = ctx
  const { max, unit, both } = RANGES[sec]
  const pct = (v: number) => (Math.min(v, max) / max) * 100
  // o que o controle está mandando agora, já com o que está gravado nele
  const { snapshot } = useGamepad()
  return (
    <div className="cards">
      {SIDES.map(([side, k, name]) => {
        const short = `${k}${unit}`
        const value = (end: 'start' | 'end') => slot[sec][`${side}_${end}`]
        const stick = snapshot[side]
        const amount = sec === 'sticks' ? Math.min(1, Math.hypot(stick.x, stick.y)) : snapshot[side === 'left' ? 'lt' : 'rt']
        const live = Math.round(amount * 100)
        return (
          <div key={side} className="card">
            <h3>{sec === 'sticks' ? `Analógico ${name}` : short}</h3>
            {sec === 'sticks' ? (
              <LiveStick x={stick.x} y={stick.y} reach={pct(value('end'))} dead={pct(value('start'))} />
            ) : (
              <div className="preview-trigger" aria-hidden="true">
                <span style={{ left: `${pct(value('start'))}%`, right: `${100 - pct(value('end'))}%` }} />
                <i className="live" style={{ width: `${live}%` }} />
              </div>
            )}
            {sec === 'triggers' && <p className="live-value">{`Agora: ${live}%`}</p>}
            {(['start', 'end'] as const).map((end) => (
              <Slider key={end} id={`${sec}-${side}_${end}`} label={`${short} ${RANGES[sec][end]}`} max={max} value={value(end)}
                changed={dirty(`${sec}/${side}_${end}`)} onChange={(v) => edit((s) => void (s[sec][`${side}_${end}`] = v))} />
            ))}
            {sec === 'sticks' && <Features {...ctx} list={[[`invert_${short}_X`, `Inverter ${short} X`], [`invert_${short}_Y`, `Inverter ${short} Y`]]} />}
          </div>
        )
      })}
      <div className="card wide">
        <h3>Os dois</h3>
        <Features {...ctx} list={both} />
        <UnknownFeatures {...ctx} />
        <p className="hint">"Agora" mostra o que o controle está enviando, com a configuração já gravada nele. Aperte um botão se nada se mexer.</p>
      </div>
    </div>
  )
}

type ColorKey = 'color' | 'bg_color'

function Leds({ slot, edit, dirty, theme, onTheme }: Ctx & { theme: number | null; onTheme: (t: number) => void }) {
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

function Rumble({ slot, edit, dirty }: Ctx) {
  return (
    <div className="cards">
      <RumbleTest />
      <div className="card">
        <h3>Motores</h3>
        {SIDES.map(([side, , name]) => (
          <Slider key={side} id={`rumble-${side}`} label={`Motor ${name} (%)`} max={100} value={Math.round((slot.rumble[side] ?? 1) * 100)}
            changed={dirty(`rumble/${side}`)} onChange={(v) => edit((s) => void (s.rumble[side] = Math.min(100, Math.max(0, v)) / 100))} />
        ))}
      </div>
      <div className="card">
        <h3>Vibração nos gatilhos</h3>
        <Features slot={slot} edit={edit} dirty={dirty} list={[['trigger_rumble', 'Ativar']]} />
        {SIDES.flatMap(([side, k]) => ([['start', 'início'], ['end', 'fim']] as const).map(([end, text]) => (
          <Slider key={side + end} id={`xr-${side}_${end}`} label={`${k}T ${text} (%)`} max={100} value={slot.xinput_rumble[`${side}_${end}`]}
            changed={dirty(`xinput_rumble/${side}_${end}`)} onChange={(v) => edit((s) => void (s.xinput_rumble[`${side}_${end}`] = Math.min(100, Math.max(1, v))))} />
        )))}
      </div>
    </div>
  )
}

function Gyro({ slot, edit, dirtyGyro, onSave }: Ctx & { dirtyGyro: boolean; onSave: () => void }) {
  const { snapshot } = useGamepad()
  const g = slot.sixaxis
  const type = gyroType(g)
  return (
    <div className="cards">
      <div className="card wide">
        <h3>Usar o movimento como</h3>
        <Segmented name="gyro-type" value={type} onChange={(v) => edit((s) => setGyroType(s, v))}
          options={[[0, 'Desligado'], [1, 'Analógico direito'], [2, 'Analógico esquerdo']] as const} />
        <p className="hint">Inclinar o controle passa a mexer um analógico, bom para mirar em jogos. Escolha o analógico e o botão que ativa, grave no controle e incline segurando o botão.</p>
      </div>
      {type !== 0 && (
        <>
          <div className="card">
            <h3>Testar o giroscópio</h3>
            <LiveStick x={snapshot[type === 1 ? 'right' : 'left'].x} y={snapshot[type === 1 ? 'right' : 'left'].y} />
            {dirtyGyro && (
              <div className="warn">
                <span>Grave antes de testar: o controle ainda usa a configuração anterior.</span>
                <button type="button" className="primary" onClick={onSave}>Gravar agora</button>
              </div>
            )}
            <p className="hint">{`Segure o botão de ativação (no modo liga/desliga, aperte uma vez) e incline o controle: o ponto do analógico ${type === 1 ? 'direito' : 'esquerdo'} deve se mover.`}</p>
          </div>
          <div className="card">
            <h3>Ativação</h3>
            <Segmented name="gyro-mode" value={g.trigger_mode} onChange={(v) => edit((s) => void (s.sixaxis.trigger_mode = v))}
              options={[[1, 'Segurando'], [2, 'Liga/desliga']] as const} />
            <h3>Botão</h3>
            <Segmented name="gyro-key" value={g.keys_map} options={GYRO_KEYS} onChange={(v) => edit((s) => void (s.sixaxis.keys_map = v))} />
          </div>
          <div className="card">
            <h3>Ajustes</h3>
            <Slider id="gyro-sens" label="Sensibilidade" max={10} value={g.sensitivity} changed={false}
              onChange={(v) => edit((s) => void (s.sixaxis.sensitivity = Math.min(10, Math.max(1, v))))} />
            <Slider id="gyro-dead" label="Compensação de zona morta (%)" max={100} value={g.dead_compensate} changed={false}
              onChange={(v) => edit((s) => void (s.sixaxis.dead_compensate = Math.min(100, Math.max(0, v))))} />
          </div>
        </>
      )}
    </div>
  )
}

type ProfileProps = Ctx & { state: State; backup: ReactNode; onDefaults: () => void; onCopy: (to: 0 | 1 | 2) => void; onApply: (saved: SavedProfile) => void; autoSave: boolean; onAutoSave: (on: boolean) => void }

function Profile({ slot, edit, state, backup, onDefaults, onCopy, onApply, autoSave, onAutoSave }: ProfileProps) {
  const snap = state.snap as Snapshot
  const read = snap.record.toDoc()
  const pid = snap.info.devicePid
  return (
    <div className="cards">
      {slot.flag === 'enabled' && (
        <div className="card">
          <label htmlFor="profile-name">Nome do perfil</label>
          <input id="profile-name" name="profile-name" className="text" autoComplete="off" spellCheck={false} value={slot.name} maxLength={16} onChange={(e) => edit((s) => void (s.name = e.target.value))} />
          <p className="hint">Até 16 caracteres, aparece no app oficial.</p>
          <div className="row">
            <button type="button" onClick={onDefaults}>Voltar ao padrão</button>
            <button type="button" onClick={() => edit((s) => void (s.flag = 'off'))}>Apagar perfil</button>
          </div>
        </div>
      )}
      {slot.flag === 'enabled' && (
        <div className="card">
          <h3>Copiar este perfil</h3>
          <div className="row">
            {([0, 1, 2] as const).filter((i) => i !== state.profile).map((i) => (
              <button key={i} type="button" onClick={() => onCopy(i)}>{`Copiar para o ${profileLabel(i)}`}</button>
            ))}
          </div>
          <p className="hint">Substitui os ajustes do destino, que mantém o nome e as macros dele. O tema de LED já vale para os três. Nada é gravado antes da revisão.</p>
        </div>
      )}
      <LibraryCard slot={slot} target={profileLabel(state.profile)} mode={read.gamepad_mode} onApply={onApply} />
      {backup}
      <div className="card">
        <h3>Gravação</h3>
        <Switch label="Salvar automaticamente" checked={autoSave} onChange={onAutoSave} />
        <p className="hint">Ligado, cada ajuste é gravado um segundo depois, sem pedir confirmação. Criar ou apagar perfil e voltar ao padrão continuam pedindo revisão.</p>
      </div>
      <section className="card" aria-labelledby="info-title">
        <h3 id="info-title">Controle</h3>
        <dl className="info">
          <dt>Firmware</dt>
          <dd>{firmware(snap)}</dd>
          <dt>PID reportado</dt>
          <dd translate="no">{`0x${pid.toString(16).padStart(4, '0')} (${PIDS[pid] ?? '?'})`}</dd>
          <dt>Modo</dt>
          <dd>{gamepadModeName(read.gamepad_mode)}</dd>
          <dt>Perfil ativo</dt>
          <dd>{activeProfile(read)}</dd>
          <dt>Tema de LED</dt>
          <dd>{themeLabel(snap.theme)}</dd>
        </dl>
        <p className="hint">Com a sessão aberta, a página fica lendo o controle para ele atender a configuração.</p>
      </section>
    </div>
  )
}

export const activeProfile = (doc: ConfigDoc) => (doc.cur_slot < 3 ? profileLabel(profileIndex(doc.cur_slot)) : 'padrão (sem perfil custom)')
