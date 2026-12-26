// Confirmação explícita: lista cada campo q vai mudar (antes -> depois) antes de qualquer escrita.
import type { Plan } from '../../application/config-session'
import type { ConfigDoc } from '../../domain/types'
import { describeChange } from './change-text'
import { themeLabel } from './editor/info'
import { ICONS } from './icons'
import { functionName } from './names'
import { isPresent, triggerName } from '../../domain/macros'
import { profileLabel } from '../../domain/values'

const names = (macros: { name: string; trigger: string }[]) => macros.map((m) => m.name || functionName(m.trigger)).join(', ') || 'nenhuma'

const at = (doc: unknown, path: string) => String(path.split('/').reduce((n, k) => (n as Record<string, unknown>)[k], doc))

interface Props {
  plan: Plan
  doc: ConfigDoc
  theme: number | null
  onConfirm: () => void
  onCancel: () => void
}

function Change({ what, before, after }: { what: string; before: string; after: string }) {
  return (
    <li>
      <span className="what">{what}</span>{' '}
      <span className="diff"><span className="before">{before}</span> → <span className="after">{after}</span></span>
    </li>
  )
}

// campo por campo, antes -> depois; serve à aba Gravar e à confirmação
export function Changes({ plan, doc, theme }: Pick<Props, 'plan' | 'doc' | 'theme'>) {
  const before = plan.base.toDoc()
  return (
    <ul className="changes">
      {plan.changed.map((p) => <Change key={p} {...describeChange(p, at(before, p), at(doc, p))} />)}
      {plan.macros.map(({ slot, macros }) => (
        <Change key={`macros-${slot}`} what={`Macros do ${profileLabel(slot)}`}
          before={names(before.slots[slot].flag === 'enabled' ? before.slots[slot].macros.records.filter(isPresent).map((m) => ({ name: m.name, trigger: triggerName(m) })) : [])} after={names(macros)} />
      ))}
      {plan.theme !== null && <Change what="Tema de LED" before={themeLabel(theme)} after={themeLabel(plan.theme)} />}
    </ul>
  )
}

export function Review({ plan, doc, theme, onConfirm, onCancel }: Props) {
  return (
    <div className="backdrop">
      <div role="dialog" aria-modal="true" aria-labelledby="review-title" aria-describedby="review-text" className="dialog"
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
        <div className="dialog-head">
          {ICONS.alert}
          <h2 id="review-title">Confirmar gravação</h2>
        </div>
        <p id="review-text">Isso grava no controle e salva na memória dele. Depois a página relê tudo para conferir.</p>
        <Changes plan={plan} doc={doc} theme={theme} />
        <div className="dialog-actions">
          <button type="button" autoFocus onClick={onCancel}>Cancelar</button>
          <button type="button" className="primary" onClick={onConfirm}>Gravar no controle</button>
        </div>
      </div>
    </div>
  )
}
