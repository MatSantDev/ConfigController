import { describe, expect, it } from 'vitest'
import { readSnapshot } from '../../input/snapshot'
import { describeInput } from './labels'

const snap = (axes = [0, 0, 0, 0], lt = 0) =>
  readSnapshot({
    mapping: 'standard',
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: false, value: i === 6 ? lt : 0 })),
  })

describe('describeInput', () => {
  it('nomeia botões', () => {
    expect(describeInput('A', snap())).toBe('Botão A')
    expect(describeInput('LS', snap())).toBe('Clique do analógico esquerdo')
  })
  it('mostra o quanto o gatilho foi apertado', () => {
    expect(describeInput('LT', snap(undefined, 0.4))).toBe('Gatilho LT (40%)')
  })
  it('mostra a direção do analógico', () => {
    expect(describeInput('LStick', snap([0, -1, 0, 0]))).toBe('Analógico esquerdo: cima')
    expect(describeInput('RStick', snap([0, 0, 0.9, 0.2]))).toBe('Analógico direito: direita')
  })
})
