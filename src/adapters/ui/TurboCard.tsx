// O turbo vive no controle: a página não liga nem desliga, só mostra quando percebe os apertos repetidos.
import { useEffect, useRef } from 'react'
import { BUTTON_IDS, type InputId } from '../../input/snapshot'
import { STEADY_MS, isTurbo, pressesIn } from '../../domain/turbo'
import { useGamepad } from './useGamepad'

// o nome que o mapeamento usa para o que o controle manda
const OUTPUT: Partial<Record<InputId, string>> = { View: 'Select', Menu: 'Start', LS: 'L3', RS: 'R3' }
// no modo Switch (0) o navegador conta por posição, e A/B e X/Y ficam trocados
const SWITCH: Partial<Record<InputId, string>> = { A: 'B', B: 'A', X: 'Y', Y: 'X' }
export const outputName = (id: InputId, gamepadMode: number) => (gamepadMode === 0 ? SWITCH[id] : undefined) ?? OUTPUT[id] ?? id

export interface Turbo {
  id: InputId
  output: string
  // botões que podem ter mandado essa saída
  candidates: string[]
  // o botão físico, quando dá para saber
  button: string | null
}

// Fica montado enquanto há controle conectado, para lembrar do turbo mesmo trocando de tela.
export function TurboWatcher({ found, onChange }: { found: ReadonlySet<InputId>; onChange: (next: ReadonlySet<InputId>) => void }) {
  const { snapshot } = useGamepad()
  const since = useRef(new Map<InputId, number>())
  const presses = useRef(new Map<InputId, number[]>())
  const latest = useRef(found)
  latest.current = found

  useEffect(() => {
    const now = performance.now()
    for (const id of BUTTON_IDS) {
      if (!snapshot.active.has(id)) since.current.delete(id)
      else if (!since.current.has(id)) {
        since.current.set(id, now)
        presses.current.set(id, [...pressesIn(presses.current.get(id) ?? [], now), now])
      }
    }
  }, [snapshot])

  useEffect(() => {
    const timer = setInterval(() => {
      const now = performance.now()
      const next = new Set(latest.current)
      for (const id of BUTTON_IDS) {
        const start = since.current.get(id)
        if (isTurbo(pressesIn(presses.current.get(id) ?? [], now))) next.add(id)
        else if (start !== undefined && now - start >= STEADY_MS) next.delete(id)
      }
      if (next.size !== latest.current.size || [...next].some((id) => !latest.current.has(id))) onChange(next)
    }, 200)
    return () => clearInterval(timer)
  }, [onChange])

  return null
}

interface CardProps {
  turbos: Turbo[]
  label: (button: string) => string
  onPick: (id: InputId, button: string | null) => void
}

export function TurboCard({ turbos, label, onPick }: CardProps) {
  const help = (
    <details>
      <summary>Como usar o turbo do controle</summary>
      <p><strong>Ligar:</strong> segure o botão e aperte Star (★). <strong>Automático:</strong> aperte Star duas vezes.</p>
      <p><strong>Desligar:</strong> segure o botão e aperte Star até o LED de mapeamento apagar.</p>
      <p className="hint">O turbo é ligado no próprio controle e não fica na configuração: o app só percebe quando o botão é apertado com ele aberto. Depois de desligar, segure o botão por 1 segundo para a marca sair.</p>
    </details>
  )
  if (!turbos.length) return <div className="card turbo">{help}</div>
  return (
    <fieldset className="card turbo">
      <legend>Turbo do controle</legend>
      {turbos.map(({ id, output, candidates, button }) => (
        <div key={id} role="status">
          {button ? (
            <p className="turbo-on">
              {`Turbo no botão ${label(button)}${button === output ? '' : ` (manda ${output})`}`}
              {candidates.length > 1 && <button type="button" className="link" onClick={() => onPick(id, null)}>Não foi esse</button>}
            </p>
          ) : candidates.length > 1 ? (
            <>
              <p className="turbo-on">{`Turbo percebido na saída ${output}. Mais de um botão manda ${output} e o controle não diz qual foi. Qual você ligou?`}</p>
              <div className="row">
                {candidates.map((b) => <button key={b} type="button" onClick={() => onPick(id, b)}>{`Foi o ${label(b)}`}</button>)}
              </div>
            </>
          ) : (
            <p className="turbo-on">{`Turbo percebido na saída ${output}, que nenhum botão gravado neste perfil manda.`}</p>
          )}
        </div>
      ))}
      {help}
    </fieldset>
  )
}
