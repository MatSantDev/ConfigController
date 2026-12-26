// Biblioteca de macros: fica no PC (localStorage). Usar uma só preenche a tela; gravar continua sendo outro passo.
import { useState } from 'react'
import { serializeMacros, type SavedMacro } from '../../domain/macro-library'
import { download } from './download'
import { ICONS } from './icons'
import { macroStore } from './library-store'
import { functionName } from './names'

const content = (m: SavedMacro) => JSON.stringify([m.name, m.trigger, m.cycles, m.intervalMs, m.steps.map((s) => [s.ms, [...s.buttons].sort(), s.ls, s.rs])])
export const sameMacro = (a: SavedMacro, b: SavedMacro) => content(a) === content(b)

// devolve o problema, se houver
function addText(text: string): string | null {
  try {
    macroStore.add(text)
    return null
  } catch (e) {
    return (e as Error).message
  }
}
export const saveToLibrary = (m: SavedMacro) => addText(serializeMacros([m]))

interface Props {
  // número do lugar aberto, de 1 a 4
  place: number
  onUse: (m: SavedMacro) => void
}

export function MacroLibrary({ place, onUse }: Props) {
  const list = macroStore.use()
  const [removing, setRemoving] = useState<string | null>(null)
  const [problem, setProblem] = useState('')

  async function pick(file: File | undefined) {
    if (file) setProblem(addText(await file.text()) ?? '')
  }

  return (
    <details className="card macro-library">
      <summary>
        <h3>Biblioteca de macros</h3>
        <span className="hint">{list.length === 0 ? 'vazia' : `${list.length} ${list.length === 1 ? 'salva' : 'salvas'} no PC`}</span>
        {ICONS.chevron}
      </summary>
      <p className="hint">Sem limite de 4 e para qualquer perfil. "Usar" preenche a macro aberta; depois clique em Gravar no controle.</p>
      <ul className="library">
        {list.map((m) => (
          <li key={m.name}>
            <span translate="no">{m.name}</span>
            <small className="inline">{`${functionName(m.trigger)} · ${m.steps.length} ${m.steps.length === 1 ? 'passo' : 'passos'}`}</small>
            <button type="button" className="small" aria-label={`Usar ${m.name}`} onClick={() => onUse(m)}>{`Usar na macro ${place}`}</button>
            <button type="button" className="small" aria-label={`${removing === m.name ? 'Confirmar: apagar' : 'Apagar'} ${m.name}`}
              onClick={() => { if (removing === m.name) macroStore.remove(m); setRemoving(removing === m.name ? null : m.name) }}>
              {removing === m.name ? 'Confirmar' : 'Apagar'}
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="hint">Nenhuma macro salva ainda.</p>}
      <div className="row">
        <label className="file-button">
          Importar macros
          <input type="file" accept=".json" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button type="button" className="small" disabled={list.length === 0} onClick={() => download('macros-ultimate2.json', serializeMacros(list))}>Exportar macros</button>
        <span className="hint">Ao importar, nomes iguais são substituídos.</span>
      </div>
      {problem && <p className="warn" role="alert">{problem}</p>}
    </details>
  )
}
