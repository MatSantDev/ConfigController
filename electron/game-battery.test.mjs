// @vitest-environment node
import { createBatteryWarning } from './game-battery.mjs'

const MIN = 60_000
const session = (game, minutes) => ({ game, from: 0, to: minutes * MIN })

function setup({ level = 50, hoursLeft = 1, charging = false, sessions = [] } = {}) {
  const notify = vi.fn()
  const seen = createBatteryWarning({ estimate: () => ({ level, hoursLeft, charging }), sessions: () => sessions, notify })
  return { notify, seen }
}
const usual = [session('rl.exe', 120), session('RL.exe', 90), session('rl.exe', 100), session('outro.exe', 600), session('rl.exe', 1)]

it('avisa quando a carga não dá para uma sessão como as de sempre, uma vez por abertura', () => {
  const { notify, seen } = setup({ sessions: usual })
  seen(['rl.exe'])
  seen(['rl.exe'])
  expect(notify).toHaveBeenCalledTimes(1)
  expect(notify.mock.calls[0]).toEqual(['Bateria pode acabar no jogo', 'O controle está com 50%, cerca de 1 h. Você costuma jogar 1 h 40 min.'])
  seen([])
  seen(['rl.exe'])
  expect(notify).toHaveBeenCalledTimes(2)
})

it('com carga de sobra, carregando ou sem leitura, fica quieto', () => {
  for (const state of [{ hoursLeft: 5 }, { charging: true, hoursLeft: null, level: 10 }, { level: null, hoursLeft: null }]) {
    const { notify, seen } = setup({ sessions: usual, ...state })
    seen(['rl.exe'])
    expect(notify).not.toHaveBeenCalled()
  }
})

it('sem histórico ou sem ritmo medido, avisa só abaixo de 20%', () => {
  const quiet = setup({ level: 30, hoursLeft: null, sessions: usual })
  quiet.seen(['rl.exe'])
  expect(quiet.notify).not.toHaveBeenCalled()
  const low = setup({ level: 15, hoursLeft: 3 })
  low.seen(['novo.exe'])
  expect(low.notify).toHaveBeenCalledWith('Bateria pode acabar no jogo', 'O controle está com 15%.')
})
