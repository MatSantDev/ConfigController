import { useEffect, useRef, useState } from 'react'
import { newlyActive, readSnapshot } from '../input/snapshot'
import { ControllerSvg } from './ControllerSvg'
import { describeInput } from './labels'
import { useGamepad } from './useGamepad'

export function TestPage() {
  const { snapshot, name } = useGamepad()
  const previous = useRef(readSnapshot(null))
  const nextKey = useRef(0)
  const [log, setLog] = useState<{ key: number; text: string }[]>([])

  useEffect(() => {
    const entries = newlyActive(previous.current, snapshot).map((id) => ({
      key: nextKey.current++,
      text: describeInput(id, snapshot),
    }))
    previous.current = snapshot
    if (entries.length) setLog((old) => [...entries.reverse(), ...old].slice(0, 10))
  }, [snapshot])

  return (
    <main>
      {name === null ? (
        <p className="aviso">Aperte um botão no controle para começar.</p>
      ) : (
        <p className="status">Controle: {name}</p>
      )}
      {!snapshot.standard && (
        <p className="aviso">O navegador não reconheceu o formato deste controle: os nomes dos botões podem estar errados. Use o modo 2.4G ou o cabo.</p>
      )}
      <div className="colunas">
        <section>
          <ControllerSvg snapshot={snapshot} />
          <div className="medidas">
            {(['LT', 'RT'] as const).map((id) => {
              const value = id === 'LT' ? snapshot.lt : snapshot.rt
              return (
                <label key={id}>
                  {id} <meter min={0} max={1} value={value} /> {Math.round(value * 100)}%
                </label>
              )
            })}
            {([['Esquerdo', snapshot.left], ['Direito', snapshot.right]] as const).map(([side, p]) => (
              <span key={side}>Analógico {side.toLowerCase()}: X {p.x.toFixed(2)} · Y {p.y.toFixed(2)}</span>
            ))}
          </div>
          <p className="nota">Star, L4, R4, PL e PR não são informados ao navegador.</p>
        </section>
        <aside>
          <h2>Últimos acionados</h2>
          {log.length === 0 ? <p className="nota">Nada ainda.</p> : <ol>{log.map((e) => <li key={e.key}>{e.text}</li>)}</ol>}
        </aside>
      </div>
    </main>
  )
}
