import { useState } from 'react'

const MS = 800
// no padrão XInput o motor esquerdo é o forte (grave) e o direito o fraco (agudo)
const TESTS: [string, number, number][] = [['Testar motor esquerdo', 1, 0], ['Testar motor direito', 0, 1], ['Testar os dois', 1, 1]]

export function RumbleTest() {
  const [problem, setProblem] = useState('')

  async function play(strongMagnitude: number, weakMagnitude: number) {
    setProblem('')
    const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p)
    const pad = pads.find((p) => /2dc8|8bitdo/i.test(p.id)) ?? pads[0]
    if (!pad?.vibrationActuator) return setProblem('Não achei o controle para vibrar. Aperte um botão nele e tente de novo.')
    try {
      await pad.vibrationActuator.playEffect('dual-rumble', { duration: MS, strongMagnitude, weakMagnitude })
    } catch (e) {
      setProblem(`O controle não aceitou o teste: ${(e as Error).message}`)
    }
  }

  return (
    <div className="card wide">
      <h3>Testar a vibração</h3>
      <div className="row">
        {TESTS.map(([text, strong, weak]) => <button key={text} type="button" onClick={() => void play(strong, weak)}>{text}</button>)}
      </div>
      {problem && <p className="warn" role="alert">{problem}</p>}
      <p className="hint">O teste manda vibração máxima; a força que você sente deve seguir o que está gravado no controle. Grave antes de comparar.</p>
    </div>
  )
}
