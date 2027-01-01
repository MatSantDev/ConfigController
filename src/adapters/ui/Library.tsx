// Biblioteca de perfis: fica no PC (localStorage), aplicar só mexe na tela e passa pela revisão.
import { useState } from 'react'
import { serializeLibrary, type ProfileMacro, type SavedProfile } from '../../domain/library'
import type { Slot } from '../../domain/types'
import { gamepadModeName } from '../../domain/values'
import { download } from './download'
import { Switch } from './editor/shared'
import { profileStore } from './library-store'
import { summarize } from './profile-summary'
import { useVirtual } from './useVirtual'

// igualdade por conteúdo: a ordem dos campos muda entre o controle e um arquivo importado
function same(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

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
  const { desktop, state } = useVirtual()
  // só com a chave ligada os ajustes são deste perfil; senão fica o que a cópia já tinha
  const virtualFor = (saved?: SavedProfile) => (state?.on ? state.settings : saved?.virtual)
  const [withMacros, setWithMacros] = useState(true)
  // null = acompanha o nome do perfil aberto
  const [typed, setName] = useState<string | null>(null)
  const name = typed ?? slot.name
  const [removing, setRemoving] = useState<string | null>(null)
  const [seeing, setSeeing] = useState<string | null>(null)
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
    const virtual = virtualFor(list.find((p) => p.name === name.trim()))
    add(serializeLibrary([{ name: name.trim(), mode, slot: rest, ...(macros.length ? { macros } : {}), ...(virtual ? { virtual } : {}) }]))
  }

  async function pick(file: File | undefined) {
    if (file) add(await file.text())
  }

  const { macros: _, ...settings } = slot
  const entry = list.find((p) => p.name === name.trim())
  // com macros não dá para afirmar que a cópia está em dia: lê-las exige o controle
  const upToDate = !!entry && entry.mode === mode && !entry.macros && !(withMacros && macroCount) && same(entry.virtual, virtualFor(entry)) &&
    same({ ...entry.slot, name: '' }, { ...settings, name: '' })
  return (
    <section className="card" aria-labelledby="library-title">
      <h3 id="library-title">Biblioteca de perfis</h3>
      <p className="hint">Guarda no PC uma cópia deste perfil, para usar em outro ou num jogo. Ela não muda sozinha: depois de ajustar o perfil, atualize a cópia.</p>
      {slot.flag === 'enabled' && (
        <div className="row">
          <input className="text" aria-label="Nome na biblioteca" placeholder="Ex.: Corrida" autoComplete="off" spellCheck={false} maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" disabled={!name.trim() || upToDate} onClick={() => void save()}>{upToDate ? 'Salvo na biblioteca' : entry ? 'Atualizar na biblioteca' : 'Salvar na biblioteca'}</button>
        </div>
      )}
      {slot.flag === 'enabled' && macroCount > 0 && <Switch label={`Salvar também as macros (${macroCount})`} checked={withMacros} onChange={setWithMacros} />}
      <ul className="library">
        {list.map((p) => (
          <li key={p.name}>
            <span translate="no">{p.name}</span>
            {p.macros && <small className="inline">{p.macros.length === 1 ? '1 macro' : `${p.macros.length} macros`}</small>}
            <button type="button" aria-expanded={seeing === p.name} aria-label={`Ver ${p.name}`} onClick={() => setSeeing(seeing === p.name ? null : p.name)}>
              {seeing === p.name ? 'Fechar' : 'Ver'}
            </button>
            <button type="button" disabled={p.mode !== mode} aria-label={`Aplicar ${p.name}`} onClick={() => { onApply(p); if (p.virtual) void desktop?.tuneVirtual?.({ mode: 'xbox', ...p.virtual }) }}>{`Aplicar no ${target}`}</button>
            <button type="button" aria-label={`${removing === p.name ? 'Confirmar: apagar' : 'Apagar'} ${p.name}`}
              onClick={() => { if (removing === p.name) profileStore.remove(p); setRemoving(removing === p.name ? null : p.name) }}>
              {removing === p.name ? 'Confirmar' : 'Apagar'}
            </button>
            {p.mode !== mode && <small>{`Salvo no modo ${gamepadModeName(p.mode)}: mude o controle para usar.`}</small>}
            {seeing === p.name && (
              <dl className="summary">
                {summarize(p).map(([title, lines]) => (
                  <div key={title}>
                    <dt>{title}</dt>
                    {lines.map((line, i) => <dd key={i}>{line}</dd>)}
                  </div>
                ))}
              </dl>
            )}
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
