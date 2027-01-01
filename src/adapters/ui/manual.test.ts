import { describe, expect, it } from 'vitest'
import { MANUAL } from './manual'

describe('MANUAL', () => {
  it('tem todas as seções, nesta ordem, e nenhuma vazia', () => {
    expect(MANUAL.map((s) => s.id)).toEqual(['ligar', 'botoes', 'conexoes', 'parear', 'perfis', 'modos', 'turbo', 'extras', 'luzes', 'bateria', 'calibrar', 'teclado', 'seguranca'])
    expect(MANUAL.every((s) => s.itens.length > 0)).toBe(true)
  })
})
