// Turbo e macros do controle virtual: quem toca é a ponte, aqui só se escolhe.
import { useState } from 'react'
import { MAX_STEPS, STEP_BUTTONS, type Step } from '../../domain/macros'
import { MACROS_MAX, TURBO_MAX, conflict, validAppMacro, type AppMacro, type Virtual } from '../../domain/virtual'
import { macroStore } from './library-store'
import { MacroSteps } from './MacroSteps'
import { functionName } from './names'

export const MODES: Record<AppMacro['mode'], string> = { once: 'uma vez', hold: 'enquanto segura', toggle: 'liga e desliga' }
export const triggerText = (trigger: readonly string[]) => trigger.map(functionName).join(' + ')

const options = STEP_BUTTONS.map((b) => <option key={b} value={b}>{functionName(b)}</option>)
const NEW: AppMacro = { name: '', trigger: ['LB'], mode: 'once', intervalMs: 0, steps: [] }

// part = qual das duas está à vista; ausente = as duas
interface Props { settings: Virtual; tune: (patch: Partial<Virtual>) => void; part?: string }

export function TurboMacros({ settings, tune, part }: Props) {
  const turbo = settings.turbo ?? []
  const macros = settings.macros ?? []
  const [button, setButton] = useState('A')
  const [hz, setHz] = useState(10)
  const [warning, setWarning] = useState('')
  // at = posição na lista; o tamanho dela quando é nova
  const [editing, setEditing] = useState<{ at: number; macro: AppMacro } | null>(null)

  function addTurbo() {
    const next = [...turbo.filter((t) => t.button !== button), { button, hz: Math.min(TURBO_MAX, Math.max(1, Math.round(hz) || 1)) }]
    const problem = conflict({ turbo: next, macros })
    setWarning(problem ?? '')
    if (!problem) tune({ turbo: next })
  }

  return (
    <>
    <section className="card" hidden={part !== undefined && part !== 'turbo'}>
      <h3>Turbo do app</h3>
      <p className="hint">Tocado pelo app, no controle virtual. Alguns jogos online proíbem turbo e macros: confira antes de usar.</p>
      <ul className="extras">
        {turbo.map((t) => (
          <li key={t.button}>
            <span>{`${functionName(t.button)}: ${t.hz} por segundo`}</span>
            <button type="button" className="small" aria-label={`Tirar o turbo de ${functionName(t.button)}`}
              onClick={() => { setWarning(''); tune({ turbo: turbo.filter((x) => x.button !== t.button) }) }}>Tirar</button>
          </li>
        ))}
      </ul>
      <div className="macro-fields">
        <label>Botão do turbo<select value={button} onChange={(e) => setButton(e.target.value)}>{options}</select></label>
        <label>Toques por segundo<input type="number" min={1} max={TURBO_MAX} value={hz} onChange={(e) => setHz(Number(e.target.value))} /></label>
        <button type="button" onClick={addTurbo}>Adicionar turbo</button>
      </div>
      {warning && <p className="warn">{warning}</p>}
    </section>
    <section className="card" hidden={part !== undefined && part !== 'macros'}>
      <h3>Macros do app</h3>
      <p className="hint">Sem o limite das 4 do controle, só com o app aberto. Alguns jogos online proíbem macros.</p>
      <ul className="extras">
        {macros.map((m, i) => (
          <li key={m.name + i}>
            <span>{`${m.name}: ${triggerText(m.trigger)}, ${MODES[m.mode]}`}</span>
            <button type="button" className="small" aria-label={`Editar ${m.name}`} onClick={() => setEditing({ at: i, macro: m })}>Editar</button>
            <button type="button" className="small" aria-label={`Apagar ${m.name}`}
              onClick={() => { setEditing(null); tune({ macros: macros.filter((_, j) => j !== i) }) }}>Apagar</button>
          </li>
        ))}
      </ul>
      {editing
        ? <MacroForm key={editing.at} first={editing.macro} onCancel={() => setEditing(null)} onSave={(macro) => {
            const next = macros.slice()
            next[editing.at] = macro
            const problem = conflict({ turbo, macros: next })
              ?? (validAppMacro(macro) ? null : 'Dê um nome, adicione ao menos um passo e confira os tempos.')
            if (!problem) {
              tune({ macros: next })
              setEditing(null)
            }
            return problem
          }} />
        : <button type="button" disabled={macros.length >= MACROS_MAX} onClick={() => setEditing({ at: macros.length, macro: NEW })}>Nova macro</button>}
    </section>
    </>
  )
}

interface FormProps { first: AppMacro; onSave: (macro: AppMacro) => string | null; onCancel: () => void }

function MacroForm({ first, onSave, onCancel }: FormProps) {
  const saved = macroStore.use()
  const [macro, setMacro] = useState(first)
  const [steps, setSteps] = useState<Step[]>(first.steps)
  const [open, setOpen] = useState<number | null>(null)
  const [warning, setWarning] = useState('')
  const change = (patch: Partial<AppMacro>) => setMacro((old) => ({ ...old, ...patch }))
  const [one = 'LB', two = ''] = macro.trigger

  function bring(name: string) {
    const found = saved.find((m) => m.name === name)
    if (!found) return
    setSteps(structuredClone(found.steps))
    change({ name: macro.name || found.name, intervalMs: found.intervalMs })
    setOpen(null)
  }

  return (
    <div className="macro-form">
      <div className="macro-fields">
        <label>Nome<input type="text" className="text" maxLength={16} value={macro.name} onChange={(e) => change({ name: e.target.value })} /></label>
        <label>Gatilho<select value={one} onChange={(e) => change({ trigger: [e.target.value, ...(two && two !== e.target.value ? [two] : [])] })}>{options}</select></label>
        <label>E também
          <select value={two} onChange={(e) => change({ trigger: e.target.value && e.target.value !== one ? [one, e.target.value] : [one] })}>
            <option value="">nenhum</option>
            {options}
          </select>
        </label>
        <label>Modo
          <select value={macro.mode} onChange={(e) => change({ mode: e.target.value as AppMacro['mode'] })}>
            {Object.entries(MODES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>
        <label>Intervalo (ms)<input type="number" min={0} max={65535} value={macro.intervalMs} onChange={(e) => change({ intervalMs: Number(e.target.value) })} /></label>
        {saved.length > 0 && (
          <label>Trazer da biblioteca
            <select value="" onChange={(e) => bring(e.target.value)}>
              <option value="">escolher…</option>
              {saved.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <MacroSteps steps={steps} setSteps={setSteps} open={open} onOpen={setOpen} capturing={null} />
      <div className="actions">
        <button type="button" disabled={steps.length >= MAX_STEPS}
          onClick={() => { setSteps([...steps, { ms: 50, buttons: [], ls: [127, 127], rs: [127, 127] }]); setOpen(steps.length) }}>Adicionar passo</button>
        <button type="button" onClick={() => setWarning(onSave({ ...macro, steps }) ?? '')}>Salvar macro</button>
        <button type="button" onClick={onCancel}>Cancelar</button>
      </div>
      {warning && <p className="warn">{warning}</p>}
    </div>
  )
}
