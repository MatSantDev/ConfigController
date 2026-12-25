import { ICONS } from '../icons'
import { LivePad } from '../Pad'
import type { Wiring } from '../wiring'

export function Landing({ wiring, busy, onConnect }: { wiring: Wiring; busy: boolean; onConnect: () => void }) {
  const { supported } = wiring
  return (
    <section className="hero">
      <div className="hero-art" translate="no"><LivePad source={wiring} /></div>
      <div className="hero-copy">
        <h1><span translate="no">8BitDo Ultimate 2</span> do seu jeito</h1>
        <p className="lead">
          Botões, analógicos, gatilhos, vibração, luzes, giroscópio e macros. As alterações
          ficam na tela até você revisar e confirmar.
        </p>
        {!supported && (
          <p role="alert" id="no-webhid" className="warn">
            {ICONS.alert}
            <span>Seu navegador não tem WebHID. Use Chrome ou Edge no computador para falar com o controle.</span>
          </p>
        )}
        <div className="cta">
          <button type="button" className="primary big" disabled={busy || !supported} aria-describedby={supported ? undefined : 'no-webhid'}
            onClick={onConnect}>
            {ICONS.link}Conectar controle
          </button>
        </div>
        {supported && <p className="hint">Depois de autorizado uma vez, o app conecta sozinho quando você liga o controle.</p>}
      </div>
    </section>
  )
}
