// Biblioteca de perfis: fica no PC (localStorage), aplicar só mexe na tela e passa pela revisão.
import { useState } from 'react'
import { parseLibrary, serializeLibrary, upsert, type SavedProfile } from '../../domain/library'
import type { Slot } from '../../domain/types'
import { gamepadModeName } from '../../domain/values'
import { download } from './download'

export const LIBRARY_KEY = 'biblioteca'

function stored(): SavedProfile[] {
  const raw = localStorage.getItem(LIBRARY_KEY)
  if (!raw) return []
  try {
    return parseLibrary(raw)
  } catch {
    // guarda uma cópia: o próximo salvar escreveria por cima do que não deu para ler
    localStorage.setItem(`${LIBRARY_KEY}-ilegivel`, raw)
    return []
  }
}

interface Props {
  // o perfil aberto na tela
  slot: Slot
  target: string
  mode: number
  onApply: (p: SavedProfile) => void
}

export function LibraryCard({ slot, target, mode, onApply }: Props) {
  const [list, setList] = useState(stored)
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const [problem, setProblem] = useState('')

  function store(next: SavedProfile[]) {
    localStorage.setItem(LIBRARY_KEY, serializeLibrary(next))
    setList(next)
    setRemoving(null)
    setProblem('')
  }

  function save() {
    const { macros: _, ...rest } = slot
    store(upsert(list, [{ name: name.trim(), mode, slot: rest }]))
    setName('')
  }

  async function pick(file: File | undefined) {
    if (!file) return
    try {
      store(upsert(list, parseLibrary(await file.text())))
    } catch (e) {
      setProblem((e as Error).message)
    }
  }

  const exists = list.some((p) => p.name === name.trim())
  return (
    <section className="card" aria-labelledby="library-title">
      <h3 id="library-title">Biblioteca de perfis</h3>
      <p className="hint">Guarda os ajustes no PC para usar em qualquer perfil do controle. As macros não entram.</p>
      {slot.flag === 'enabled' && (
        <div className="row">
          <input className="text" aria-label="Nome na biblioteca" placeholder="Ex.: Corrida" autoComplete="off" spellCheck={false} maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" disabled={!name.trim()} onClick={save}>{exists ? 'Substituir' : `Salvar ${target}`}</button>
        </div>
      )}
      <ul className="library">
        {list.map((p) => (
          <li key={p.name}>
            <span translate="no">{p.name}</span>
            <button type="button" disabled={p.mode !== mode} aria-label={`Aplicar ${p.name}`} onClick={() => onApply(p)}>{`Aplicar no ${target}`}</button>
            <button type="button" aria-label={`${removing === p.name ? 'Confirmar: apagar' : 'Apagar'} ${p.name}`}
              onClick={() => (removing === p.name ? store(list.filter((x) => x !== p)) : setRemoving(p.name))}>
              {removing === p.name ? 'Confirmar' : 'Apagar'}
            </button>
            {p.mode !== mode && <small>{`Salvo no modo ${gamepadModeName(p.mode)}: mude o controle para usar.`}</small>}
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="hint">Nenhum perfil salvo ainda.</p>}
      <button type="button" disabled={list.length === 0} onClick={() => download('perfis-ultimate2.json', serializeLibrary(list))}>Exportar perfis</button>
      <label htmlFor="library-file">Importar de um arquivo (nomes iguais são substituídos)</label>
      <input id="library-file" type="file" accept=".json" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {problem && <p className="warn" role="alert">{problem}</p>}
    </section>
  )
}
