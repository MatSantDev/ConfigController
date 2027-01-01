import { PRESETS, axis, conflict, isVirtual } from './virtual'

it('zera o desvio pequeno e cresce de 0 até 1, sem salto', () => {
  expect(axis(0.15, 15)).toBe(0)
  expect(axis(-0.1, 15)).toBe(0)
  expect(axis(0.151, 15)).toBeLessThan(0.01)
  expect(axis(-1, 50)).toBe(-1)
  expect(axis(0.3, 0)).toBe(0.3)
})

it('só aceita ajustes completos, de 0 a 50', () => {
  const ok = { dpad: true, lx: 0, ly: 15, rx: 50, ry: 0 }
  expect(isVirtual(ok)).toBe(true)
  for (const bad of [null, {}, { ...ok, ly: 51 }, { ...ok, lx: -1 }, { ...ok, rx: 1.5 }, { ...ok, dpad: 1 }]) expect(isVirtual(bad)).toBe(false)
})

const base = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 }
const step = { ms: 50, buttons: ['A'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }
const macro = (name: string, trigger: string[]) => ({ name, trigger, mode: 'once' as const, intervalMs: 0, steps: [step] })

it('aceita ajustes sem turbo e macros, e os recusa quando estão errados', () => {
  expect(isVirtual(base)).toBe(true)
  expect(isVirtual({ ...base, turbo: [{ button: 'A', hz: 20 }], macros: [macro('Pulo', ['LB', 'Up'])] })).toBe(true)
  for (const bad of [
    { turbo: [{ button: 'A', hz: 0 }] }, { turbo: [{ button: 'A', hz: 21 }] }, { turbo: [{ button: 'P1', hz: 5 }] }, { turbo: 'A' },
    { macros: [macro('x', ['A', 'B', 'X'])] }, { macros: [macro('x', [])] }, { macros: [macro('x', ['P2'])] }, { macros: [{ ...macro('x', ['A']), steps: [] }] },
    { macros: [macro('', ['A'])] }, { macros: [{ ...macro('x', ['A']), mode: 'sempre' }] },
  ]) expect(isVirtual({ ...base, ...bad })).toBe(false)
})

it('aponta gatilhos que brigam entre si', () => {
  expect(conflict({})).toBeNull()
  expect(conflict({ macros: [macro('a', ['LB', 'A']), macro('b', ['LB', 'B'])], turbo: [{ button: 'X', hz: 5 }] })).toBeNull()
  expect(conflict({ macros: [macro('a', ['LB', 'A']), macro('b', ['A', 'LB'])] })).toMatch(/mesmo gatilho/)
  expect(conflict({ macros: [macro('a', ['LB']), macro('b', ['LB', 'A'])] })).toMatch(/contido/)
  expect(conflict({ macros: [macro('a', ['LB', 'A'])], turbo: [{ button: 'A', hz: 5 }] })).toMatch(/turbo/)
  expect(conflict({ turbo: [{ button: 'A', hz: 5 }, { button: 'A', hz: 9 }] })).toMatch(/turbo/)
})

it('aceita os dois modelos e recusa mapa estragado', () => {
  for (const keys of [PRESETS.desktop, PRESETS.game]) expect(isVirtual({ ...base, mode: 'keys', keys })).toBe(true)
  expect(isVirtual({ ...base, mode: 'mouse' })).toBe(false)
  for (const bad of [{ buttons: { A: 'Nada' } }, { buttons: { Z9: 'A' } }, { left: 'x' }, { speed: 0 }, { speed: 11 }])
    expect(isVirtual({ ...base, mode: 'keys', keys: { ...PRESETS.game, ...bad } })).toBe(false)
})

it('modelo Jogo', () => {
  expect(PRESETS.game).toMatchObject({ left: 'wasd', right: 'mouse', buttons: { A: 'Space', RT: 'MouseLeft', Up: '1', Right: '2' } })
})
