// Direcional como analógico esquerdo: quem faz é o programa do Windows; aqui só o botão e a situação.
import { useEffect, useState } from 'react'
import { Switch } from './editor/shared'

const DRIVERS = {
  vigem: ['ViGEmBus', 'https://github.com/nefarius/ViGEmBus/releases/latest'],
  hidhide: ['HidHide', 'https://github.com/nefarius/HidHide/releases/latest'],
} as const

export function DpadStick() {
  const [state, setState] = useState<DpadStickState | null>(null)
  const desktop = window.desktop?.dpadStick ? window.desktop : null

  useEffect(() => {
    if (!desktop) return
    let stop = false
    // a bandeja também liga e desliga, e o controle pode sumir a qualquer hora
    const look = () => void desktop.dpadStick!().then((next) => { if (!stop) setState(next) }, () => {})
    look()
    const timer = setInterval(look, 1000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [desktop])

  if (!desktop || !state) return null
  return (
    <div className="cards">
      <section className="card">
        <h3>Direcional como analógico</h3>
        <Switch label="Direcional como analógico esquerdo" checked={state.on}
          onChange={(on) => void desktop.setDpadStick!(on).then(setState, () => {})} />
        <p className="hint">Segure o direcional para mover o analógico. Funciona com o app aberto (pode ficar na bandeja).</p>
        {state.status === 'waiting' && <p className="hint">Esperando o controle no modo XInput.</p>}
        {state.status === 'active' && <p className="hint">Ligado: o jogo recebe um controle virtual e o real fica escondido.</p>}
        {state.status === 'error' && <p className="warn">{state.message}</p>}
        {state.status === 'missing' && (
          <p className="warn">
            Falta instalar:{' '}
            {state.missing.map((id, i) => (
              <span key={id}>{i > 0 && ' e '}<a href={DRIVERS[id][1]} target="_blank" rel="noreferrer">{DRIVERS[id][0]}</a></span>
            ))}
            . Depois de instalar, reinicie o PC e ligue de novo.
          </p>
        )}
      </section>
    </div>
  )
}
