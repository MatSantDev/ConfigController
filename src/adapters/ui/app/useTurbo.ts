// marcas de turbo percebidas na tela; o controle não informa qual botão está com turbo
import { useCallback, useState } from 'react'
import type { InputId } from '../../../input/snapshot'

export function useTurbo() {
  const [turbo, setTurbo] = useState<ReadonlySet<InputId>>(new Set())
  const [turboPicks, setTurboPicks] = useState<ReadonlyMap<InputId, string>>(new Map())

  // marca apagada leva junto a escolha de qual botão era
  const changeTurbo = useCallback((next: ReadonlySet<InputId>) => {
    setTurbo(next)
    setTurboPicks((picks) => new Map([...picks].filter(([id]) => next.has(id))))
  }, [])

  function pickTurbo(id: InputId, button: string | null) {
    setTurboPicks((picks) => {
      const next = new Map(picks)
      if (button) next.set(id, button)
      else next.delete(id)
      return next
    })
  }

  return { turbo, turboPicks, changeTurbo, pickTurbo }
}
