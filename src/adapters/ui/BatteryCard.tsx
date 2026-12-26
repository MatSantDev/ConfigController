// Bateria: nível, quanto falta e o registro que a bandeja guarda. Só existe no programa de Windows.
import { useEffect, useState } from 'react'
import type { BatteryReport } from '../../domain/battery-report'

const REFRESH_MS = 30_000
const HOUR = 3600_000
// com a janela fechada a leitura é a cada 5 minutos: passou disto, o controle estava desligado
const GAP = 12 * 60_000
const RANGES = [['24 h', 24 * HOUR], ['7 dias', 7 * 24 * HOUR]] as const
const W = 600
const H = 140

type Run = BatteryReport['runs'][number]

const hours = (h: number) => (h < 1 ? 'menos de 1 h' : `cerca de ${Math.round(h)} h`)
const when = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function headline({ level, charging, hoursLeft }: BatteryReport['now']) {
  if (level === null) return 'Sem leitura agora: ligue o controle'
  if (level === 100) return 'Carga completa'
  if (charging) return 'Carregando'
  if (hoursLeft === null) return 'Calculando: a estimativa aparece depois de um tempo de uso sem o cabo'
  const text = hours(hoursLeft)
  return `${text[0]!.toUpperCase()}${text.slice(1)} restantes`
}

// uma linha por trecho ligado
function lines(runs: readonly Run[]) {
  const out: Run[][] = []
  for (const run of runs) {
    const prev = out.at(-1)?.at(-1)
    if (prev && run.from - prev.to <= GAP) out.at(-1)!.push(run)
    else out.push([run])
  }
  return out
}

function Chart({ runs, span, now }: { runs: readonly Run[]; span: number; now: number }) {
  const start = now - span
  const [at, setAt] = useState<Run | null>(null)
  const shown = runs.filter((r) => r.to >= start)
  const x = (t: number) => ((Math.max(t, start) - start) / span) * W
  const y = (level: number) => H - (level / 100) * H
  const point = (t: number, level: number) => `${x(t).toFixed(1)},${y(level).toFixed(1)}`

  function hover(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const t = start + ((e.clientX - box.left) / box.width) * span
    const away = (r: Run) => Math.max(r.from - t, t - r.to, 0)
    setAt(shown.reduce<Run | null>((best, r) => (!best || away(r) < away(best) ? r : best), null))
  }

  return (
    <figure className="battery-chart">
      <div className="battery-plot">
        <span className="battery-axis" aria-hidden="true"><i>100%</i><i>50%</i><i>0%</i></span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Carga da bateria ao longo do tempo" onPointerMove={hover} onPointerLeave={() => setAt(null)}>
          {[0, 50, 100].map((level) => <line key={level} className="grid" x1={0} x2={W} y1={y(level)} y2={y(level)} />)}
          {lines(shown).map((line) => (
            // o trecho de uma leitura só ainda precisa de dois pontos para aparecer
            <polyline key={line[0]!.from} points={[...line.flatMap((r) => [point(r.from, r.level), point(r.to, r.level)]), point(line.at(-1)!.to + span / W, line.at(-1)!.level)].join(' ')} />
          ))}
          {at && <line className="cross" x1={x(at.from)} x2={x(at.from)} y1={0} y2={H} />}
        </svg>
      </div>
      <figcaption className="hint">{at ? `${when(at.from)}: ${at.level}%` : `De ${when(start)} até agora. Os vazios são o controle desligado.`}</figcaption>
    </figure>
  )
}

export function BatteryCard() {
  const [report, setReport] = useState<BatteryReport | null>(null)
  const [span, setSpan] = useState<number>(RANGES[0][1])
  const read = window.desktop?.battery

  useEffect(() => {
    if (!read) return
    let stop = false
    const look = () => void read().then((next) => { if (!stop) setReport(next) }, () => {})
    look()
    const timer = setInterval(look, REFRESH_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [read])

  if (!report) return null
  return (
    <section className="card battery" aria-labelledby="battery-title">
      <div className="check-head">
        <h3 id="battery-title">Bateria</h3>
        {report.runs.length > 0 && RANGES.map(([label, value]) => (
          <button key={label} type="button" aria-pressed={span === value} onClick={() => setSpan(value)}>{label}</button>
        ))}
      </div>
      {report.runs.length === 0 ? <p className="hint">Ainda não há leituras. Deixe o app aberto na bandeja com o controle ligado.</p> : (
        <>
          <p className="battery-now">{report.now.level !== null && <b>{`${report.now.level}%`}</b>} <span>{headline(report.now)}</span></p>
          <Chart runs={report.runs} span={span} now={Date.now()} />
          {report.uses.length > 0 && (
            <table className="battery-uses">
              <caption>Usos recentes: se a carga inteira passa a durar menos, a bateria está envelhecendo</caption>
              <thead><tr><th>Quando</th><th>Carga</th><th>Uma carga duraria</th></tr></thead>
              <tbody>
                {[...report.uses].reverse().map((u) => (
                  <tr key={u.from}><td>{when(u.from)}</td><td>{`${u.start}% → ${u.end}%`}</td><td>{hours(u.hoursPerCharge)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  )
}
