// Ao abrir um jogo, avisa se a bateria não deve dar para uma sessão como as de sempre (diário).
const MIN = 60_000
// aberturas rápidas não contam como sessão
const SHORTEST = 10 * MIN
const LAST = 10
// sem histórico ou sem ritmo medido, só avisa quando já está baixa
const LOW = 20

function usual(sessions, game) {
  const times = sessions.filter((s) => s.game.toLowerCase() === game.toLowerCase() && s.to - s.from >= SHORTEST)
    .slice(-LAST).map((s) => s.to - s.from).sort((a, b) => a - b)
  return times.length ? times[Math.floor(times.length / 2)] : null
}

const clock = (ms) => {
  const total = Math.round(ms / MIN)
  const h = Math.floor(total / 60)
  const m = total % 60
  return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ')
}

export function createBatteryWarning({ estimate, sessions, notify }) {
  let open = new Set()
  return (games) => {
    const opened = games.filter((game) => !open.has(game))
    open = new Set(games)
    if (!opened.length) return
    const { level, hoursLeft, charging } = estimate()
    if (level === null || charging) return
    const need = usual(sessions(), opened[0])
    const left = hoursLeft === null || hoursLeft === undefined ? null : hoursLeft * 60 * MIN
    if (left !== null && need !== null) {
      if (left < need) notify('Bateria pode acabar no jogo', `O controle está com ${level}%, cerca de ${clock(left)}. Você costuma jogar ${clock(need)}.`)
    } else if (level <= LOW) notify('Bateria pode acabar no jogo', `O controle está com ${level}%.`)
  }
}
