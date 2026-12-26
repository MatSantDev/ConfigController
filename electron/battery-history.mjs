// Registro das leituras de bateria e o que dá para tirar delas. O controle só informa a porcentagem:
// subindo é carga, descendo é uso, e um buraco nas leituras é controle desligado ou app fechado.

// com a janela fechada a leitura é a cada 5 minutos
const GAP = 12 * 60_000
const KEEP = 30 * 24 * 3600_000
const HOUR = 3600_000
// menos que isto o ritmo medido é chute
const MIN_TIME = 20 * 60_000
const MIN_DROP = 2

// cada item é um trecho no mesmo nível: { from, to, level }
export function addReading(runs, t, level) {
  if (level === null || level === undefined) return runs
  const last = runs.at(-1)
  const next = last && last.level === level && t - last.to <= GAP
    ? [...runs.slice(0, -1), { ...last, to: t }]
    : [...runs, { from: t, to: t, level }]
  return next.filter((r) => t - r.to <= KEEP)
}

// trechos seguidos sem buraco e sem recarga
function sessions(runs) {
  const out = []
  for (const run of runs) {
    const current = out.at(-1)
    const prev = current?.at(-1)
    if (prev && run.from - prev.to <= GAP && run.level < prev.level) current.push(run)
    else out.push([run])
  }
  return out
}

// % por hora, medida entre a primeira e a última mudança de nível: o primeiro trecho já vinha pela metade
function rate(session) {
  if (session.length < 3) return null
  const first = session[1]
  const last = session.at(-1)
  const time = last.from - first.from
  const drop = first.level - last.level
  return time >= MIN_TIME && drop >= MIN_DROP ? drop / (time / HOUR) : null
}

export function uses(runs) {
  return sessions(runs).flatMap((s) => {
    const perHour = rate(s)
    return perHour ? [{ from: s[0].from, to: s.at(-1).to, start: s[0].level, end: s.at(-1).level, hoursPerCharge: 100 / perHour }] : []
  })
}

export function estimate(runs, now) {
  const last = runs.at(-1)
  if (!last || now - last.to > GAP) return { level: null, charging: false, hoursLeft: null }
  const prev = runs.at(-2)
  const charging = !!prev && last.from - prev.to <= GAP && last.level > prev.level && last.level < 100
  const perHour = sessions(runs).map(rate).filter(Boolean).at(-1)
  return { level: last.level, charging, hoursLeft: !charging && perHour ? last.level / perHour : null }
}

// runs é o registro antes desta leitura
export function fullWarning(runs, t, level, warned) {
  if (level === null) return { warn: false, warned }
  if (level < 95) return { warn: false, warned: false }
  const last = runs.at(-1)
  const rose = level === 100 && !!last && t - last.to <= GAP && last.level < 100
  return { warn: rose && !warned, warned: warned || rose }
}
