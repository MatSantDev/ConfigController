// @vitest-environment node
import { addReading, estimate, fullWarning, uses } from './battery-history.mjs'

const MIN = 60_000
const HOUR = 60 * MIN
// leituras a cada 5 minutos, como com a janela fechada
const feed = (runs, from, levels) => levels.reduce((all, level, i) => addReading(all, from + i * 5 * MIN, level), runs)
// cai 1% a cada 10 minutos, ou seja, 6% por hora
const draining = (runs, from, start, n) => feed(runs, from, Array.from({ length: n }, (_, i) => start - Math.floor(i / 2)))

it('junta leituras iguais e separa quando o controle ficou desligado', () => {
  let runs = feed([], 0, [80, 80, 79])
  expect(runs).toEqual([{ from: 0, to: 5 * MIN, level: 80 }, { from: 10 * MIN, to: 10 * MIN, level: 79 }])
  runs = addReading(runs, 2 * HOUR, 79)
  expect(runs).toHaveLength(3)
  expect(addReading(runs, 3 * HOUR, null)).toBe(runs)
})

it('esquece o que tem mais de 30 dias', () => {
  const runs = addReading([{ from: 0, to: 0, level: 50 }], 31 * 24 * HOUR, 40)
  expect(runs.map((r) => r.level)).toEqual([40])
})

it('calcula quanto falta pelo ritmo em que a carga cai', () => {
  const runs = draining([], 0, 80, 20)
  const now = runs.at(-1).to
  const e = estimate(runs, now)
  expect(e.level).toBe(71)
  expect(e.charging).toBe(false)
  expect(e.hoursLeft).toBeCloseTo(71 / 6, 5)
})

it('com pouco uso ainda não estima, e depois de desligado vale o ritmo do uso anterior', () => {
  expect(estimate(feed([], 0, [80, 80, 79]), 10 * MIN).hoursLeft).toBe(null)
  const runs = feed(draining([], 0, 80, 20), 10 * HOUR, [60, 60])
  expect(estimate(runs, 10 * HOUR + 5 * MIN).hoursLeft).toBeCloseTo(10, 5)
})

it('subindo é carga, e leitura velha não vale como nível de agora', () => {
  const runs = feed([], 0, [40, 41, 42])
  expect(estimate(runs, 10 * MIN)).toEqual({ level: 42, charging: true, hoursLeft: null })
  expect(estimate(runs, HOUR)).toEqual({ level: null, charging: false, hoursLeft: null })
})

it('lista os usos com quanto duraria uma carga inteira naquele ritmo', () => {
  const runs = draining([], 0, 80, 20)
  expect(uses(runs)).toEqual([{ from: 0, to: runs.at(-1).to, start: 80, end: 71, hoursPerCharge: expect.closeTo(100 / 6, 5) }])
})

it('avisa uma vez quando chega a 100 carregando', () => {
  let state = fullWarning([{ from: 0, to: 0, level: 98 }], MIN, 100, false)
  expect(state).toEqual({ warn: true, warned: true })
  expect(fullWarning([{ from: 0, to: 0, level: 99 }], MIN, 100, true)).toEqual({ warn: false, warned: true })
  // já estava cheio quando o app viu pela primeira vez: não há o que avisar
  expect(fullWarning([], MIN, 100, false).warn).toBe(false)
  // usou um pouco: arma de novo
  expect(fullWarning([], MIN, 90, true).warned).toBe(false)
})
