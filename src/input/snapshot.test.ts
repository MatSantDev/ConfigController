import { describe, expect, it } from 'vitest'
import { newlyActive, readSnapshot, type PadLike } from './snapshot'

function pad(o: { press?: number[]; values?: Record<number, number>; axes?: number[]; mapping?: string } = {}): PadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => {
    const pressed = o.press?.includes(i) ?? false
    return { pressed, value: o.values?.[i] ?? (pressed ? 1 : 0) }
  })
  return { buttons, axes: o.axes ?? [0, 0, 0, 0], mapping: o.mapping ?? 'standard' }
}

describe('readSnapshot', () => {
  it('traduz os índices padrão em nomes', () => {
    expect(readSnapshot(pad({ press: [0, 10] })).active).toEqual(new Set(['A', 'LS']))
  })
  it('ignora a folga do analógico em repouso', () => {
    expect(readSnapshot(pad({ axes: [0.08, 0, 0, 0] })).active.size).toBe(0)
  })
  it('acende o analógico movido', () => {
    expect(readSnapshot(pad({ axes: [0.5, 0, 0, 0] })).active.has('LStick')).toBe(true)
    expect(readSnapshot(pad({ axes: [0, 0, 0, -0.5] })).active.has('RStick')).toBe(true)
  })
  it('acende o gatilho parcialmente apertado e informa o valor', () => {
    const s = readSnapshot(pad({ values: { 6: 0.4 } }))
    expect(s.active.has('LT')).toBe(true)
    expect(s.lt).toBe(0.4)
  })
  it('fica vazio sem controle', () => {
    const s = readSnapshot(null)
    expect(s.active.size).toBe(0)
    expect(s.standard).toBe(true)
  })
  it('marca mapeamento não padrão', () => {
    expect(readSnapshot(pad({ mapping: '' })).standard).toBe(false)
  })
})

describe('newlyActive', () => {
  it('botão segurado entra uma vez só', () => {
    const a = readSnapshot(pad({ press: [0] }))
    expect(newlyActive(readSnapshot(null), a)).toEqual(['A'])
    expect(newlyActive(a, a)).toEqual([])
  })
})
