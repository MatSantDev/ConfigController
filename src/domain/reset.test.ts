import { describe, expect, it } from 'vitest'
import { resetSection } from './reset'
import type { Slot } from './types'

const slot = () => ({
  mapping: { flag: 'enabled', A: 'B' },
  sticks: { flag: 'enabled', left_start: 40, left_end: 90, right_start: 40, right_end: 90 },
  triggers: { flag: 'enabled', left_start: 50, left_end: 200, right_start: 50, right_end: 200 },
  special: { flag: 'enabled', features: ['invert_LS_X', 'swap_triggers', '0x00000040'] },
}) as unknown as Slot

describe('resetSection', () => {
  it('volta só a seção pedida e as opções dela', () => {
    const s = slot()
    resetSection(s, 'sticks', 3)
    expect(s.sticks).toMatchObject({ left_start: 17, left_end: 128 })
    expect(s.triggers.left_start).toBe(50)
    expect(s.mapping.A).toBe('B')
    // opção de outra seção e bit desconhecido ficam
    expect(s.special.features).toEqual(['swap_triggers', '0x00000040'])
  })

  it('botões voltam ao mapeamento de fábrica', () => {
    const s = slot()
    resetSection(s, 'buttons', 3)
    expect(s.mapping.A).toBe('A')
    expect(s.sticks.left_start).toBe(40)
  })
})
