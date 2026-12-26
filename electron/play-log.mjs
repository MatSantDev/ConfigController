// Diário de jogo: quando cada jogo cadastrado esteve aberto e quanta bateria caiu enquanto isso.
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

const MIN = 60_000
// gravar o perfil pode segurar a vigia por até 60 s; passou disto, o PC dormiu ou o app esteve fechado
const GAP = 2 * MIN
// por quantidade, e não por data: o relógio do PC pode pular
const KEEP = 3000
const SAVE_EVERY = MIN
// com menos tempo que isto a queda é chute: o controle informa em degraus
const MIN_COVER = 20 * MIN
// com a janela fechada a leitura é a cada 5 min; mais que isto é controle desligado
const HOLE = 12 * MIN

// runs vem de battery-history.mjs; null = não dá para dizer.
// over é o tempo com leituras: a queda só vale para ele, não para o jogo inteiro
export function batteryDrop(runs, from, to) {
  const inside = runs.filter((r) => r.to >= from && r.from <= to)
  if (inside.length < 2) return null
  const covered = Math.min(to, inside.at(-1).to) - Math.max(from, inside[0].from)
  const broken = inside.some((r, i) => i > 0 && (r.level > inside[i - 1].level || r.from - inside[i - 1].to > HOLE))
  const drop = inside[0].level - inside.at(-1).level
  // sem queda nenhuma: estava no cabo
  return broken || covered < MIN_COVER || drop <= 0 ? null : { drop, over: covered }
}

export function addSeen(log, t, names, runs) {
  const next = [...log]
  // o mesmo .exe pode estar cadastrado com outra caixa
  const games = new Map(names.map((name) => [name.toLowerCase(), name]))
  for (const [key, game] of games) {
    const i = next.findLastIndex((s) => s.game.toLowerCase() === key)
    const open = i >= 0 && t >= next[i].to && t - next[i].to <= GAP ? next[i] : null
    if (open) next[i] = { ...open, to: t, ...(batteryDrop(runs, open.from, t) ?? { drop: null, over: 0 }) }
    else next.push({ game, from: t, to: t, drop: null, over: 0 })
  }
  return next.slice(-KEEP)
}

const isSession = (s) => typeof s?.game === 'string' && Number.isFinite(s.from) && Number.isFinite(s.to) && (s.drop === null || Number.isFinite(s.drop)) && Number.isFinite(s.over)

function load(file) {
  if (!existsSync(file)) return { log: [], safe: true }
  try {
    const list = JSON.parse(readFileSync(file, 'utf8'))
    if (Array.isArray(list) && list.every(isSession)) return { log: list, safe: true }
  } catch {}
  // guarda uma cópia: a próxima gravação escreveria por cima
  try {
    copyFileSync(file, file.replace(/\.json$/, '-ilegivel.json'))
    return { log: [], safe: true }
  } catch (error) {
    console.error(error)
    // sem cópia, o arquivo fica como está até o app abrir de novo
    return { log: [], safe: false }
  }
}

export function createPlayLog({ file, runs, now = Date.now }) {
  let { log, safe } = load(file)
  let open = ''
  let savedAt = -Infinity

  function flush() {
    if (!safe) return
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
