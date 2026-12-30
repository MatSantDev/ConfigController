// Situação do controle virtual, que só o programa do Windows tem. null no navegador.
import { useEffect, useState } from 'react'

export function useVirtual() {
  const [state, setState] = useState<DpadStickState | null>(null)
  const desktop = window.desktop?.dpadStick ? window.desktop : null

  useEffect(() => {
    if (!desktop) return
    let stop = false
    // a bandeja e o perfil de um jogo também mudam isto, e o controle pode sumir a qualquer hora
    const look = () => void desktop.dpadStick!().then((next) => { if (!stop) setState(next) }, () => {})
    look()
    const timer = setInterval(look, 1000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [desktop])

  return { desktop, state, setState }
}
