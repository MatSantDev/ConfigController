// Aba Gravar: o que está só na tela, com o caminho para mandar ao controle ou descartar.
import type { Plan } from '../../application/config-session'
import type { ConfigDoc } from '../../domain/types'
import { Changes } from './Review'

interface Props {
  // null = nada pendente; problem = valor inválido, não dá para gravar
  pending: { plan: Plan; count: number } | { problem: string } | null
  doc: ConfigDoc
  theme: number | null
  busy: boolean
  autoSave: boolean
  onAutoSave: (on: boolean) => void
  onReview: (plan: Plan) => void
  onDiscard: () => void
}

export function SavePage({ pending, doc, theme, busy, autoSave, onAutoSave, onReview, onDiscard }: Props) {
  const problem = pending && 'problem' in pending ? pending.problem : null
  const ready = pending && 'plan' in pending && pending.count > 0 ? pending : null
  return (
    <section className="save-page" aria-labelledby="save-title">
      <h1 id="save-title">Gravar no controle</h1>
      {!problem && !ready && <p className="card">Nada para gravar: a tela está igual ao que está no controle.</p>}
      {(problem || ready) && (
        <section className="card" aria-label="Alterações pendentes">
          <h2 aria-live="polite">{problem ?? `${ready!.count} ${ready!.count === 1 ? 'alteração' : 'alterações'}`}</h2>
          <p className="hint">{problem ? 'Corrija o valor para poder gravar.' : 'Só na tela até você confirmar.'}</p>
          {ready && <Changes plan={ready.plan} doc={doc} theme={theme} />}
          <div className="row">
            <button type="button" disabled={busy} onClick={onDiscard}>Descartar</button>
            <button type="button" className="primary" disabled={busy || !ready} onClick={() => onReview(ready!.plan)}>Revisar e gravar</button>
          </div>
        </section>
      )}
      <div className="card">
        <label className="switch">
          <input type="checkbox" role="switch" checked={autoSave} onChange={(e) => onAutoSave(e.target.checked)} />
          <span>Salvar automaticamente</span>
        </label>
        <p className="hint">Ligado, cada ajuste é gravado um segundo depois, sem pedir confirmação. Criar ou apagar perfil e mudanças grandes de uma vez continuam pedindo revisão, aqui nesta aba.</p>
      </div>
    </section>
  )
}
