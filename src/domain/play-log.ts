// Resumo do diário de jogo (electron/play-log.mjs) para a tela.
export interface PlaySession {
  // nome do .exe
  game: string
  from: number
  to: number
  // % de bateria gasta; null = sem leitura suficiente, ou no cabo
  drop: number | null
  // ms com leitura de bateria: a queda é só deste tempo
  over: number
}

export interface GameSummary {
  game: string
  total: number
  // últimos 7 dias
  week: number
  last: number
  dropPerHour: number | null
}

const HOUR = 3600_000
const WEEK = 7 * 24 * HOUR

export function summarize(sessions: readonly PlaySession[], now: number): GameSummary[] {
  const games = new Map<string, PlaySession[]>()
  for (const s of sessions) {
    const key = s.game.toLowerCase()
    games.set(key, [...(games.get(key) ?? []), s])
  }
  const time = (list: readonly PlaySession[], from = -Infinity) => list.reduce((sum, s) => sum + Math.max(0, s.to - Math.max(s.from, from)), 0)
  return [...games.values()].map((list) => {
    const measured = list.filter((s) => s.drop !== null)
    const hours = measured.reduce((sum, s) => sum + s.over, 0) / HOUR
    return {
      game: list[0]!.game,
      total: time(list),
      week: time(list, now - WEEK),
      last: Math.max(...list.map((s) => s.to)),
      dropPerHour: hours > 0 ? measured.reduce((sum, s) => sum + s.drop!, 0) / hours : null,
    }
  }).sort((a, b) => b.last - a.last)
}

export function playTime(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'menos de 1 min'
  const h = Math.floor(minutes / 60)
  return [h && `${h} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ')
}
