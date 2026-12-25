import { BUTTON_NAMES, functionName, type PhysicalButton } from './config/names'
import type { Controller } from './useController'

const SECTIONS: Record<string, string> = {
  flag: 'perfil criado ou apagado', name: 'nome', rumble: 'vibração', sticks: 'analógicos', triggers: 'gatilhos',
  xinput_rumble: 'vibração dos gatilhos', special: 'opções de analógicos e gatilhos', mapping: 'botões', sixaxis: 'giroscópio',
  led_dynamic: 'luz dinâmica', led_hotwheel: 'anel de fogo', led_single: 'cor fixa',
}

function summary(c: Controller): string[] {
  const lines = new Set<string>()
  for (const path of c.plan?.changed ?? []) {
    const [root, slot, section, field] = path.split('/')
    if (root !== 'slots') continue
    if (section === 'mapping' && field !== 'flag') {
      const value = String(c.doc!.slots[Number(slot) as 0 | 1 | 2].mapping[field!])
      lines.add(`Perfil ${Number(slot) + 1}: ${BUTTON_NAMES[field as PhysicalButton]} → ${functionName(value)}`)
    } else lines.add(`Perfil ${Number(slot) + 1}: ${SECTIONS[section!] ?? section}`)
  }
  if (c.plan && c.plan.theme !== null) lines.add('Efeito das luzes')
  return [...lines]
}

export function SaveBar({ c }: { c: Controller }) {
  if (!c.dirty) return null
  return (
    <footer className="salvar">
      {c.plan ? (
        <>
          <ul>{summary(c).map((l) => <li key={l}>{l}</li>)}</ul>
          <div className="linha">
            <button type="button" className="acao" disabled={c.busy} onClick={c.save}>Confirmar e gravar</button>
            <button type="button" className="secundario" disabled={c.busy} onClick={() => c.setPlan(null)}>Voltar</button>
          </div>
        </>
      ) : (
        <div className="linha">
          <span>{c.problem || 'Há alterações não salvas.'}</span>
          <button type="button" className="acao" disabled={c.busy || !!c.problem} onClick={c.review}>Salvar no controle</button>
          <button type="button" className="secundario" disabled={c.busy} onClick={c.discard}>Descartar</button>
        </div>
      )}
    </footer>
  )
}
