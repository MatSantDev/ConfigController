// O que está só na tela, com o caminho para mandar ao controle ou descartar.
import type { Plan } from '../../application/config-session'

interface Props {
  // problem = valor inválido, não dá para gravar
  pending: { plan: Plan; count: number } | { problem: string }
  busy: boolean
  onReview: (plan: Plan) => void
  onDiscard: () => void
}

export function PendingBar({ pending, busy, onReview, onDiscard }: Props) {
  const problem = 'problem' in pending ? pending.problem : null
  return (
    <section className="card pendbar" aria-label="Alterações pendentes">
      <span aria-live="polite">{problem ?? `${'count' in pending ? pending.count : 0} ${'count' in pending && pending.count === 1 ? 'alteração' : 'alterações'} só na tela, ainda não no controle.`}</span>
      <div className="row">
        <button type="button" disabled={busy} onClick={onDiscard}>Descartar</button>
        <button type="button" className="primary" disabled={busy || !!problem} onClick={() => 'plan' in pending && onReview(pending.plan)}>Revisar e gravar</button>
      </div>
    </section>
  )
}
