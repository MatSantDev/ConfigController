import { useState } from 'react'
import { parseBackup, parseBinaryBackup, type Backup } from '../../application/backup'

export function BackupCard({ busy, unsaved, onExport, onRestore }: {
  busy: boolean; unsaved: boolean; onExport: () => void; onRestore: (backup: Backup) => void
}) {
  const [pending, setPending] = useState<{ name: string; backup: Backup } | null>(null)
  const [problem, setProblem] = useState('')

  async function pick(file: File | undefined) {
    if (!file) return
    setProblem('')
    try {
      const backup = file.name.toLowerCase().endsWith('.bin') ? parseBinaryBackup(new Uint8Array(await file.arrayBuffer())) : parseBackup(await file.text())
      setPending({ name: file.name, backup })
    } catch (e) {
      setProblem((e as Error).message)
    }
  }

  return (
    <section className="card" aria-labelledby="backup-title">
      <h3 id="backup-title">Backup</h3>
      <p className="hint">Guarda os três perfis, as macros e o tema de LED num arquivo.</p>
      <button type="button" disabled={busy} onClick={onExport}>Baixar backup</button>
      <label htmlFor="restore-file">Restaurar de um arquivo</label>
      <input id="restore-file" type="file" accept=".json,.bin" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {problem && <p className="warn" role="alert">{problem}</p>}
      {pending && (
        <div className="warn">
          <div className="confirm">
            <span>Restaurar "{pending.name}"? {pending.backup.macros ? 'Os três perfis, as macros e as luzes serão substituídos.' : 'Os três perfis serão substituídos; as macros do controle ficam como estão.'}</span>
            {unsaved && <span>Grave ou descarte as alterações pendentes antes.</span>}
            <div className="row">
              <button type="button" className="primary" disabled={busy || unsaved} onClick={() => { onRestore(pending.backup); setPending(null) }}>Restaurar</button>
              <button type="button" onClick={() => setPending(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
