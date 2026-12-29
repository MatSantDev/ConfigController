// Diário: quanto tempo cada jogo cadastrado ficou aberto e quanta bateria gastou.
import { useEffect, useState } from 'react'
import type { GameRule } from '../../domain/games'
import { playTime, summarize, type PlaySession } from '../../domain/play-log'

const REFRESH_MS = 30_000
const when = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export function GameDiary({ games }: { games: readonly GameRule[] }) {
  const [sessions, setSessions] = useState<PlaySession[] | null>(null)
  useEffect(() => {
    let stop = false
    const look = () => void window.desktop!.diary().then((list) => { if (!stop) setSessions(list) }, () => {})
    look()
    const timer = setInterval(look, REFRESH_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [])

  if (!sessions || (!sessions.length && !games.length)) return null
  // jogo tirado da lista continua aqui, pelo nome do arquivo
  const title = (exe: string) => games.find((g) => g.name.toLowerCase() === exe.toLowerCase())?.title ?? exe.replace(/\.exe$/i, '')
  const list = summarize(sessions, Date.now())
  return (
    <section className="card game-diary" aria-labelledby="diary-title">
      <h3 id="diary-title">Diário de jogo</h3>
      {list.length === 0 ? <p className="hint">Ainda vazio. O tempo começa a contar quando um jogo da lista abrir com o app na bandeja.</p> : (
        <>
          <div className="diary-scroll">
            <table className="battery-uses">
              <thead><tr><th>Jogo</th><th>7 dias</th><th>Total</th><th>Última vez</th><th>Bateria</th></tr></thead>
              <tbody>
                {list.map((g) => (
                  <tr key={g.game}>
                    <td translate="no">{title(g.game)}</td>
                    <td>{g.week ? playTime(g.week) : '—'}</td>
                    <td>{playTime(g.total)}</td>
                    <td>{when(g.last)}</td>
                    <td>{g.dropPerHour === null ? '—' : `${g.dropPerHour.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% por hora`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">Conta o tempo com o jogo aberto e o app na bandeja. A bateria fica em "—" no cabo ou sem leituras suficientes, o que pode acontecer pelo receptor 2.4G.</p>
        </>
      )}
    </section>
  )
}
