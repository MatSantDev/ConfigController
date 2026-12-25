import { useState } from 'react'
import { BUTTONS, KEYCODES } from '../../core/domain/record'
import type { Slot } from '../../core/domain/types'
import { PROTOCOL_NAME } from '../../input/recorder'
import type { InputId } from '../../input/snapshot'
import { ControllerSvg } from '../ControllerSvg'
import { useGamepad } from '../useGamepad'
import { BUTTON_NAMES, functionName, type PhysicalButton } from './names'
import { Card } from './widgets'

const EXTRAS: PhysicalButton[] = ['P3', 'P4', 'P2', 'P1', 'Star']
const FUNCTIONS = [...new Set(Object.values(KEYCODES))]

export function ButtonsPage({ slot, edit }: { slot: Slot; edit: (fn: (s: Slot) => void) => void }) {
  const [selected, setSelected] = useState<PhysicalButton>('A')
  const { snapshot } = useGamepad()
  const value = String(slot.mapping[selected])
  const onSelect = (id: InputId) => {
    const name = (PROTOCOL_NAME[id] ?? id) as PhysicalButton
    if (BUTTONS.includes(name)) setSelected(name)
  }

  return (
    <div className="colunas">
      <section>
        <ControllerSvg snapshot={snapshot} selected={selected} onSelect={onSelect} />
        <div className="opcoes">
          {EXTRAS.map((b) => (
            <button type="button" key={b} aria-pressed={b === selected} onClick={() => setSelected(b)}>{BUTTON_NAMES[b]}</button>
          ))}
        </div>
        <p className="nota">Clique em um botão do desenho (ou nos extras acima) para escolher o que ele faz.</p>
      </section>
      <aside>
        <h2>{BUTTON_NAMES[selected]}</h2>
        <label className="campo">
          Faz a função de
          <select value={value} onChange={(e) => edit((s) => void (s.mapping[selected] = e.target.value))}>
            {(FUNCTIONS.includes(value) ? FUNCTIONS : [value, ...FUNCTIONS]).map((f) => (
              <option key={f} value={f}>{functionName(f)}</option>
            ))}
          </select>
        </label>
        <Card title="Alterados neste perfil">
          <ul className="lista">
            {BUTTONS.filter((b) => !isDefault(b, String(slot.mapping[b]))).map((b) => (
              <li key={b}><button type="button" className="link" onClick={() => setSelected(b)}>{BUTTON_NAMES[b]} → {functionName(String(slot.mapping[b]))}</button></li>
            ))}
          </ul>
        </Card>
      </aside>
    </div>
  )
}

// função de fábrica: cada botão faz ele mesmo, os extras ficam desativados
function isDefault(button: PhysicalButton, value: string) {
  if (['P1', 'P2', 'P3', 'P4', 'Star'].includes(button)) return value === 'None'
  return value === button || (button === 'Start' && value === 'Menu')
}
