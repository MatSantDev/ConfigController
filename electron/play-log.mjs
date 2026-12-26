// Diário de jogo: quando cada jogo cadastrado esteve aberto e quanta bateria caiu enquanto isso.
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

const MIN = 60_000
// gravar o perfil pode segurar a vigia por até 60 s; passou disto, o PC dormiu ou o app esteve fechado
const GAP = 2 * MIN
const KEEP = 365 * 24 * 60 * MIN
const SAVE_EVERY = MIN
// com menos tempo que isto a queda é chute: o controle informa em degraus
const MIN_COVER = 20 * MIN

// runs vem de battery-history.mjs; null = não dá para dizer
export function batteryDrop(runs, from, to) {
  const inside = runs.filter((r) => r.to >= from && r.from <= to)
  if (inside.length < 2) return null
  const covered = Math.min(to, inside.at(-1).to) - Math.max(from, inside[0].from)
  const rose = inside.some((r, i) => i > 0 && r.level > inside[i - 1].level)
  const drop = inside[0].level - inside.at(-1).level
  // sem queda nenhuma: estava no cabo
  return rose || covered < MIN_COVER || drop <= 0 ? null : drop
}

export function addSeen(log, t, names, runs) {
  const next = log.filter((s) => t - s.to <= KEEP)
  for (const game of names) {
    const i = next.findLastIndex((s) => s.game === game)
    const open = i >= 0 && t >= next[i].to && t - next[i].to <= GAP ? next[i] : null
    if (open) next[i] = { ...open, to: t, drop: batteryDrop(runs, open.from, t) }
    else next.push({ game, from: t, to: t, drop: null })
  }
  return next
}

const isSession = (s) => typeof s?.game === 'string' && Number.isFinite(s.from) && Number.isFinite(s.to) && (s.drop === null || Number.isFinite(s.drop))

function load(file) {
  if (!existsSync(file)) return []
  try {
    const list = JSON.parse(readFileSync(file, 'utf8'))
    if (Array.isArray(list) && list.every(isSession)) return list
  } catch {}
  // guarda uma cópia: a próxima gravação escreveria por cima
  try {
    copyFileSync(file, file.replace(/\.json$/, '-ilegivel.json'))
  } catch {}
  return []
}

export function createPlayLog({ file, runs, now = Date.now }) {
  let log = load(file)
  let open = ''
  let savedAt = -Infinity

  function flush() {
    try {
      // troca o arquivo de uma vez: desligar o PC no meio não deixa meio diário
      writeFileSync(`${file}.tmp`, JSON.stringify(log))
      renameSync(`${file}.tmp`, file)
      savedAt = now()
    } catch (error) {
      console.error(error)
    }
  }

  return {
    seen(names) {
      const key = [...names].sort().join('|')
      const changed = key !== open
      open = key
      if (names.length) log = addSeen(log, now(), names, runs())
      if (changed || (names.length && now() - savedAt >= SAVE_EVERY)) flush()
    },
    flush: () => { if (open) flush() },
    list: () => log,
  }
}
