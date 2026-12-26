import { playTime, summarize } from './play-log'

const HOUR = 3600_000
const DAY = 24 * HOUR
const now = 100 * DAY

it('soma por jogo, do mais recente ao mais antigo', () => {
  const list = summarize([
    { game: 'a.exe', from: now - 30 * DAY, to: now - 30 * DAY + 2 * HOUR, drop: 20, over: HOUR },
    { game: 'b.exe', from: now - 20 * DAY, to: now - 20 * DAY + HOUR, drop: null, over: 0 },
    { game: 'a.exe', from: now - DAY, to: now - DAY + HOUR, drop: null, over: 0 },
  ], now)
  expect(list).toEqual([
    { game: 'a.exe', total: 3 * HOUR, week: HOUR, last: now - DAY + HOUR, dropPerHour: 20 },
    { game: 'b.exe', total: HOUR, week: 0, last: now - 20 * DAY + HOUR, dropPerHour: null },
  ])
})

it('sessão que atravessa o corte de 7 dias conta só a parte de dentro', () => {
  expect(summarize([{ game: 'a.exe', from: now - 7 * DAY - HOUR, to: now - 7 * DAY + HOUR, drop: null, over: 0 }], now)[0]!.week).toBe(HOUR)
})

it('o mesmo .exe com outra caixa é o mesmo jogo', () => {
  expect(summarize([{ game: 'A.exe', from: 0, to: 1, drop: null, over: 0 }, { game: 'a.EXE', from: 2, to: 3, drop: null, over: 0 }], now)).toHaveLength(1)
})

it('escreve o tempo como gente', () => {
  expect([0, 59_000, 25 * 60_000, HOUR, 2 * HOUR + 5 * 60_000].map(playTime)).toEqual(['menos de 1 min', 'menos de 1 min', '25 min', '1 h', '2 h 5 min'])
})
