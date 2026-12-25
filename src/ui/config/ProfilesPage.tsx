import { useState } from 'react'
import { parseBackup, type Backup } from '../../core/application/backup'
import { defaultSlot } from '../../core/domain/record'
import { download } from '../download'
import type { Controller } from '../useController'
import { Card } from './widgets'

export function ProfilesPage({ c }: { c: Controller }) {
  const [pending, setPending] = useState<{ name: string; backup: Backup } | null>(null)
  const doc = c.doc!
  const slot = doc.slots[c.profile]
  const n = c.profile + 1

  const exportBackup = () =>
    c.run('Lendo tudo do controle…', async () => {
      const { record, theme } = c.loaded!
      download(`backup-ultimate2-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await c.session.current!.backup(record, theme), null, 2))
      return { tone: 'ok', text: 'Backup baixado.' }
    })

  async function pick(file: File | undefined) {
    if (!file) return
    try {
      setPending({ name: file.name, backup: parseBackup(await file.text()) })
    } catch (e) {
      c.setStatus({ tone: 'error', text: (e as Error).message })
    }
  }

  return (
    <div className="grade">
      <Card title={`Perfil ${n}`}>
        {slot.flag === 'enabled' ? (
          <>
            <label className="campo">
              Nome
              <input type="text" maxLength={16} value={slot.name} onChange={(e) => c.edit((s) => void (s.name = e.target.value))} />
            </label>
            <div className="linha">
              <button type="button" className="secundario" onClick={() => c.replaceDoc(defaultSlot(doc, c.profile, slot.name))}>Voltar ao padrão</button>
              <button type="button" className="secundario" onClick={() => c.edit((s) => void (s.flag = 'off'))}>Apagar perfil</button>
            </div>
          </>
        ) : (
          <>
            <p>Este perfil está vazio.</p>
            <button type="button" className="acao" onClick={() => c.replaceDoc(defaultSlot(doc, c.profile, `Perfil ${n}`))}>Criar perfil</button>
          </>
        )}
        <p className="nota">
          Perfil ativo no controle: {doc.cur_slot < 3 ? doc.cur_slot + 1 : 'nenhum (padrão de fábrica)'}. Troque pelo botão de perfil do controle.
        </p>
      </Card>
      <Card title="Backup">
        <button type="button" className="acao" disabled={c.busy} onClick={exportBackup}>Baixar backup</button>
        <label className="campo">
          Restaurar de um arquivo
          <input type="file" accept=".json" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {pending && (
          <div className="aviso">
            <p>Restaurar "{pending.name}"? Os três perfis, as macros e as luzes do controle serão substituídos.</p>
            <div className="linha">
              <button type="button" className="acao" disabled={c.busy || c.dirty} onClick={() => {
                const { backup } = pending
                setPending(null)
                void c.write('Restaurando… não desligue.', 'Backup restaurado e conferido.', (s, loaded) => s.restore(loaded.record, backup))
              }}>Restaurar</button>
              <button type="button" className="secundario" onClick={() => setPending(null)}>Cancelar</button>
            </div>
            {c.dirty && <p>Salve ou descarte as alterações pendentes antes.</p>}
          </div>
        )}
      </Card>
    </div>
  )
}
