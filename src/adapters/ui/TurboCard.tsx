// O turbo vive no controle: a página não liga nem desliga, só mostra quando percebe os apertos repetidos.
import { useEffect, useRef, useState } from 'react'
import { BUTTON_IDS, type InputId } from '../../input/snapshot'
import { isTurbo, pressesIn } from '../../domain/turbo'
import { NAMES } from './labels'
import { useGamepad } from './useGamepad'

export function TurboCard() {
  const { snapshot } = useGamepad()
  const held = useRef<ReadonlySet<InputId>>(new Set())
  const presses = useRef(new Map<InputId, number[]>())
  const [found, setFound] = useState('')

  useEffect(() => {
    const now = performance.now()
    for (const id of BUTTON_IDS) {
      if (snapshot.active.has(id) && !held.current.has(id)) presses.current.set(id, [...pressesIn(presses.current.get(id) ?? [], now), now])
    }
    held.current = snapshot.active
  }, [snapshot])

  // reavalia sozinho, senão o aviso ficaria na tela depois de soltar
  useEffect(() => {
    const timer = setInterval(() => {
      const now = performance.now()
      setFound(BUTTON_IDS.filter((id) => isTurbo(pressesIn(presses.current.get(id) ?? [], now))).map((id) => NAMES[id]).join(', '))
    }, 200)
    return () => clearInterval(timer)
  }, [])

  return (
    <fieldset className="card turbo">
      <legend>Turbo</legend>
      <p role="status" className={found ? 'turbo-on' : undefined}>{found ? `Turbo ligado em: ${found}` : 'Segure um botão: se ele estiver em turbo, aparece aqui.'}</p>
      <p><strong>Ligar:</strong> segure o botão e aperte Star (★). <strong>Automático:</strong> aperte Star duas vezes.</p>
      <p><strong>Desligar:</strong> segure o botão e aperte Star até o LED de mapeamento apagar.</p>
      <p className="hint">O turbo é ligado no próprio controle e não fica salvo: o app não consegue ligar nem desligar por aqui.</p>
    </fieldset>
  )
}
