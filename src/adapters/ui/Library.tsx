// Biblioteca de perfis: fica no PC (localStorage), aplicar só mexe na tela e passa pela revisão.
import { useState } from 'react'
import { serializeLibrary, type ProfileMacro, type SavedProfile } from '../../domain/library'
import type { Slot } from '../../domain/types'
import { gamepadModeName } from '../../domain/values'
import { download } from './download'
import { Switch } from './editor/shared'
import { profileStore } from './library-store'

interface Props {
  // o perfil aberto na tela
  slot: Slot
  target: string
  mode: number
  // quantas macros este perfil tem
  macroCount: number
  // null = não deu para ler
  readMacros: () => Promise<ProfileMacro[] | null>
  onApply: (p: SavedProfile) => void
}

export function LibraryCard({ slot, target, mode, macroCount, readMacros, onApply }: Props) {
  const list = profileStore.use()
  const [withMacros, setWithMacros] = useState(true)
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const [problem, setProblem] = useState('')

  function add(text: string) {
    try {
      profileStore.add(text)
      setProblem('')
    } catch (e) {
      setProblem((e as Error).message)
    }
    setRemoving(null)
  }

  async function save() {
    const { macros: _, ...rest } = slot
    const macros = withMacros && macroCount ? await readMacros() : []
    if (!macros) return
    add(serializeLibrary([{ name: name.trim(), mode, slot: rest, ...(macros.length ? { macros } : {}) }]))
    setName('')
  }

  async function pick(file: File | undefined) {
    if (file) add(await file.text())
  }

  const exists = list.some((p) => p.name === name.trim())
  return (
    <section className="card" aria-labelledby="library-title">
      <h3 id="library-title">Biblioteca de perfis</h3>
      <p className="hint">Guarda os ajustes no PC para usar em qualquer perfil do controle.</p>
      {slot.flag === 'enabled' && (
        <div className="row">
          <input className="text" aria-label="Nome na biblioteca" placeholder="Ex.: Corrida" autoComplete="off" spellCheck={false} maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" disabled={!name.trim()} onClick={() => void save()}>{exists ? 'Substituir' : `Salvar ${target}`}</button>
        </div>
      )}
      {slot.flag === 'enabled' && macroCount > 0 && <Switch label={`Salvar também as macros (${macroCount})`} checked={withMacros} onChange={setWithMacros} />}
      <ul className="library">
        {list.map((p) => (
          <li key={p.name}>
            <span translate="no">{p.name}</span>
            {p.macros && <small className="inline">{p.macros.length === 1 ? '1 macro' : `${p.macros.length} macros`}</small>}
            <button type="button" disabled={p.mode !== mode} aria-label={`Aplicar ${p.name}`} onClick={() => onApply(p)}>{`Aplicar no ${target}`}</button>
            <button type="button" aria-label={`${removing === p.name ? 'Confirmar: apagar' : 'Apagar'} ${p.name}`}
              onClick={() => { if (removing === p.name) profileStore.remove(p); setRemoving(removing === p.name ? null : p.name) }}>
              {removing === p.name ? 'Confirmar' : 'Apagar'}
            </button>
            {p.mode !== mode && <small>{`Salvo no modo ${gamepadModeName(p.mode)}: mude o controle para usar.`}</small>}
          </li>
        ))}
      </ul>
      {list.some((p) => p.macros) && <p className="hint">Aplicar um perfil com macros substitui as do destino. Dá para conferir antes de gravar.</p>}
      {list.length === 0 && <p className="hint">Nenhum perfil salvo ainda.</p>}
      <button type="button" disabled={list.length === 0} onClick={() => download('perfis-ultimate2.json', serializeLibrary(list))}>Exportar perfis</button>
      <label htmlFor="library-file">Importar de um arquivo (nomes iguais são substituídos)</label>
      <input id="library-file" type="file" accept=".json" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {problem && <p className="warn" role="alert">{problem}</p>}
    </section>
  )
}
