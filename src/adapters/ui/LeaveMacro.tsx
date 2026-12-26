// Aviso antes de sair da macro que está sendo editada: ela só existe na tela.
import { ICONS } from './icons'

export function LeaveMacro({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  return (
    <div className="backdrop">
      <div role="dialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-text" className="dialog"
        onKeyDown={(e) => e.key === 'Escape' && onStay()}>
        <div className="dialog-head">
          {ICONS.alert}
          <h2 id="leave-title">Macro não gravada</h2>
        </div>
        <p id="leave-text">As mudanças desta macro ainda não foram para o controle nem para a biblioteca. Se sair agora, elas se perdem.</p>
        <div className="dialog-actions">
          <button type="button" onClick={onLeave}>Sair sem gravar</button>
          <button type="button" className="primary" autoFocus onClick={onStay}>Continuar editando</button>
        </div>
      </div>
    </div>
  )
}
