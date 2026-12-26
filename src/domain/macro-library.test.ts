import { describe, expect, it } from 'vitest'
import { parseMacros, serializeMacros, type SavedMacro } from './macro-library'

const macro = (o: Partial<SavedMacro> = {}): SavedMacro => ({
  name: 'Pulo', trigger: 'P1', cycles: 'loop', intervalMs: 0, steps: [{ ms: 40, buttons: ['A'], ls: [127, 0], rs: [127, 127] }], ...o,
})

describe('biblioteca de macros', () => {
  it('salva e lê de volta', () => {
    expect(parseMacros(serializeMacros([macro(), macro({ name: 'Outro', cycles: 3 })]))).toEqual([macro(), macro({ name: 'Outro', cycles: 3 })])
  })
  it('recusa outro tipo de arquivo', () => {
    expect(() => parseMacros('oi')).toThrow(/não é um arquivo de macros/)
    expect(() => parseMacros('{"formato":"ultimate2-perfis-1","perfis":[]}')).toThrow(/não é um arquivo de macros/)
  })
  it.each<[string, object]>([
    ['sem passos', { steps: [] }], ['passo incompleto', { steps: [{ ms: 10 }] }], ['botão desconhecido', { steps: [{ ...macro().steps[0], buttons: ['Z'] }] }],
    ['gatilho inválido', { trigger: 'Home' }], ['repetição zero', { cycles: 0 }], ['nome longo', { name: 'x'.repeat(17) }], ['intervalo negativo', { intervalMs: -1 }],
  ])('recusa macro com %s', (_, bad) => {
    expect(() => parseMacros(serializeMacros([macro(bad as Partial<SavedMacro>)]))).toThrow(/valor inválido/)
  })
})
