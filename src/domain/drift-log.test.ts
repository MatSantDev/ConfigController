import { addDrift, comparable, parseDrift, serializeDrift, type DriftEntry } from './drift-log'

const entry = (t: number, dead: DriftEntry['dead'] = { left: 0, right: 0 }): DriftEntry => ({ t, left: 0.05, right: 0, dead })

it('guarda só as 200 mais novas', () => {
  let list: DriftEntry[] = []
  for (let t = 0; t < 205; t++) list = addDrift(list, entry(t))
  expect(list).toHaveLength(200)
  expect(list[0]!.t).toBe(5)
})

it('vai e volta do texto, e recusa o que não é um histórico', () => {
  const list = [entry(1), entry(2, null)]
  expect(parseDrift(serializeDrift(list))).toEqual(list)
  const bad = ['', '{}', '[]', 'null', serializeDrift([{ ...entry(1), left: 'x' as unknown as number }]), serializeDrift([{ ...entry(1), dead: 3 as unknown as null }])]
  for (const text of bad) expect(() => parseDrift(text)).toThrow()
})

it('só compara medição feita com a zona morta em zero', () => {
  expect(comparable(entry(1))).toBe(true)
  expect(comparable(entry(1, null))).toBe(false)
  expect(comparable(entry(1, { left: 0, right: 17 }))).toBe(false)
})
