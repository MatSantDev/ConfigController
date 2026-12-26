import { useState } from 'react'
import { mergeLibraries, parseLibraries, type Libraries } from './library-store'
import { parseBackup, parseBinaryBackup, type Backup } from '../../application/backup'

export function BackupCard({ busy, unsaved, onExport, onRestore }: {
  busy: boolean; unsaved: boolean; onExport: () => void; onRestore: (backup: Backup) => void
}) {
  const [pending, setPending] = useState<{ name: string; backup: Backup; libraries: Libraries | null } | null>(null)
  const [problem, setProblem] = useState('')
  const [merged, setMerged] = useState('')

  async function pick(file: File | undefined) {
    if (!file) return
    setProblem('')
    setMerged('')
    try {
      const backup = file.name.toLowerCase().endsWith('.bin') ? parseBinaryBackup(new Uint8Array(await file.arrayBuffer())) : parseBackup(await file.text())
      let libraries: Libraries | null = null
      try {
        libraries = parseLibraries(backup.bibliotecas)
      } catch {
        setProblem('As bibliotecas deste arquivo estão estragadas e ficam de fora. O resto pode ser restaurado.')
      }
      setPending({ name: file.name, backup, libraries })
    } catch (e) {
      setProblem((e as Error).message)
    }
  }

  function merge(libraries: Libraries) {
    const added = mergeLibraries(libraries)
    setMerged(added === 0 ? 'As bibliotecas deste PC já tinham tudo.' : added === 1 ? '1 item entrou nas bibliotecas.' : `${added} itens entraram nas bibliotecas.`)
  }

  return (
    <section className="card" aria-labelledby="backup-title">
      <h3 id="backup-title">Backup</h3>
      <p className="hint">Guarda os três perfis, as macros, o tema de LED e as bibliotecas de perfis e de macros num arquivo.</p>
      <button type="button" disabled={busy} onClick={onExport}>Baixar backup</button>
      <label htmlFor="restore-file">Restaurar de um arquivo</label>
      <input id="restore-file" type="file" accept=".json,.bin" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {problem && <p className="warn" role="alert">{problem}</p>}
      {merged && <p className="hint" role="status">{merged}</p>}
      {pending && (
        <div className="warn">
          <div className="confirm">
            <span>Restaurar "{pending.name}"? {pending.backup.macros ? 'Os três perfis, as macros e as luzes serão substituídos.' : 'Os três perfis serão substituídos; as macros do controle ficam como estão.'}</span>
            {pending.libraries && <span>{`O arquivo traz ${pending.libraries.perfis.length} ${pending.libraries.perfis.length === 1 ? 'perfil' : 'perfis'} e ${pending.libraries.macros.length} ${pending.libraries.macros.length === 1 ? 'macro' : 'macros'} de biblioteca. Só entram os que faltam neste PC.`}</span>}
            {unsaved && <span>Grave ou descarte as alterações pendentes antes.</span>}
            <div className="row">
              <button type="button" className="primary" disabled={busy || unsaved} onClick={() => { if (pending.libraries) merge(pending.libraries); onRestore(pending.backup); setPending(null) }}>Restaurar</button>
              {pending.libraries && <button type="button" onClick={() => { merge(pending.libraries!); setPending(null) }}>Só as bibliotecas</button>}
              <button type="button" onClick={() => setPending(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
