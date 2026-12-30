// Edição staged do perfil escolhido, um painel por categoria: nada aqui fala com o controle, só despacha pro reducer.
import type { Dispatch, ReactNode } from 'react'
import type { Snapshot } from '../../application/config-session'
import type { ProfileMacro } from '../../domain/library'
import type { MacroDraft } from '../../domain/macros'
import type { ProfileIndex } from '../../domain/values'
import { defaultSlot } from '../../domain/record'
import { resetSection, type Section } from '../../domain/reset'
import { turboSources } from '../../domain/turbo'
import type { ConfigDoc, Slot } from '../../domain/types'
import { profileLabel } from '../../domain/values'
import type { InputId } from '../../input/snapshot'
import { Buttons } from './editor/Buttons'
import { Gyro } from './editor/GyroPanel'
import { Leds } from './editor/Leds'
import { Profile } from './editor/Profile'
import { Ranges } from './editor/Ranges'
import { Rumble } from './editor/Rumble'
import type { Ctx } from './editor/shared'
import { DpadStick } from './DpadStick'
import { ICONS } from './icons'
import type { PanelKey } from './pad-geometry'
import type { Action, State } from './state'
import { outputName, type Turbo } from './TurboCard'

const PANELS: [PanelKey, string][] = [['buttons', 'Botões'], ['sticks', 'Analógicos'], ['triggers', 'Gatilhos'], ['rumble', 'Vibração'],
  ['leds', 'Luzes'], ['gyro', 'Giroscópio'], ['macros', 'Macros'], ['profile', 'Perfil']]
// categorias q têm um padrão próprio; macros e perfil não
const RESETTABLE: Partial<Record<PanelKey, Section>> = { buttons: 'buttons', sticks: 'sticks', triggers: 'triggers', rumble: 'rumble', leds: 'leds', gyro: 'gyro' }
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
  unsaved: boolean
  onSaveMacro: (draft: MacroDraft) => void
  // as macros de um perfil com os passos; null = não deu para ler
  readMacros: (n: ProfileIndex) => Promise<ProfileMacro[] | null>
}

export function Editor({ state, dispatch, panel, onPanel, changed, macros, backup, autoSave, onAutoSave, turbo, turboPicks, onTurboPick, activeSlot, onSave, unsaved, onSaveMacro, readMacros }: Props) {
  const doc = state.doc as ConfigDoc
  const n = state.profile
  const slot = doc.slots[n]
  const edit = (fn: (s: Slot) => void) => dispatch({ type: 'edit', fn: (d) => fn(d.slots[n]) })
  const copy = async (to: ProfileIndex, withMacros: boolean) => {
    const macros = withMacros ? await readMacros(n) : []
    if (macros) dispatch({ type: 'copy', from: n, to, macros })
  }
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
    buttons: () => <Buttons key={`${n}${JSON.stringify(recorded.slots[n].macros)}`} {...ctx} profile={n} unsaved={unsaved} onSaveMacro={onSaveMacro}
      turbos={turbos} onTurboPick={onTurboPick} marked={activeSlot > 2 || activeSlot === n} onMacros={() => onPanel('macros')} />,
    sticks: () => <><Ranges {...ctx} sec="sticks" /><DpadStick /></>,
    triggers: () => <Ranges {...ctx} sec="triggers" />,
    leds: () => <Leds {...ctx} theme={state.theme} onTheme={(t) => dispatch({ type: 'theme', theme: t })} />,
    profile: () => <Profile {...ctx} state={state} backup={backup} autoSave={autoSave} onAutoSave={onAutoSave} onCopy={(to, withMacros) => void copy(to, withMacros)} readMacros={() => readMacros(n)} onApply={(saved) => dispatch({ type: 'apply', saved })} onDefaults={() => dispatch({ type: 'edit', fn: (d) => void (d.slots[n] = defaultSlot(d, n, d.slots[n].name).slots[n]) })} />,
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
