import { render, screen } from '@testing-library/react'
import { LedRing } from './LedRing'

// conferido no controle real: o primeiro LED fica embaixo e o quarto à esquerda
it('desenha cada LED onde ele acende no controle', () => {
  render(<LedRing name="Analógico esquerdo" first={0} colors={Array<string>(12).fill('#000000')} dirty={() => false} onChange={() => {}} />)
  const at = (n: number) => {
    const { left, top } = screen.getByLabelText(`LED ${n}`).style
    return [parseFloat(left), parseFloat(top)] as const
  }
  expect(at(1)[1]).toBeGreaterThan(80)
  expect(at(4)[0]).toBeLessThan(20)
  expect(at(7)[1]).toBeLessThan(20)
  expect(at(10)[0]).toBeGreaterThan(80)
})
