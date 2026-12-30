import { axis, isVirtual } from './virtual'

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
