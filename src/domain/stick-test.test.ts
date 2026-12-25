import { SECTORS, addSample, circleResult, emptyCircle, suggestDeadZone } from './stick-test'

const turn = (radius: number) => Array.from({ length: 360 }, (_, d) => (d * Math.PI) / 180)
  .reduce((bins, a) => addSample(bins, radius * Math.cos(a), radius * Math.sin(a)), emptyCircle())

describe('teste de analógico', () => {
  it('uma volta completa cobre todos os setores e guarda o maior alcance de cada um', () => {
    const r = circleResult(turn(0.9))
    expect(r.coverage).toBe(100)
    expect(r.min).toBe(90)
    expect(r.avg).toBe(90)
  })

  it('sem volta completa não há nota de alcance', () => {
    const half = addSample(emptyCircle(), 1, 0)
    expect(circleResult(half)).toEqual({ coverage: Math.round(100 / SECTORS), min: null, avg: null })
  })

  it('perto do centro não conta como volta', () => {
    expect(addSample(emptyCircle(), 0.2, 0)).toEqual(emptyCircle())
  })

  it('zona morta sugerida cobre o maior desvio parado, com folga, na escala do controle (0 a 128)', () => {
    expect(suggestDeadZone(0)).toBe(0)
    expect(suggestDeadZone(0.05)).toBe(9)
    expect(suggestDeadZone(2)).toBe(128)
  })
})
